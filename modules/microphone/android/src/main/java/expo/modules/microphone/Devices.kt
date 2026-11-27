package expo.modules.microphone

import android.annotation.SuppressLint
import android.content.Context
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbManager
import android.media.AudioDeviceInfo

internal data class DeviceTypeInfo(val label: String, val kind: DeviceKind)

// The TYPE_* values are compile-time constants inlined into the bytecode, so types newer than
// minSdk 24 (e.g. TYPE_BLE_HEADSET, API 31) are plain ints at runtime and safe on older devices.
@SuppressLint("InlinedApi")
internal val DEVICE_TYPES: Map<Int, DeviceTypeInfo> = mapOf(
  AudioDeviceInfo.TYPE_BUILTIN_MIC to DeviceTypeInfo("Built-in microphone", DeviceKind.BUILTIN),
  AudioDeviceInfo.TYPE_BUILTIN_EARPIECE to DeviceTypeInfo("Built-in earpiece", DeviceKind.BUILTIN),
  AudioDeviceInfo.TYPE_BUILTIN_SPEAKER to DeviceTypeInfo("Built-in speaker", DeviceKind.BUILTIN),
  AudioDeviceInfo.TYPE_BUILTIN_SPEAKER_SAFE to DeviceTypeInfo("Built-in speaker (safe)", DeviceKind.BUILTIN),
  AudioDeviceInfo.TYPE_USB_DEVICE to DeviceTypeInfo("USB device", DeviceKind.USB),
  AudioDeviceInfo.TYPE_USB_HEADSET to DeviceTypeInfo("USB headset", DeviceKind.USB),
  AudioDeviceInfo.TYPE_USB_ACCESSORY to DeviceTypeInfo("USB accessory", DeviceKind.USB),
  AudioDeviceInfo.TYPE_WIRED_HEADSET to DeviceTypeInfo("Wired headset", DeviceKind.WIRED),
  AudioDeviceInfo.TYPE_WIRED_HEADPHONES to DeviceTypeInfo("Wired headphones", DeviceKind.WIRED),
  AudioDeviceInfo.TYPE_BLUETOOTH_SCO to DeviceTypeInfo("Bluetooth SCO", DeviceKind.BLUETOOTH),
  AudioDeviceInfo.TYPE_BLUETOOTH_A2DP to DeviceTypeInfo("Bluetooth A2DP", DeviceKind.BLUETOOTH),
  AudioDeviceInfo.TYPE_BLE_HEADSET to DeviceTypeInfo("Bluetooth LE headset", DeviceKind.BLUETOOTH),
  AudioDeviceInfo.TYPE_BLE_SPEAKER to DeviceTypeInfo("Bluetooth LE speaker", DeviceKind.BLUETOOTH),
  AudioDeviceInfo.TYPE_BLE_BROADCAST to DeviceTypeInfo("Bluetooth LE broadcast", DeviceKind.BLUETOOTH),
  AudioDeviceInfo.TYPE_HEARING_AID to DeviceTypeInfo("Hearing aid", DeviceKind.BLUETOOTH),
  AudioDeviceInfo.TYPE_LINE_ANALOG to DeviceTypeInfo("Analog line", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_LINE_DIGITAL to DeviceTypeInfo("Digital line", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_AUX_LINE to DeviceTypeInfo("Aux line", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_HDMI to DeviceTypeInfo("HDMI", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_HDMI_ARC to DeviceTypeInfo("HDMI ARC", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_HDMI_EARC to DeviceTypeInfo("HDMI eARC", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_DOCK to DeviceTypeInfo("Dock", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_DOCK_ANALOG to DeviceTypeInfo("Analog dock", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_FM to DeviceTypeInfo("FM", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_FM_TUNER to DeviceTypeInfo("FM tuner", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_TV_TUNER to DeviceTypeInfo("TV tuner", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_TELEPHONY to DeviceTypeInfo("Telephony", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_IP to DeviceTypeInfo("IP", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_BUS to DeviceTypeInfo("Bus", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_REMOTE_SUBMIX to DeviceTypeInfo("Remote submix", DeviceKind.OTHER),
  AudioDeviceInfo.TYPE_UNKNOWN to DeviceTypeInfo("Unknown", DeviceKind.OTHER),
)

internal fun describeDeviceType(type: Int): DeviceTypeInfo =
  DEVICE_TYPES[type] ?: DeviceTypeInfo("Unknown (type $type)", DeviceKind.OTHER)

internal fun AudioDeviceInfo.toAudioDevice(): AudioDevice {
  val info = describeDeviceType(type)
  return AudioDevice(
    id = id,
    name = productName?.toString()?.trim()?.ifEmpty { null } ?: info.label,
    type = type,
    typeLabel = info.label,
    kind = info.kind,
    isSource = isSource,
    isSink = isSink,
  )
}

/** Attached USB devices as reported by UsbManager. Never includes serial numbers. */
internal fun usbDevices(context: Context): List<Map<String, Any?>> {
  val manager = context.getSystemService(Context.USB_SERVICE) as? UsbManager ?: return emptyList()
  return manager.deviceList.values.map { device ->
    val classes = interfaceClasses(device)
    mapOf(
      "name" to productName(device),
      "vendorId" to device.vendorId,
      "productId" to device.productId,
      "interfaceClasses" to classes,
      "hasAudioClass" to classes.contains(UsbConstants.USB_CLASS_AUDIO),
    )
  }
}

private fun interfaceClasses(device: UsbDevice): List<Int> =
  (0 until device.interfaceCount).map { device.getInterface(it).interfaceClass }.distinct()

private fun productName(device: UsbDevice): String? =
  try {
    device.productName?.trim()?.ifEmpty { null }
  } catch (e: SecurityException) {
    null
  }
