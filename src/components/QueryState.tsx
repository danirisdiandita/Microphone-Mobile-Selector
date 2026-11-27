import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { ViewState } from '@/hooks/viewState';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Banner } from './Banner';
import { ErrorBanner } from './ErrorBanner';
import { Spinner } from './Spinner';

type Props<T> = {
  view: ViewState<T>;
  loadingLabel: string;
  onRetry: () => void;
  children: (data: T) => ReactNode;
};

/** Loading, error and unsupported-platform states for any query-backed view. */
export function QueryState<T>({ view, loadingLabel, onRetry, children }: Props<T>) {
  const { spacing } = useTheme();
  switch (view.state) {
    case 'loading':
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md }}>
          <Spinner />
          <AppText color="secondary">{loadingLabel}</AppText>
        </View>
      );
    case 'unsupported':
      return (
        <Banner
          tone="neutral"
          title="Unsupported platform"
          message="MicCheck reads microphones through its own Android module. Install the Android development build; Expo Go, iOS and web are not supported."
        />
      );
    case 'error':
      return <ErrorBanner error={view.error} onRetry={onRetry} />;
    case 'ready':
      return <>{children(view.data)}</>;
  }
}
