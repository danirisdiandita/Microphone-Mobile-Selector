package expo.modules.microphone

import android.content.Context
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Handler
import android.os.HandlerThread
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CONTROL_THREAD_JOIN_MS = 3_000L

class MicrophoneModule : Module() {
  private lateinit var controlThread: HandlerThread
  private lateinit var control: Handler
  private lateinit var controller: MicrophoneController
  private lateinit var audioManager: AudioManager

  private val deviceCallback = object : AudioDeviceCallback() {
    override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>) = controller.onDevicesChanged()

    override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>) = controller.onDevicesChanged()
  }

  override fun definition() = ModuleDefinition {
    Name("Microphone")

    Events(*MicrophoneEvents.ALL)

    OnCreate {
      val context = requireNotNull(appContext.reactContext) { "React context is unavailable" }.applicationContext
      controlThread = HandlerThread("MicCheckControl").apply { start() }
      control = Handler(controlThread.looper)
      controller = MicrophoneController(context, control) { name, body -> sendEvent(name, body) }
      audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      control.post { controller.deleteStaleRecordings() }
      // Device callbacks land on the control thread, the same thread that owns the session.
      audioManager.registerAudioDeviceCallback(deviceCallback, control)
    }

    OnDestroy {
      audioManager.unregisterAudioDeviceCallback(deviceCallback)
      control.post { controller.release() }
      controlThread.quitSafely()
      controlThread.join(CONTROL_THREAD_JOIN_MS)
    }

    OnActivityEntersBackground {
      control.post { controller.stop(StopReason.BACKGROUND) }
    }

    AsyncFunction("getInputDevices") { promise: Promise ->
      onControl(promise, ErrorCode.E_DEVICE_NOT_FOUND) { inputDevices().map { it.toJs() } }
    }

    AsyncFunction("getOutputDevices") { promise: Promise ->
      onControl(promise, ErrorCode.E_DEVICE_NOT_FOUND) { outputDevices().map { it.toJs() } }
    }

    AsyncFunction("getPreferredDevice") { promise: Promise ->
      onControl(promise, ErrorCode.E_DEVICE_NOT_FOUND) { preferredDeviceId() }
    }

    AsyncFunction("setPreferredDevice") { id: Int?, promise: Promise ->
      onControl(promise, ErrorCode.E_DEVICE_NOT_FOUND) {
        setPreferredDevice(id)
        null
      }
    }

    AsyncFunction("getRecordingState") { promise: Promise ->
      onControl(promise, ErrorCode.E_RECORDER_INIT_FAILED) { snapshot().toJs() }
    }

    AsyncFunction("startRecording") { promise: Promise ->
      onControl(promise, ErrorCode.E_RECORDER_INIT_FAILED) { start().toJs() }
    }

    AsyncFunction("stopRecording") { promise: Promise ->
      onControl(promise, ErrorCode.E_FILE_IO) { stop(StopReason.USER)?.toJs() }
    }

    AsyncFunction("discardRecording") { promise: Promise ->
      onControl(promise, ErrorCode.E_FILE_IO) {
        discard()
        null
      }
    }

    AsyncFunction("getLastRecording") { promise: Promise ->
      onControl(promise, ErrorCode.E_FILE_IO) { lastRecording()?.toJs() }
    }

    AsyncFunction("getDiagnostics") { promise: Promise ->
      onControl(promise, ErrorCode.E_DEVICE_NOT_FOUND) { diagnostics() }
    }
  }

  /**
   * Runs [block] on the control thread. JS only understands the contract's error codes, so an
   * unexpected exception is rejected under [fallback], the closest code for that call.
   */
  private fun onControl(promise: Promise, fallback: ErrorCode, block: MicrophoneController.() -> Any?) {
    val posted = control.post {
      try {
        promise.resolve(controller.block())
      } catch (e: MicrophoneException) {
        promise.reject(e)
      } catch (e: Exception) {
        promise.reject(MicrophoneException(fallback, "Unexpected native failure: $e"))
      }
    }
    if (!posted) promise.reject(MicrophoneException(fallback, "The microphone module has been torn down."))
  }
}
