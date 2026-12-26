import { describe, expect, it } from 'vitest';
import { FileSong } from './fileSong';
import { ESA_MUJER, SONG } from './song';
import type { SoundOutput } from './songSource';
import { type SongMap, partLoop, partStartSec, positionAt, songEndSec, timeline } from './songMap';

/*
 * A stand-in for the browser's audio, with a clock the tests move by hand.
 * Each sound keeps its own playhead by the Web Audio rules (start time,
 * offset, loop start and end), worked out here separately from the code
 * under test, so "the song time" can be checked against "what is heard".
 */

class FakeParam {
  value = 1;
  setValueAtTime(value: number): void {
    this.value = value;
  }
  linearRampToValueAtTime(): void {}
  cancelScheduledValues(): void {}
}

class FakeGain {
  gain = new FakeParam();
  connect(): void {}
  disconnect(): void {}
}

class FakeSource {
  buffer: { duration: number } | null = null;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  offset = 0;
  stopAt = Infinity;
  done = false;

  connect(): void {}
  start(when: number, offset: number): void {
    this.startedAt = when;
    this.offset = offset;
  }
  stop(when: number): void {
    this.stopAt = Math.min(this.stopAt, when);
  }

  /** The place in the recording this sound plays at a clock time, or null when silent. */
  playhead(clock: number): number | null {
    if (this.startedAt === null || clock < this.startedAt || clock >= this.stopAt) return null;
    const length = this.buffer?.duration ?? 0;
    const at = this.offset + (clock - this.startedAt);
    const loops = this.loop && this.loopEnd > this.loopStart && this.offset < this.loopEnd;
    if (loops) {
      if (at < this.loopEnd) return at;
      return this.loopStart + ((at - this.loopEnd) % (this.loopEnd - this.loopStart));
    }
    return at < length ? at : null;
  }

  /** True once this sound can no longer be heard. */
  over(clock: number): boolean {
    if (this.startedAt === null) return false;
    if (clock >= this.stopAt) return true;
    return clock >= this.startedAt && this.playhead(clock) === null;
  }
}

class FakeContext {
  currentTime = 0;
  state: 'running' | 'suspended' = 'suspended';
  destination = {};
  sources: FakeSource[] = [];
  decodes = 0;

  constructor(
    private readonly length: number,
    public readable = true,
  ) {}

  createBufferSource(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createGain(): FakeGain {
    return new FakeGain();
  }
  decodeAudioData(): Promise<{ duration: number }> {
    this.decodes += 1;
    return this.readable ? Promise.resolve({ duration: this.length }) : Promise.reject(new Error('unreadable'));
  }

  /** Move the clock on, ending sounds as the browser would. */
  tick(seconds: number): void {
    this.currentTime += seconds;
    for (const source of this.sources) {
      if (!source.done && source.over(this.currentTime)) {
        source.done = true;
        source.onended?.();
      }
    }
  }

  /** What comes out of the speaker at a clock time: the newest sound still playing. */
  sounding(clock: number): number | null {
    for (let i = this.sources.length - 1; i >= 0; i -= 1) {
      const at = this.sources[i]?.playhead(clock) ?? null;
      if (at !== null) return at;
    }
    return null;
  }
}

class FakeOutput implements SoundOutput {
  lag = 0;
  canWake = true;
  constructor(readonly ctx: FakeContext) {}
  private real(): AudioContext {
    return this.ctx as unknown as AudioContext;
  }
  context(): AudioContext | null {
    return this.real();
  }
  async unlock(): Promise<AudioContext | null> {
    if (this.canWake) this.ctx.state = 'running';
    return this.running();
  }
  running(): AudioContext | null {
    return this.ctx.state === 'running' ? this.real() : null;
  }
  latency(): number {
    return this.lag;
  }
}

/** 120 BPM, first 1 at 1.0 s; the recording runs on 3 s past the last part. */
const MAP: SongMap = {
  title: 'Test',
  bpm: 120,
  firstOneSec: 1,
  parts: [
    { name: 'Intro', kind: 'intro', counts: 16 }, // 1 to 9 s
    { name: 'Break', kind: 'mambo', counts: 12 }, // 9 to 15 s: one 8-count and a short one of 4
    { name: 'Outro', kind: 'outro', counts: 16 }, // 15 to 23 s
  ],
};
const LENGTH = 26;

interface Rig {
  ctx: FakeContext;
  output: FakeOutput;
  song: FileSong;
  fetches: () => number;
  net: { ok: boolean; online: boolean };
}

function rig(map: SongMap = MAP, length = LENGTH): Rig {
  const ctx = new FakeContext(length);
  const output = new FakeOutput(ctx);
  const net = { ok: true, online: true };
  let fetches = 0;
  const fetcher = (): Promise<Response> => {
    fetches += 1;
    if (!net.online) return Promise.reject(new TypeError('offline'));
    return Promise.resolve({ ok: net.ok, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) } as Response);
  };
  const song = new FileSong(output, map, 'song.mp3', fetcher);
  return { ctx, output, song, fetches: () => fetches, net };
}

/** Play, and step past the short quiet lead-in. */
async function start(r: Rig): Promise<void> {
  expect(await r.song.play()).toBe(true);
  r.ctx.tick(0.04);
}

describe('loading the file', () => {
  it('fetches and decodes once, however often it is asked', async () => {
    const r = rig();
    expect(r.song.loadState).toBe('idle');
    expect(r.song.duration()).toBeNull();
    const first = r.song.prepare();
    expect(r.song.loadState).toBe('loading');
    expect(await first).toBe(true);
    expect(await r.song.prepare()).toBe(true);
    expect(r.song.loadState).toBe('ready');
    expect(r.song.duration()).toBe(LENGTH);
    expect(r.fetches()).toBe(1);
    expect(r.ctx.decodes).toBe(1);
  });

  it('loads before any press, without starting sound', async () => {
    const r = rig();
    await r.song.prepare();
    expect(r.ctx.state).toBe('suspended');
    expect(r.song.playing).toBe(false);
    expect(r.ctx.sources).toHaveLength(0);
  });

  it('no internet: says failed, plays nothing, and works on the next try', async () => {
    const r = rig();
    r.net.online = false;
    expect(await r.song.play()).toBe(false);
    expect(r.song.loadState).toBe('failed');
    expect(r.song.playing).toBe(false);
    r.net.online = true;
    expect(await r.song.play()).toBe(true);
    expect(r.song.loadState).toBe('ready');
    expect(r.song.playing).toBe(true);
    expect(r.fetches()).toBe(2);
  });

  it('a missing file fails and can be tried again', async () => {
    const r = rig();
    r.net.ok = false;
    expect(await r.song.prepare()).toBe(false);
    expect(r.song.loadState).toBe('failed');
    r.net.ok = true;
    expect(await r.song.prepare()).toBe(true);
  });

  it('a file the browser cannot read fails and can be tried again', async () => {
    const r = rig();
    r.ctx.readable = false;
    expect(await r.song.prepare()).toBe(false);
    expect(r.song.loadState).toBe('failed');
    r.ctx.readable = true;
    expect(await r.song.prepare()).toBe(true);
  });

  it('keeps a jump made before the file had loaded', async () => {
    const r = rig();
    r.song.seek(9);
    expect(r.song.currentTime()).toBe(9);
    await start(r);
    expect(r.ctx.sounding(r.ctx.currentTime)).toBeCloseTo(9, 9);
  });

  it('sound that will not wake: loaded, but play says no', async () => {
    const r = rig();
    r.output.canWake = false;
    expect(await r.song.play()).toBe(false);
    expect(r.song.loadState).toBe('ready');
    expect(r.song.playing).toBe(false);
  });
});

describe('playing: the time comes from the audio clock', () => {
  it('starts at the start of the file, before the first 1', async () => {
    const r = rig();
    await start(r);
    expect(r.song.playing).toBe(true);
    expect(r.song.currentTime()).toBeCloseTo(0, 9);
    expect(positionAt(MAP, r.song.currentTime())).toMatchObject({ beforeStart: true, partIndex: 0 });
    r.ctx.tick(1.01);
    expect(positionAt(MAP, r.song.currentTime())).toMatchObject({ beforeStart: false, partIndex: 0, count: 1 });
  });

  it('stays in step with what is heard', async () => {
    const r = rig();
    await start(r);
    for (let i = 0; i < 400; i += 1) {
      r.ctx.tick(0.0531);
      expect(r.song.currentTime()).toBeCloseTo(r.ctx.sounding(r.ctx.currentTime) ?? Number.NaN, 6);
    }
  });

  it('allows for the time sound takes to reach the ear', async () => {
    const r = rig();
    r.output.lag = 0.12;
    await start(r);
    r.ctx.tick(0.05);
    // Nothing has reached the ear yet: the song still stands at its start.
    expect(r.song.currentTime()).toBe(0);
    r.ctx.tick(2);
    expect(r.song.currentTime()).toBeCloseTo(r.ctx.sounding(r.ctx.currentTime - 0.12) ?? Number.NaN, 6);
  });

  it('stands still when the clock does (sound held up), then carries on', async () => {
    const r = rig();
    await start(r);
    r.ctx.tick(3);
    const held = r.song.currentTime();
    r.ctx.state = 'suspended';
    expect(r.song.currentTime()).toBe(held);
    r.ctx.state = 'running';
    r.ctx.tick(1);
    expect(r.song.currentTime()).toBeCloseTo(held + 1, 9);
  });

  it('pause holds the time, and play carries on from it', async () => {
    const r = rig();
    await start(r);
    r.ctx.tick(5.5);
    r.song.pause();
    expect(r.song.playing).toBe(false);
    expect(r.song.currentTime()).toBeCloseTo(5.5, 9);
    r.ctx.tick(60);
    expect(r.song.currentTime()).toBeCloseTo(5.5, 9);
    expect(r.ctx.sounding(r.ctx.currentTime)).toBeNull();
    await start(r);
    expect(r.ctx.sounding(r.ctx.currentTime)).toBeCloseTo(5.5, 9);
    r.ctx.tick(1);
    expect(r.song.currentTime()).toBeCloseTo(6.5, 9);
  });

  it('pause does not count as the end of the song', async () => {
    const r = rig();
    let ended = 0;
    r.song.onEnded = () => (ended += 1);
    await start(r);
    r.ctx.tick(2);
    r.song.pause();
    r.ctx.tick(1);
    expect(ended).toBe(0);
  });
});

describe('jumping', () => {
  it('moves while paused, and plays from there', async () => {
    const r = rig();
    await r.song.prepare();
    r.song.seek(partStartSec(MAP, 2));
    expect(r.song.currentTime()).toBe(15);
    await start(r);
    expect(r.ctx.sounding(r.ctx.currentTime)).toBeCloseTo(15, 9);
  });

  it('moves while playing: the sound and the count land on the same place', async () => {
    const r = rig();
    await start(r);
    r.ctx.tick(3);
    r.song.seek(partStartSec(MAP, 1));
    // Straight away the screen shows the new place, not the old one.
    expect(positionAt(MAP, r.song.currentTime())).toMatchObject({ partIndex: 1, count: 1 });
    r.ctx.tick(0.04);
    expect(r.ctx.sounding(r.ctx.currentTime)).toBeCloseTo(9, 9);
    r.ctx.tick(2.2);
    expect(r.song.currentTime()).toBeCloseTo(11.2, 6);
    expect(r.song.currentTime()).toBeCloseTo(r.ctx.sounding(r.ctx.currentTime) ?? Number.NaN, 6);
  });

  it('a jump is not the end of the song', async () => {
    const r = rig();
    let ended = 0;
    r.song.onEnded = () => (ended += 1);
    await start(r);
    r.ctx.tick(1);
    r.song.seek(15);
    r.song.seek(9);
    r.ctx.tick(1);
    expect(ended).toBe(0);
    expect(r.song.playing).toBe(true);
  });

  it('keeps a wild jump inside the file', async () => {
    const r = rig();
    await r.song.prepare();
    r.song.seek(-5);
    expect(r.song.currentTime()).toBe(0);
    r.song.seek(999);
    expect(r.song.currentTime()).toBe(LENGTH);
    r.song.seek(Number.NaN);
    expect(r.song.currentTime()).toBe(0);
  });
});

describe('looping a part', () => {
  it('goes back to the start of the part at its end, in step with what is heard', async () => {
    const r = rig();
    await r.song.prepare();
    r.song.seek(partStartSec(MAP, 1), partLoop(MAP, 1)); // 9 to 15 s
    await start(r);
    for (let i = 0; i < 600; i += 1) {
      r.ctx.tick(0.0531);
      const time = r.song.currentTime();
      expect(time).toBeCloseTo(r.ctx.sounding(r.ctx.currentTime) ?? Number.NaN, 6);
      expect(positionAt(MAP, time)?.partIndex).toBe(1);
    }
  });

  it('a part with a short last 8-count loops from its cut-off count straight to 1', async () => {
    const r = rig();
    await r.song.prepare();
    r.song.seek(partStartSec(MAP, 1), partLoop(MAP, 1));
    await start(r);
    r.ctx.tick(5.9);
    expect(positionAt(MAP, r.song.currentTime())).toMatchObject({ phraseIndex: 1, phraseCounts: 4, count: 4 });
    r.ctx.tick(0.2);
    expect(positionAt(MAP, r.song.currentTime())).toMatchObject({ partIndex: 1, phraseIndex: 0, count: 1 });
  });

  it('switched on while playing: nothing jumps, then it loops', async () => {
    const r = rig();
    await start(r);
    r.ctx.tick(10.3);
    const before = r.song.currentTime();
    r.song.setLoop(partLoop(MAP, 1));
    expect(r.song.currentTime()).toBeCloseTo(before, 9);
    r.ctx.tick(0.5);
    expect(r.song.currentTime()).toBeCloseTo(before + 0.5, 6);
    r.ctx.tick(4.5);
    // 10.3 + 5 s would be 15.3: past the end at 15, so 0.3 s into the part again.
    expect(r.song.currentTime()).toBeCloseTo(9.3, 6);
    expect(r.song.currentTime()).toBeCloseTo(r.ctx.sounding(r.ctx.currentTime) ?? Number.NaN, 6);
  });

  it('switched off while playing: nothing jumps, then the song plays on', async () => {
    const r = rig();
    await r.song.prepare();
    r.song.seek(9, partLoop(MAP, 1));
    await start(r);
    r.ctx.tick(8); // once round: 2 s into the part
    expect(r.song.currentTime()).toBeCloseTo(11, 6);
    r.song.setLoop(null);
    expect(r.song.currentTime()).toBeCloseTo(11, 6);
    r.ctx.tick(5);
    expect(r.song.currentTime()).toBeCloseTo(16, 6);
    expect(positionAt(MAP, r.song.currentTime())?.partIndex).toBe(2);
    expect(r.song.currentTime()).toBeCloseTo(r.ctx.sounding(r.ctx.currentTime) ?? Number.NaN, 6);
  });

  it('switched on just as the sound runs past the part: stays in the part the ear is in', async () => {
    const r = rig();
    r.output.lag = 0.2;
    await start(r);
    r.ctx.tick(15.1); // the sound is at 15.1 (next part); the ear is at 14.9
    expect(positionAt(MAP, r.song.currentTime())?.partIndex).toBe(1);
    r.song.setLoop(partLoop(MAP, 1));
    r.ctx.tick(1);
    expect(positionAt(MAP, r.song.currentTime())?.partIndex).toBe(1);
    r.ctx.tick(30);
    expect(positionAt(MAP, r.song.currentTime())?.partIndex).toBe(1);
    expect(r.song.playing).toBe(true);
  });

  it('switched on in the sound after the last part: goes to the start of that part', async () => {
    const r = rig();
    await r.song.prepare();
    r.song.seek(24);
    await start(r);
    r.song.setLoop(partLoop(MAP, 2));
    r.ctx.tick(0.1);
    expect(positionAt(MAP, r.song.currentTime())).toMatchObject({ partIndex: 2, ended: false });
    expect(r.song.currentTime()).toBeLessThan(15.2);
  });

  it('a loop never ends the song', async () => {
    const r = rig();
    let ended = 0;
    r.song.onEnded = () => (ended += 1);
    await r.song.prepare();
    r.song.seek(15, partLoop(MAP, 2));
    await start(r);
    r.ctx.tick(500);
    expect(ended).toBe(0);
    expect(r.song.playing).toBe(true);
    expect(positionAt(MAP, r.song.currentTime())?.partIndex).toBe(2);
  });

  it('the same loop set twice starts nothing new', async () => {
    const r = rig();
    await r.song.prepare();
    r.song.seek(9, partLoop(MAP, 1));
    await start(r);
    const sounds = r.ctx.sources.length;
    r.song.setLoop(partLoop(MAP, 1));
    expect(r.ctx.sources).toHaveLength(sounds);
  });

  it('a loop the file stops short of is left out', async () => {
    const r = rig(MAP, 12); // the file ends inside the Break
    await r.song.prepare();
    r.song.seek(15, partLoop(MAP, 2));
    expect(r.song.currentTime()).toBe(12);
    let ended = 0;
    r.song.onEnded = () => (ended += 1);
    await start(r); // at the end with no usable loop: from the top
    expect(r.song.currentTime()).toBeCloseTo(0, 9);
    r.ctx.tick(12.5);
    expect(ended).toBe(1);
  });
});

describe('the end of the recording', () => {
  it('plays on past the last part to the end of the file, then says so once', async () => {
    const r = rig();
    let ended = 0;
    r.song.onEnded = () => (ended += 1);
    await r.song.prepare();
    r.song.seek(22);
    await start(r);
    r.ctx.tick(2); // 24 s: the last part ended at 23, the file runs to 26
    expect(ended).toBe(0);
    expect(r.song.playing).toBe(true);
    expect(positionAt(MAP, r.song.currentTime())).toMatchObject({ ended: true, partIndex: 2 });
    r.ctx.tick(2.5);
    expect(ended).toBe(1);
    expect(r.song.playing).toBe(false);
    expect(r.song.currentTime()).toBe(LENGTH);
    r.ctx.tick(10);
    expect(ended).toBe(1);
  });

  it('never gives a time past the end of the file', async () => {
    const r = rig();
    r.output.lag = 0;
    await r.song.prepare();
    r.song.seek(25.5);
    await start(r);
    for (let i = 0; i < 40; i += 1) {
      r.ctx.currentTime += 0.05; // the clock runs on before the browser says "ended"
      expect(r.song.currentTime()).toBeLessThanOrEqual(LENGTH);
    }
  });

  it('play after the end starts from the top', async () => {
    const r = rig();
    await r.song.prepare();
    r.song.seek(25.9);
    await start(r);
    r.ctx.tick(1);
    expect(r.song.playing).toBe(false);
    await start(r);
    expect(r.song.playing).toBe(true);
    expect(r.song.currentTime()).toBeCloseTo(0, 9);
  });
});

describe('closing, when another song is picked', () => {
  it('stops the sound, keeps the place, and is not the end of the song', async () => {
    const r = rig();
    let ended = 0;
    r.song.onEnded = () => (ended += 1);
    await start(r);
    r.ctx.tick(3);
    r.song.close();
    expect(r.song.playing).toBe(false);
    r.ctx.tick(1);
    expect(r.ctx.sounding(r.ctx.currentTime)).toBeNull();
    r.ctx.tick(60);
    expect(ended).toBe(0);
  });

  it('a play still waiting for the file never starts', async () => {
    const r = rig();
    const waiting = r.song.play();
    r.song.close();
    expect(await waiting).toBe(false);
    expect(r.song.playing).toBe(false);
    expect(r.ctx.sources).toHaveLength(0);
  });

  it('a new source for the other song starts from the top, with no loop', async () => {
    const r = rig();
    await r.song.prepare();
    r.song.seek(9, partLoop(MAP, 1));
    await start(r);
    r.ctx.tick(2);
    r.song.close();
    const next = new FileSong(r.output, SONG, 'other.mp3', () =>
      Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) } as Response),
    );
    expect(next.currentTime()).toBe(0);
    expect(await next.play()).toBe(true);
    r.ctx.tick(0.04);
    const newest = r.ctx.sources[r.ctx.sources.length - 1];
    expect(newest?.offset).toBe(0);
    expect(newest?.loop).toBe(false);
  });
});

describe('the real map on the recorded-file source', () => {
  it('walks the whole song: each part starts on 1 and the count follows the sound', async () => {
    const end = songEndSec(SONG);
    const r = rig(SONG, end + 2.9);
    await start(r);
    let lastPart = -1;
    while (r.song.playing && r.ctx.currentTime < 400) {
      r.ctx.tick(0.05);
      const time = r.song.currentTime();
      const position = positionAt(SONG, time);
      expect(position).not.toBeNull();
      if (!position || position.beforeStart || position.ended) continue;
      if (position.partIndex !== lastPart) {
        expect(position.partIndex).toBe(lastPart + 1);
        expect(position.count).toBe(1);
        lastPart = position.partIndex;
      }
      expect(position.count).toBeLessThanOrEqual(position.phraseCounts);
    }
    expect(lastPart).toBe(timeline(SONG).length - 1);
    expect(r.song.playing).toBe(false);
  });

  it('Esa Mujer, which speeds up: the count follows its beats through the whole song', async () => {
    const end = songEndSec(ESA_MUJER);
    const r = rig(ESA_MUJER, end + 2);
    await start(r);
    let lastBeat = -1;
    while (r.song.playing && r.ctx.currentTime < 400) {
      r.ctx.tick(0.03);
      const position = positionAt(ESA_MUJER, r.song.currentTime());
      if (!position || position.beforeStart || position.ended) continue;
      // No beat is skipped, even where the band is fastest.
      expect(position.beatIndex - lastBeat).toBeLessThanOrEqual(1);
      lastBeat = position.beatIndex;
    }
    expect(lastBeat).toBe(759);
  });
});
