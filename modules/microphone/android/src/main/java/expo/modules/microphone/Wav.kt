package expo.modules.microphone

import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder

internal const val WAV_HEADER_BYTES = 44
private const val CHANNELS = 1
private const val BITS_PER_SAMPLE = 16
private const val BYTES_PER_FRAME = CHANNELS * BITS_PER_SAMPLE / 8

/** Canonical 44-byte RIFF/WAVE header for mono PCM 16-bit. */
internal fun wavHeader(sampleRate: Int, dataBytes: Int): ByteArray =
  ByteBuffer.allocate(WAV_HEADER_BYTES).order(ByteOrder.LITTLE_ENDIAN).apply {
    put("RIFF".toByteArray(Charsets.US_ASCII))
    putInt(36 + dataBytes)
    put("WAVE".toByteArray(Charsets.US_ASCII))
    put("fmt ".toByteArray(Charsets.US_ASCII))
    putInt(16)
    putShort(1)
    putShort(CHANNELS.toShort())
    putInt(sampleRate)
    putInt(sampleRate * BYTES_PER_FRAME)
    putShort(BYTES_PER_FRAME.toShort())
    putShort(BITS_PER_SAMPLE.toShort())
    put("data".toByteArray(Charsets.US_ASCII))
    putInt(dataBytes)
  }.array()

internal fun pcmDurationMs(dataBytes: Int, sampleRate: Int): Long =
  dataBytes.toLong() / BYTES_PER_FRAME * 1000L / sampleRate

/**
 * Streams PCM to disk behind a placeholder header and patches the sizes in [finish], so a
 * recording never sits in memory. Not thread-safe: one thread writes, and [finish] or [abort]
 * runs only after that thread has stopped.
 */
internal class WavWriter private constructor(
  val file: File,
  private val sampleRate: Int,
  private val out: BufferedOutputStream,
) {
  private var scratch = ByteArray(0)

  var dataBytes = 0
    private set

  fun write(samples: ShortArray, count: Int) {
    val needed = count * BYTES_PER_FRAME
    if (scratch.size < needed) scratch = ByteArray(needed)
    for (i in 0 until count) {
      val sample = samples[i].toInt()
      scratch[2 * i] = sample.toByte()
      scratch[2 * i + 1] = (sample shr 8).toByte()
    }
    out.write(scratch, 0, needed)
    dataBytes += needed
  }

  /** Closes the stream and rewrites the header with the final sizes. Returns the data byte count. */
  fun finish(): Int {
    out.close()
    RandomAccessFile(file, "rw").use { it.write(wavHeader(sampleRate, dataBytes)) }
    return dataBytes
  }

  fun abort() {
    try {
      out.close()
    } catch (e: IOException) {
      // The file is deleted below, so a failed flush loses nothing.
    }
    file.delete()
  }

  companion object {
    fun open(file: File, sampleRate: Int): WavWriter {
      val out = BufferedOutputStream(FileOutputStream(file), 64 * 1024)
      try {
        out.write(ByteArray(WAV_HEADER_BYTES))
      } catch (e: IOException) {
        out.close()
        file.delete()
        throw e
      }
      return WavWriter(file, sampleRate, out)
    }
  }
}
