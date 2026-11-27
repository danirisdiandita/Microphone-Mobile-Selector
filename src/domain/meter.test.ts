import {
  dbfsToFraction,
  EMPTY_PEAK_HOLD,
  formatBytes,
  formatDbfs,
  formatElapsed,
  formatSampleRate,
  nextPeakHold,
} from './meter';

describe('meter math', () => {
  it('maps -60..0 dBFS onto 0..1 and clamps outside it', () => {
    expect(dbfsToFraction(-60)).toBe(0);
    expect(dbfsToFraction(0)).toBe(1);
    expect(dbfsToFraction(-30)).toBeCloseTo(0.5);
    expect(dbfsToFraction(-90)).toBe(0);
    expect(dbfsToFraction(3)).toBe(1);
    expect(dbfsToFraction(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(dbfsToFraction(Number.NaN)).toBe(0);
  });

  it('formats dBFS with a true minus sign and the floor', () => {
    expect(formatDbfs(-23.44)).toBe('−23.4 dBFS');
    expect(formatDbfs(0)).toBe('0.0 dBFS');
    expect(formatDbfs(-0.01)).toBe('0.0 dBFS');
    expect(formatDbfs(-80)).toBe('≤ −60.0 dBFS');
  });

  it('formats elapsed time as mm:ss', () => {
    expect(formatElapsed(0)).toBe('00:00');
    expect(formatElapsed(59_999)).toBe('00:59');
    expect(formatElapsed(60_000)).toBe('01:00');
    expect(formatElapsed(-5)).toBe('00:00');
  });

  it('formats sample rates and sizes', () => {
    expect(formatSampleRate(48000)).toBe('48 kHz');
    expect(formatSampleRate(44100)).toBe('44.1 kHz');
    expect(formatSampleRate(null)).toBe('Not known yet');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(5_760_044)).toBe('5.5 MB');
  });
});

describe('peak hold', () => {
  it('jumps up to a new peak immediately', () => {
    expect(nextPeakHold(EMPTY_PEAK_HOLD, -12, 100)).toEqual({ dbfs: -12, heldAtMs: 100 });
  });

  it('holds the peak for one second, then decays at 20 dB/s', () => {
    let hold = nextPeakHold(EMPTY_PEAK_HOLD, -10, 0);
    hold = nextPeakHold(hold, -40, 900);
    expect(hold.dbfs).toBe(-10);
    hold = nextPeakHold(hold, -40, 1500);
    expect(hold.dbfs).toBeCloseTo(-20);
    hold = nextPeakHold(hold, -40, 2000);
    expect(hold.dbfs).toBeCloseTo(-30);
  });

  it('never decays below the current peak or the floor', () => {
    let hold = nextPeakHold(EMPTY_PEAK_HOLD, -10, 0);
    hold = nextPeakHold(hold, -25, 3000);
    expect(hold).toEqual({ dbfs: -25, heldAtMs: 3000 });
    hold = nextPeakHold(hold, -70, 20000);
    expect(hold.dbfs).toBe(-60);
  });
});
