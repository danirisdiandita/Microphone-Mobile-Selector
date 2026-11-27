package expo.modules.microphone

import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import java.io.File

// Domain types mirror modules/microphone/src/Microphone.types.ts. Each `toJs()` is the only place
// a type is turned into the wire shape, so a contract change touches one function.

internal const val MAX_DURATION_MS = 60_000L

internal enum class DeviceKind(val js: String) {
  BUILTIN("builtin"),
  USB("usb"),
  WIRED("wired"),
  BLUETOOTH("bluetooth"),
  OTHER("other"),
}

internal data class AudioDevice(
  val id: Int,
  val name: String,
  val type: Int,
  val typeLabel: String,
  val kind: DeviceKind,
  val isSource: Boolean,
  val isSink: Boolean,
) {
  fun toJs(): Map<String, Any?> = mapOf(
    "id" to id,
    "name" to name,
    "type" to type,
    "typeLabel" to typeLabel,
    "kind" to kind.js,
    "isSource" to isSource,
    "isSink" to isSink,
  )
}

internal enum class RecordingStatus(val js: String) {
  IDLE("idle"),
  STARTING("starting"),
  RECORDING("recording"),
  STOPPING("stopping"),
}

internal enum class StopReason(val js: String) {
  USER("user"),
  MAX_DURATION("max-duration"),
  BACKGROUND("background"),
  DEVICE_DISCONNECTED("device-disconnected"),
  ERROR("error"),
}

internal enum class ErrorCode {
  E_PERMISSION_DENIED,
  E_DEVICE_NOT_FOUND,
  E_PREFERRED_ROUTE_REJECTED,
  E_RECORDER_INIT_FAILED,
  E_READ_FAILED,
  E_FILE_IO,
  E_ALREADY_RECORDING,
  E_BUSY,
  E_UNSUPPORTED_PLATFORM,
}

internal data class NativeError(val code: ErrorCode, val message: String, val atMs: Long) {
  fun toJs(): Map<String, Any?> = mapOf("code" to code.name, "message" to message, "atMs" to atMs)
}

internal fun nativeError(code: ErrorCode, message: String) =
  NativeError(code, message, System.currentTimeMillis())

internal class MicrophoneException(val error: NativeError) :
  CodedException(error.code.name, error.message, null) {
  constructor(code: ErrorCode, message: String) : this(nativeError(code, message))
}

internal data class RecordingSnapshot(
  val sessionId: Int?,
  val status: RecordingStatus,
  val preferredDeviceId: Int?,
  val preferredDeviceAccepted: Boolean?,
  val routedDevice: AudioDevice?,
  val routeSettled: Boolean,
  val sampleRate: Int?,
  val elapsedMs: Long,
) {
  fun toJs(): Map<String, Any?> = mapOf(
    "sessionId" to sessionId,
    "status" to status.js,
    "preferredDeviceId" to preferredDeviceId,
    "preferredDeviceAccepted" to preferredDeviceAccepted,
    "routedDevice" to routedDevice?.toJs(),
    "routeSettled" to routeSettled,
    "sampleRate" to sampleRate,
    "elapsedMs" to elapsedMs,
    "maxDurationMs" to MAX_DURATION_MS,
  )
}

internal data class RecordingResult(
  val sessionId: Int,
  val file: File,
  val durationMs: Long,
  val sampleRate: Int,
  val bytes: Long,
  val stopReason: StopReason,
) {
  fun toJs(): Map<String, Any?> = mapOf(
    "sessionId" to sessionId,
    "uri" to Uri.fromFile(file).toString(),
    "durationMs" to durationMs,
    "sampleRate" to sampleRate,
    "bytes" to bytes,
    "stopReason" to stopReason.js,
  )
}

internal object MicrophoneEvents {
  const val DEVICES_CHANGED = "onDevicesChanged"
  const val PREFERENCE_RESET = "onPreferenceReset"
  const val ROUTE_CHANGED = "onRouteChanged"
  const val AUDIO_LEVEL = "onAudioLevel"
  const val RECORDING_STATE_CHANGED = "onRecordingStateChanged"
  const val RECORDING_FINISHED = "onRecordingFinished"
  const val RECORDING_ERROR = "onRecordingError"

  val ALL = arrayOf(
    DEVICES_CHANGED,
    PREFERENCE_RESET,
    ROUTE_CHANGED,
    AUDIO_LEVEL,
    RECORDING_STATE_CHANGED,
    RECORDING_FINISHED,
    RECORDING_ERROR,
  )
}

internal typealias Emit = (event: String, body: Map<String, Any?>) -> Unit
