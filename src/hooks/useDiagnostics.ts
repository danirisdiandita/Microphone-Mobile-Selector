import { useMutation, useQuery } from '@tanstack/react-query';
import { setStringAsync } from 'expo-clipboard';
import Constants from 'expo-constants';
import { useEffect } from 'react';

import type { DiagnosticsReport } from '../../modules/microphone';

import { preferredInputLabel } from '@/domain/devices';
import {
  findOutputOnlyUsb,
  formatDiagnosticsReport,
  formatUsbId,
  OUTPUT_ONLY_NOTE,
  recordingStateLabel,
  USB_AUDIO_CLASS_CAVEAT,
  usbClassName,
} from '@/domain/diagnostics';
import { parseMicrophoneError, toMicrophoneError } from '@/domain/errors';
import { formatSampleRate } from '@/domain/meter';
import { describeRouteStatus, deriveRouteStatus } from '@/domain/routeStatus';
import { microphone } from '@/services/microphone';
import { queryKeys } from '@/services/queryKeys';

import { toViewState } from './viewState';

const COPIED_FEEDBACK_MS = 2500;

function present(report: DiagnosticsReport) {
  const route = describeRouteStatus(deriveRouteStatus(report.recording, report.inputs));
  return {
    summary: [
      { label: 'Device', value: `${report.manufacturer} ${report.model}` },
      { label: 'Android', value: `${report.androidRelease} (API ${report.sdkInt})` },
      { label: 'Microphone permission', value: report.microphonePermission === 'granted' ? 'Granted' : 'Denied' },
      { label: 'Microphone hardware', value: report.hasMicrophoneFeature ? 'Reported' : 'Not reported' },
      { label: 'USB host support', value: report.hasUsbHostFeature ? 'Supported' : 'Not supported' },
      { label: 'Recording state', value: recordingStateLabel(report.recording) },
      { label: 'Preferred input', value: preferredInputLabel(report.inputs, report.recording.preferredDeviceId) },
      { label: 'Actual input', value: route.actualLabel },
      { label: 'Sample rate', value: formatSampleRate(report.recording.sampleRate) },
    ],
    routeTone: route.tone,
    lastError: report.lastError,
    inputs: report.inputs,
    outputs: report.outputs,
    usbDevices: report.usbDevices.map((u, index) => ({
      key: `${u.vendorId}:${u.productId}:${index}`,
      name: u.name ?? 'Unnamed USB device',
      ids: `Vendor ${formatUsbId(u.vendorId)} · Product ${formatUsbId(u.productId)}`,
      classes: u.interfaceClasses.length ? u.interfaceClasses.map(usbClassName).join(', ') : 'Not accessible',
      hasAudioClass: u.hasAudioClass,
    })),
    outputOnly: findOutputOnlyUsb(report.inputs, report.outputs),
  };
}

export function useDiagnostics() {
  const query = useQuery({ queryKey: queryKeys.diagnostics(), queryFn: microphone.getDiagnostics });

  const copy = useMutation({
    mutationFn: async (report: DiagnosticsReport) => {
      const text = formatDiagnosticsReport(report, {
        appVersion: Constants.expoConfig?.version ?? 'unknown',
        generatedAt: new Date(),
      });
      try {
        await setStringAsync(text);
      } catch (error) {
        throw parseMicrophoneError(error, 'E_CLIPBOARD_FAILED');
      }
    },
  });

  const { isSuccess, reset } = copy;
  useEffect(() => {
    if (!isSuccess) return;
    const timer = setTimeout(reset, COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [isSuccess, reset]);

  const view = toViewState(query);
  return {
    view,
    details: query.data ? present(query.data) : null,
    usbAudioClassCaveat: USB_AUDIO_CLASS_CAVEAT,
    outputOnlyNote: OUTPUT_ONLY_NOTE,
    isRefreshing: query.isFetching,
    refresh: () => {
      void query.refetch();
    },
    copied: copy.isSuccess,
    isCopying: copy.isPending,
    copyError: toMicrophoneError(copy.error),
    copy: () => {
      if (query.data) copy.mutate(query.data);
    },
  };
}
