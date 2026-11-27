package expo.modules.microphone

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioRouting
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.Process
import android.os.SystemClock
import java.io.File
import java.io.IOException

private const val ROUTE_SETTLE_MS = 750L
private const val LEVEL_INTERVAL_MS = 83L
private const val WORKER_JOIN_TIMEOUT_MS = 2_000L
private const val RECORDINGS_DIR = "miccheck"
private val SAMPLE_RATES = intArrayOf(48_000, 44_100, 16_000)

private val READ_ERROR_NAMES = mapOf(
  AudioRecord.ERROR_INVALID_OPERATION to "ERROR_INVALID_OPERATION",
  AudioRecord.ERROR_BAD_VALUE to "ERROR_BAD_VALUE",
  AudioRecord.ERROR_DEAD_OBJECT to "ERROR_DEAD_OBJECT",
  AudioRecord.ERROR to "ERROR",
)

/** Why a capture loop ended by itself. A requested stop ends the loop without one. */
private sealed class CaptureEnd(val stopReason: StopReason) {
  data object MaxDuration : CaptureEnd(StopReason.MAX_DURATION)
  class Failed(val code: ErrorCode, val message: String) : CaptureEnd(StopReason.ERROR)
}

private sealed interface Phase {
  data object Idle : Phase
  class Starting(val sessionId: Int, val sampleRate: Int?) : Phase
  class Recording(val capture: Capture) : Phase
  class Stopping(val capture: Capture) : Phase
}

/**
 * Owns the single recording session, the in-memory preferred input, the last result and the
 * last error. Every method runs on [handler]'s thread. That confinement serializes start, stop,
 * discard, device changes and route callbacks without locks, so the auto-stop, background,
 * disconnect, error and manual stops all reach [stop] one at a time and only the first one
 * finds a recording to finalize.
 */
internal class MicrophoneController(
  private val context: Context,
  private val handler: Handler,
  private val emit: Emit,
) {
  private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private val recordingsDir = File(context.cacheDir, RECORDINGS_DIR)
  private var phase: Phase = Phase.Idle
  private var preferred: AudioDevice? = null
  private var lastResult: RecordingResult? = null
  private var lastError: NativeError? = null
  private var nextSessionId = 0

  fun inputDevices(): List<AudioDevice> = devices(AudioManager.GET_DEVICES_INPUTS)

  fun outputDevices(): List<AudioDevice> = devices(AudioManager.GET_DEVICES_OUTPUTS)

  private fun devices(flag: Int) = audioManager.getDevices(flag).map { it.toAudioDevice() }

  fun preferredDeviceId(): Int? = preferred?.id

  fun lastRecording(): RecordingResult? = lastResult

  fun deleteStaleRecordings() {
    recordingsDir.listFiles()?.forEach { it.delete() }
  }

  fun setPreferredDevice(id: Int?) {
    if (phase != Phase.Idle) {
      throw MicrophoneException(ErrorCode.E_BUSY, "The input can't change while a recording is in progress.")
    }
    preferred = id?.let { wanted ->
      inputDevices().firstOrNull { it.id == wanted }
        ?: throw MicrophoneException(ErrorCode.E_DEVICE_NOT_FOUND, "No connected input has id $wanted.")
    }
    emitState()
  }

  fun snapshot(): RecordingSnapshot = when (val p = phase) {
    // Idle keeps the last session's id so JS can drop events older than its cached snapshot.
    Phase.Idle -> captureLessSnapshot(nextSessionId.takeIf { it > 0 }, RecordingStatus.IDLE, null)
    is Phase.Starting -> captureLessSnapshot(p.sessionId, RecordingStatus.STARTING, p.sampleRate)
    is Phase.Recording -> p.capture.snapshot(RecordingStatus.RECORDING)
    is Phase.Stopping -> p.capture.snapshot(RecordingStatus.STOPPING)
  }

  private fun captureLessSnapshot(sessionId: Int?, status: RecordingStatus, sampleRate: Int?) =
    RecordingSnapshot(sessionId, status, preferred?.id, null, null, false, sampleRate, 0)

  fun start(): RecordingSnapshot {
    when (phase) {
      Phase.Idle -> Unit
      is Phase.Recording ->
        throw MicrophoneException(ErrorCode.E_ALREADY_RECORDING, "A recording is already in progress.")
      is Phase.Starting, is Phase.Stopping ->
        throw MicrophoneException(ErrorCode.E_BUSY, "The recorder is busy. Try again.")
    }
    if (!hasRecordPermission()) {
      throw fail(ErrorCode.E_PERMISSION_DENIED, "Microphone permission has not been granted.")
    }
    val preferredInfo = preferred?.let { wanted ->
      audioManager.getDevices(AudioManager.GET_DEVICES_INPUTS).firstOrNull { it.id == wanted.id }
        ?: run {
          resetPreference()
          throw fail(ErrorCode.E_DEVICE_NOT_FOUND, "The selected input \"${wanted.name}\" is no longer connected.")
        }
    }

    val sessionId = ++nextSessionId
    transition(Phase.Starting(sessionId, null))
    val capture = try {
      val (record, sampleRate) = createRecord()
      transition(Phase.Starting(sessionId, sampleRate))
      openCapture(sessionId, record, sampleRate, preferredInfo)
    } catch (e: Exception) {
      transition(Phase.Idle)
      throw e as? MicrophoneException
        ?: fail(ErrorCode.E_RECORDER_INIT_FAILED, "Could not start recording: ${e.message ?: e}")
    }

    lastResult?.file?.delete()
    lastResult = null
    if (capture.preferredAccepted == false) {
      lastError = nativeError(
        ErrorCode.E_PREFERRED_ROUTE_REJECTED,
        "Android rejected the preferred input \"${preferred?.name}\". The recording uses whatever route Android picks.",
      )
    }
    capture.startWorker(
      onLevel = { levels, elapsedMs ->
        emit(
          MicrophoneEvents.AUDIO_LEVEL,
          mapOf(
            "sessionId" to sessionId,
            "rmsDbfs" to levels.rmsDbfs,
            "peakDbfs" to levels.peakDbfs,
            "elapsedMs" to elapsedMs,
          ),
        )
      },
      onEnd = { end -> handler.post { stop(end.stopReason, sessionId) } },
    )
    phase = Phase.Recording(capture)
    refreshRoute(sessionId)
    handler.postDelayed({ refreshRoute(sessionId, settle = true) }, ROUTE_SETTLE_MS)
    return snapshot()
  }

  /**
   * The one stop path. Returns null when nothing matching [sessionId] is recording, which makes
   * every repeated or late stop a no-op.
   */
  fun stop(requested: StopReason, sessionId: Int? = null): RecordingResult? {
    val capture = (phase as? Phase.Recording)?.capture ?: return null
    if (sessionId != null && sessionId != capture.sessionId) return null
    transition(Phase.Stopping(capture))

    var closeFailure: NativeError? = null
    val dataBytes = try {
      capture.close()
    } catch (e: Exception) {
      // Any failure here must still reach Idle below, or every later start would report E_BUSY.
      closeFailure = nativeError(ErrorCode.E_FILE_IO, "Could not finalize the recording: ${e.message ?: e}")
      0
    }
    // A capture that ended by itself wins over a stop that raced in before its posted stop ran.
    val end = capture.end
    val reason = end?.stopReason ?: requested
    val failure = (end as? CaptureEnd.Failed)?.let { nativeError(it.code, it.message) } ?: closeFailure
    val result = if (dataBytes > 0) {
      RecordingResult(
        sessionId = capture.sessionId,
        file = capture.file,
        durationMs = pcmDurationMs(dataBytes, capture.sampleRate),
        sampleRate = capture.sampleRate,
        bytes = capture.file.length(),
        stopReason = reason,
      )
    } else {
      capture.file.delete()
      null
    }
    lastResult = result
    phase = Phase.Idle

    failure?.let {
      lastError = it
      emit(MicrophoneEvents.RECORDING_ERROR, mapOf("sessionId" to capture.sessionId, "error" to it.toJs()))
    }
    result?.let { emit(MicrophoneEvents.RECORDING_FINISHED, mapOf("result" to it.toJs())) }
    emitState()
    return result
  }

  fun discard() {
    if (phase != Phase.Idle) {
      throw MicrophoneException(ErrorCode.E_BUSY, "Stop the recording before discarding it.")
    }
    lastResult?.file?.delete()
    lastResult = null
  }

  fun onDevicesChanged() {
    val inputs = inputDevices()
    emit(
      MicrophoneEvents.DEVICES_CHANGED,
      mapOf("inputs" to inputs.map { it.toJs() }, "outputs" to outputDevices().map { it.toJs() }),
    )
    val wanted = preferred ?: return
    if (inputs.none { it.id == wanted.id }) resetPreference()
  }

  fun diagnostics(): Map<String, Any?> {
    val packageManager = context.packageManager
    return mapOf(
      "androidRelease" to Build.VERSION.RELEASE,
      "sdkInt" to Build.VERSION.SDK_INT,
      "manufacturer" to Build.MANUFACTURER,
      "model" to Build.MODEL,
      "microphonePermission" to if (hasRecordPermission()) "granted" else "denied",
      "hasUsbHostFeature" to packageManager.hasSystemFeature(PackageManager.FEATURE_USB_HOST),
      "hasMicrophoneFeature" to packageManager.hasSystemFeature(PackageManager.FEATURE_MICROPHONE),
      "recording" to snapshot().toJs(),
      "inputs" to inputDevices().map { it.toJs() },
      "outputs" to outputDevices().map { it.toJs() },
      "usbDevices" to usbDevices(context),
      "lastError" to lastError?.toJs(),
    )
  }

  /** Module teardown: free the recorder without emitting, since JS is going away. */
  fun release() {
    val capture = (phase as? Phase.Recording)?.capture ?: return
    phase = Phase.Idle
    try {
      capture.close()
    } catch (e: Exception) {
      // The file is deleted below and stale files are swept on the next launch.
    }
    capture.file.delete()
  }

  private fun resetPreference() {
    val previous = preferred ?: return
    preferred = null
    emit(MicrophoneEvents.PREFERENCE_RESET, mapOf("previousDevice" to previous.toJs()))
    if (phase is Phase.Recording) stop(StopReason.DEVICE_DISCONNECTED) else emitState()
  }

  private fun refreshRoute(sessionId: Int, settle: Boolean = false) {
    val capture = (phase as? Phase.Recording)?.capture?.takeIf { it.sessionId == sessionId } ?: return
    capture.routedDevice = capture.record.routedDevice?.toAudioDevice()
    if (settle) capture.routeSettled = true
    emit(
      MicrophoneEvents.ROUTE_CHANGED,
      mapOf(
        "sessionId" to sessionId,
        "routedDevice" to capture.routedDevice?.toJs(),
        "routeSettled" to capture.routeSettled,
      ),
    )
    emitState()
  }

  private fun transition(next: Phase) {
    phase = next
    emitState()
  }

  private fun emitState() {
    emit(MicrophoneEvents.RECORDING_STATE_CHANGED, mapOf("snapshot" to snapshot().toJs()))
  }

  private fun fail(code: ErrorCode, message: String): MicrophoneException =
    MicrophoneException(code, message).also { lastError = it.error }

  private fun hasRecordPermission() =
    context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

  /** Takes ownership of [record]: it is released here if the capture can't start. */
  private fun openCapture(
    sessionId: Int,
    record: AudioRecord,
    sampleRate: Int,
    preferredInfo: AudioDeviceInfo?,
  ): Capture {
    val listener = AudioRouting.OnRoutingChangedListener { refreshRoute(sessionId) }
    var writer: WavWriter? = null
    try {
      val accepted = preferredInfo?.let { record.setPreferredDevice(it) }
      record.addOnRoutingChangedListener(listener, handler)
      writer = openWriter(sessionId, sampleRate)
      try {
        record.startRecording()
      } catch (e: IllegalStateException) {
        throw fail(ErrorCode.E_RECORDER_INIT_FAILED, "AudioRecord.startRecording failed: ${e.message}")
      }
      if (record.recordingState != AudioRecord.RECORDSTATE_RECORDING) {
        throw fail(
          ErrorCode.E_RECORDER_INIT_FAILED,
          "AudioRecord did not enter the recording state. Another app may be using the microphone.",
        )
      }
      return Capture(sessionId, record, sampleRate, writer, listener, preferredInfo?.id, accepted)
    } catch (e: Exception) {
      record.removeOnRoutingChangedListener(listener)
      record.release()
      writer?.abort()
      throw e
    }
  }

  // RECORD_AUDIO is checked in start() before this runs.
  @SuppressLint("MissingPermission")
  private fun createRecord(): Pair<AudioRecord, Int> {
    for (rate in SAMPLE_RATES) {
      val minBytes = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
      if (minBytes <= 0) continue
      val record = try {
        AudioRecord(
          MediaRecorder.AudioSource.MIC,
          rate,
          AudioFormat.CHANNEL_IN_MONO,
          AudioFormat.ENCODING_PCM_16BIT,
          // At least 200 ms of headroom so a slow disk write can't overrun the recorder.
          maxOf(minBytes * 2, rate * 2 / 5),
        )
      } catch (e: IllegalArgumentException) {
        continue
      }
      if (record.state == AudioRecord.STATE_INITIALIZED) return record to rate
      record.release()
    }
    throw fail(
      ErrorCode.E_RECORDER_INIT_FAILED,
      "AudioRecord could not initialize mono PCM 16-bit at 48000, 44100 or 16000 Hz.",
    )
  }

  private fun openWriter(sessionId: Int, sampleRate: Int): WavWriter =
    try {
      recordingsDir.mkdirs()
      WavWriter.open(File(recordingsDir, "test-$sessionId.wav"), sampleRate)
    } catch (e: IOException) {
      throw fail(ErrorCode.E_FILE_IO, "Could not create the recording file: ${e.message}")
    }
}

/**
 * Resources of one running session. The worker thread owns [writer] and the meter until
 * [close] joins it; the controller thread owns everything else.
 */
private class Capture(
  val sessionId: Int,
  val record: AudioRecord,
  val sampleRate: Int,
  private val writer: WavWriter,
  private val routingListener: AudioRouting.OnRoutingChangedListener,
  private val preferredDeviceId: Int?,
  val preferredAccepted: Boolean?,
) {
  val file: File get() = writer.file
  private val startedAtMs = SystemClock.elapsedRealtime()
  var routedDevice: AudioDevice? = null
  var routeSettled = false

  @Volatile
  private var running = true

  @Volatile
  var end: CaptureEnd? = null
    private set
  private lateinit var worker: Thread

  fun snapshot(status: RecordingStatus) = RecordingSnapshot(
    sessionId = sessionId,
    status = status,
    preferredDeviceId = preferredDeviceId,
    preferredDeviceAccepted = preferredAccepted,
    routedDevice = routedDevice,
    routeSettled = routeSettled,
    sampleRate = sampleRate,
    elapsedMs = (SystemClock.elapsedRealtime() - startedAtMs).coerceAtMost(MAX_DURATION_MS),
  )

  fun startWorker(onLevel: (Levels, Long) -> Unit, onEnd: (CaptureEnd) -> Unit) {
    worker = Thread({
      end = try {
        captureLoop(onLevel)
      } catch (e: RuntimeException) {
        CaptureEnd.Failed(ErrorCode.E_READ_FAILED, "Capture failed: $e")
      }
      end?.let(onEnd)
    }, "MicCheckCapture-$sessionId")
    worker.start()
  }

  private fun captureLoop(onLevel: (Levels, Long) -> Unit): CaptureEnd? {
    Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO)
    val buffer = ShortArray(sampleRate / 50)
    val meter = LevelMeter()
    var lastLevelAt = startedAtMs
    while (running) {
      val n = record.read(buffer, 0, buffer.size)
      if (n < 0) {
        if (!running) return null
        val name = READ_ERROR_NAMES[n] ?: "an unknown error"
        return CaptureEnd.Failed(ErrorCode.E_READ_FAILED, "AudioRecord.read returned $name ($n).")
      }
      try {
        writer.write(buffer, n)
      } catch (e: IOException) {
        return if (running) CaptureEnd.Failed(ErrorCode.E_FILE_IO, "Writing the recording failed: ${e.message}") else null
      }
      meter.add(buffer, n)
      val now = SystemClock.elapsedRealtime()
      if (now - lastLevelAt >= LEVEL_INTERVAL_MS) {
        onLevel(meter.drain(), (now - startedAtMs).coerceAtMost(MAX_DURATION_MS))
        lastLevelAt = now
      }
      if (now - startedAtMs >= MAX_DURATION_MS) return CaptureEnd.MaxDuration
    }
    return null
  }

  /** Halts capture, releases the recorder and finalizes the WAV. Returns the PCM byte count. */
  fun close(): Int {
    running = false
    try {
      // stop() interrupts a read() blocked in the worker, so the join below returns promptly.
      record.stop()
    } catch (e: IllegalStateException) {
      // Already stopped.
    }
    worker.join(WORKER_JOIN_TIMEOUT_MS)
    record.removeOnRoutingChangedListener(routingListener)
    record.release()
    if (worker.isAlive) {
      writer.abort()
      throw IOException("The capture thread did not stop within $WORKER_JOIN_TIMEOUT_MS ms.")
    }
    return writer.finish()
  }
}
