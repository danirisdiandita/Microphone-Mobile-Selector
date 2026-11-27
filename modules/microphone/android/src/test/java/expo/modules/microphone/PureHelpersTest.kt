package expo.modules.microphone

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.sin

class WavTest {
  @get:Rule
  val tmp = TemporaryFolder()

  private fun le(bytes: ByteArray) = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)

  @Test
  fun `header describes mono PCM16 with the given rate and sizes`() {
    val header = le(wavHeader(sampleRate = 48_000, dataBytes = 9_600))
    val ascii = { offset: Int -> String(header.array(), offset, 4, Charsets.US_ASCII) }

    assertEquals(44, header.capacity())
    assertEquals("RIFF", ascii(0))
    assertEquals(36 + 9_600, header.getInt(4))
    assertEquals("WAVE", ascii(8))
    assertEquals("fmt ", ascii(12))
    assertEquals(16, header.getInt(16))
    assertEquals(1, header.getShort(20).toInt())
    assertEquals(1, header.getShort(22).toInt())
    assertEquals(48_000, header.getInt(24))
    assertEquals(96_000, header.getInt(28))
    assertEquals(2, header.getShort(32).toInt())
    assertEquals(16, header.getShort(34).toInt())
    assertEquals("data", ascii(36))
    assertEquals(9_600, header.getInt(40))
  }

  @Test
  fun `writer streams little-endian samples and patches sizes on finish`() {
    val file = tmp.newFile("clip.wav")
    val writer = WavWriter.open(file, 16_000)
    writer.write(shortArrayOf(1, -2, Short.MAX_VALUE, Short.MIN_VALUE, 99), 4)
    writer.write(shortArrayOf(0x0102), 1)

    assertEquals(10, writer.finish())

    val bytes = file.readBytes()
    assertEquals(54, bytes.size)
    assertArrayEquals(wavHeader(16_000, 10), bytes.copyOfRange(0, 44))
    val samples = le(bytes.copyOfRange(44, 54)).asShortBuffer()
    val decoded = ShortArray(5).also { samples.get(it) }
    assertArrayEquals(shortArrayOf(1, -2, Short.MAX_VALUE, Short.MIN_VALUE, 0x0102), decoded)
  }

  @Test
  fun `abort deletes the partial file`() {
    val file = tmp.newFile("partial.wav")
    WavWriter.open(file, 48_000).apply { write(shortArrayOf(5, 6), 2) }.abort()
    assertEquals(false, file.exists())
  }

  @Test
  fun `duration comes from frame count and rate`() {
    assertEquals(1_000L, pcmDurationMs(dataBytes = 96_000, sampleRate = 48_000))
    assertEquals(500L, pcmDurationMs(dataBytes = 44_100, sampleRate = 44_100))
  }
}

class LevelsTest {
  private fun meter(samples: ShortArray) = LevelMeter().apply { add(samples, samples.size) }.drain()

  @Test
  fun `dBFS clamps to the meter floor and to full scale`() {
    assertEquals(-60.0, toDbfs(0.0), 0.0)
    assertEquals(-60.0, toDbfs(1e-9), 0.0)
    assertEquals(0.0, toDbfs(1.0), 1e-9)
    assertEquals(0.0, toDbfs(2.0), 0.0)
    assertEquals(-6.0206, toDbfs(0.5), 1e-3)
  }

  @Test
  fun `silence sits at the floor`() {
    val levels = meter(ShortArray(4_800))
    assertEquals(-60.0, levels.rmsDbfs, 0.0)
    assertEquals(-60.0, levels.peakDbfs, 0.0)
  }

  @Test
  fun `full-scale square wave reads 0 dBFS`() {
    val levels = meter(ShortArray(480) { if (it % 2 == 0) Short.MAX_VALUE else Short.MIN_VALUE })
    assertEquals(0.0, levels.rmsDbfs, 1e-3)
    assertEquals(0.0, levels.peakDbfs, 1e-9)
  }

  @Test
  fun `half-scale sine reads about -9 dBFS RMS and -6 dBFS peak`() {
    val sine = ShortArray(48_000) { (16_384 * sin(2 * PI * 1_000 * it / 48_000)).toInt().toShort() }
    val levels = meter(sine)
    assertEquals(-9.03, levels.rmsDbfs, 0.05)
    assertEquals(-6.02, levels.peakDbfs, 0.05)
  }

  @Test
  fun `drain covers every sample since the last drain, then resets`() {
    val meter = LevelMeter()
    meter.add(shortArrayOf(16_384), 1)
    meter.add(ShortArray(3), 3)
    val first = meter.drain()
    assertEquals(-6.02, first.peakDbfs, 0.01)
    assertEquals(-12.04, first.rmsDbfs, 0.01)
    assertEquals(-60.0, meter.drain().peakDbfs, 0.0)
  }
}

class DeviceTypesTest {
  @Test
  fun `USB inputs classify as usb`() {
    assertEquals(DeviceKind.USB, describeDeviceType(11).kind)
    assertEquals(DeviceKind.USB, describeDeviceType(12).kind)
    assertEquals(DeviceKind.USB, describeDeviceType(22).kind)
    assertEquals("USB headset", describeDeviceType(22).label)
  }

  @Test
  fun `built-in, wired and bluetooth inputs classify by kind`() {
    assertEquals(DeviceKind.BUILTIN, describeDeviceType(15).kind)
    assertEquals(DeviceKind.WIRED, describeDeviceType(3).kind)
    assertEquals(DeviceKind.BLUETOOTH, describeDeviceType(7).kind)
    assertEquals(DeviceKind.BLUETOOTH, describeDeviceType(26).kind)
    assertEquals(DeviceKind.BLUETOOTH, describeDeviceType(8).kind)
  }

  @Test
  fun `unlisted types fall back to other with the raw type in the label`() {
    val info = describeDeviceType(999)
    assertEquals(DeviceKind.OTHER, info.kind)
    assertEquals("Unknown (type 999)", info.label)
  }
}
