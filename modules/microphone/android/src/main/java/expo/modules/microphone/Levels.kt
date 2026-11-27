package expo.modules.microphone

import kotlin.math.abs
import kotlin.math.log10
import kotlin.math.sqrt

internal const val METER_FLOOR_DBFS = -60.0

internal fun toDbfs(linear: Double): Double =
  if (linear <= 0.0) METER_FLOOR_DBFS else (20.0 * log10(linear)).coerceIn(METER_FLOOR_DBFS, 0.0)

internal data class Levels(val rmsDbfs: Double, val peakDbfs: Double)

/** Accumulates RMS and peak over every sample since the last [drain], not just the last buffer. */
internal class LevelMeter {
  private var sumSquares = 0.0
  private var count = 0
  private var peak = 0.0

  fun add(samples: ShortArray, n: Int) {
    for (i in 0 until n) {
      val x = samples[i] / 32768.0
      sumSquares += x * x
      val magnitude = abs(x)
      if (magnitude > peak) peak = magnitude
    }
    count += n
  }

  fun drain(): Levels {
    val rms = if (count == 0) 0.0 else sqrt(sumSquares / count)
    val levels = Levels(toDbfs(rms), toDbfs(peak))
    sumSquares = 0.0
    count = 0
    peak = 0.0
    return levels
  }
}
