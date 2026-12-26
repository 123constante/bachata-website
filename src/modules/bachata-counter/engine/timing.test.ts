import { describe, expect, it } from 'vitest';
import { countFromTime, formatBpm, isTapCount } from './timing';

describe('countFromTime', () => {
  it('counts 1 to 8 and round again', () => {
    // 120 BPM: a beat every half second, first 1 at 0.
    const counts = Array.from({ length: 17 }, (_, i) => countFromTime(i * 0.5 + 0.01, 120, 0)?.count);
    expect(counts).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5, 6, 7, 8, 1]);
  });

  it('marks 4 and 8 as the tap and the rest as steps', () => {
    const taps = [1, 2, 3, 4, 5, 6, 7, 8].filter((count) => isTapCount(count));
    expect(taps).toEqual([4, 8]);
    expect(countFromTime(1.6, 120, 0)).toMatchObject({ count: 4, isTap: true });
    expect(countFromTime(0.1, 120, 0)).toMatchObject({ count: 1, isTap: false });
    expect(countFromTime(3.6, 120, 0)).toMatchObject({ count: 8, isTap: true });
  });

  it('starts counting from the offset, not from zero', () => {
    expect(countFromTime(12.3, 125, 12.3)?.count).toBe(1);
    expect(countFromTime(12.3 + 60 / 125 + 0.01, 125, 12.3)?.count).toBe(2);
  });

  it('lands on the beat exactly, without slipping to the beat before', () => {
    // 0.1 + 0.2 style rounding must not turn count 4 into count 3.
    for (let beat = 0; beat < 64; beat += 1) {
      const time = 3.7 + beat * (60 / 133);
      expect(countFromTime(time, 133, 3.7)?.count).toBe((beat % 8) + 1);
    }
  });

  it('seek: the count depends only on where the song is', () => {
    const bpm = 128;
    const offset = 1.25;
    const beat = 60 / bpm;
    // Jump far forward, then back, then to the same place again.
    const far = countFromTime(offset + 100 * beat + 0.05, bpm, offset);
    const back = countFromTime(offset + 3 * beat + 0.05, bpm, offset);
    const farAgain = countFromTime(offset + 100 * beat + 0.05, bpm, offset);
    expect(far?.count).toBe(5); // 100 beats = 12 full counts + 4 beats
    expect(back?.count).toBe(4);
    expect(farAgain).toEqual(far);
  });

  it('pause: the same time always gives the same count', () => {
    const first = countFromTime(42.42, 125, 0.3);
    for (let i = 0; i < 100; i += 1) {
      expect(countFromTime(42.42, 125, 0.3)).toEqual(first);
    }
  });

  it('half speed: the count follows song time, so it moves half as fast on the wall clock', () => {
    const bpm = 120; // beat = 0.5 s of song
    const songTimeAfter = (wallSeconds: number, rate: number) => wallSeconds * rate;
    // After 4 wall seconds: full speed is on beat 8 (count 1 again), half speed on beat 4 (count 5).
    expect(countFromTime(songTimeAfter(4, 1) + 0.01, bpm, 0)?.beatIndex).toBe(8);
    expect(countFromTime(songTimeAfter(4, 0.5) + 0.01, bpm, 0)?.beatIndex).toBe(4);
    expect(countFromTime(songTimeAfter(4, 0.5) + 0.01, bpm, 0)?.count).toBe(5);
  });

  it('negative time before the first 1 counts backwards: … 7, 8, then 1', () => {
    const bpm = 120;
    const offset = 10;
    expect(countFromTime(10 - 0.25, bpm, offset)).toMatchObject({ count: 8, beatIndex: -1, barIndex: -1, isTap: true });
    expect(countFromTime(10 - 0.75, bpm, offset)).toMatchObject({ count: 7, beatIndex: -2 });
    expect(countFromTime(10 - 3.75, bpm, offset)).toMatchObject({ count: 1, beatIndex: -8, barIndex: -1 });
    expect(countFromTime(10 - 4.25, bpm, offset)).toMatchObject({ count: 8, beatIndex: -9, barIndex: -2 });
    // The very start of the song, well before the first 1, and a negative clock too.
    expect(countFromTime(0, bpm, offset)?.count).toBe(5);
    expect(countFromTime(-0.25, bpm, 0)?.count).toBe(8);
  });

  it('gives a phase from 0 up to 1 inside every beat, also before the first 1', () => {
    expect(countFromTime(0.25, 120, 0)?.phase).toBeCloseTo(0.5, 6);
    expect(countFromTime(-0.125, 120, 0)?.phase).toBeCloseTo(0.75, 6);
    for (let t = -5; t < 5; t += 0.0371) {
      const phase = countFromTime(t, 127.5, 0.4)?.phase ?? -1;
      expect(phase).toBeGreaterThanOrEqual(0);
      expect(phase).toBeLessThan(1);
    }
  });

  it('refuses nonsense instead of showing a wrong count', () => {
    expect(countFromTime(1, 0, 0)).toBeNull();
    expect(countFromTime(1, -120, 0)).toBeNull();
    expect(countFromTime(Number.NaN, 120, 0)).toBeNull();
    expect(countFromTime(1, 120, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('formatBpm', () => {
  it('shows whole numbers plainly and others with one decimal', () => {
    expect(formatBpm(125)).toBe('125');
    expect(formatBpm(127.5)).toBe('127.5');
    expect(formatBpm(127.26)).toBe('127.3');
  });
});
