// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COPY, SONG_LIST } from './content';
import { CounterPlayer } from './counterPlayer';
import { SONGS } from './engine/song';
import { partStartSec, songEndSec, splitTitle } from './engine/songMap';
import { ScreenWake } from './screenWake';

/* A browser's audio with a clock moved by hand, and frames run by hand. */
class FakeSource {
  buffer: { duration: number } | null = null;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  onended: (() => void) | null = null;
  stopped = false;
  endsAt = Infinity;
  connect(): void {}
  start(when: number, offset: number): void {
    if (!this.loop) this.endsAt = when + (this.buffer?.duration ?? 0) - offset;
  }
  stop(): void {
    this.stopped = true;
  }
}

const LENGTH = 253.4;
const audio = {
  clock: { currentTime: 0 } as { currentTime: number },
  sources: [] as FakeSource[],
  closed: 0,
  context() {
    return this.ctx as unknown as AudioContext;
  },
  ctx: {} as object,
  async unlock() {
    return this.context();
  },
  running() {
    return this.context();
  },
  latency: () => 0,
  close() {
    this.closed += 1;
  },
};

let frames: Map<number, () => void>;
let hidden = false;
let wake: { hold: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> };
let requests: { url: string; signal: AbortSignal; answer: (ok: boolean) => void }[];
let player: CounterPlayer;

const fetcher = (url: string, signal: AbortSignal) =>
  new Promise<Response>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    requests.push({
      url,
      signal,
      answer: (ok) =>
        ok ? resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) } as Response) : reject(new TypeError('offline')),
    });
  });

const settle = async () => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
};
const frame = () => {
  const due = [...frames.values()];
  frames.clear();
  due.forEach((run) => run());
};
const tick = (seconds: number) => {
  audio.clock.currentTime += seconds;
  for (const s of audio.sources) {
    if (!s.stopped && audio.clock.currentTime >= s.endsAt) {
      s.stopped = true;
      s.onended?.();
    }
  }
  frame();
};
const sounding = () => audio.sources.filter((s) => !s.stopped).length;
const setHidden = (value: boolean) => {
  hidden = value;
  document.dispatchEvent(new Event('visibilitychange'));
};
const view = () => player.getView();
const make = () => new CounterPlayer({ audio, supported: () => true, fetcher, wake });
const playNow = async () => {
  player.togglePlay();
  await settle();
  requests[requests.length - 1]?.answer(true);
  await settle();
  tick(0.04);
};
/** Go to a song time by the clock, from the start of a part. */
const runTo = (time: number) => tick(time - (audio.clock.currentTime - playedFrom));
let playedFrom = 0;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  frames = new Map();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => (frames.set((id += 1), run), id));
  vi.stubGlobal('cancelAnimationFrame', (n: number) => frames.delete(n));
  hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  window.localStorage.clear();
  audio.sources = [];
  audio.closed = 0;
  audio.clock = {
    currentTime: 0,
    destination: {},
    createBufferSource: () => {
      const s = new FakeSource();
      audio.sources.push(s);
      return s;
    },
    createGain: () => ({
      gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} },
      connect() {},
      disconnect() {},
    }),
    decodeAudioData: async () => ({ duration: LENGTH }),
  } as unknown as { currentTime: number };
  audio.ctx = audio.clock;
  playedFrom = 0.04;
  wake = { hold: vi.fn(), release: vi.fn() };
  requests = [];
  player = make();
  player.start();
});

afterEach(() => {
  player.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the song list on the page', () => {
  it('says the same as the songs the player has', () => {
    expect(SONG_LIST).toEqual(
      SONGS.map(({ id, map }) => ({ id, name: splitTitle(map.title).name, by: splitTitle(map.title).by, bpm: map.bpm })),
    );
  });
});

describe('before the first play', () => {
  it('downloads nothing on open, on picking a song, or on a jump', async () => {
    player.pickSong('esa-mujer');
    player.jump(2);
    await settle();
    expect(requests).toHaveLength(0);
    expect(view()).toMatchObject({ songId: 'esa-mujer', partIndex: 2, count: 1, state: 'ready' });
  });

  it('invites a press, with the length already there', () => {
    expect(view()).toMatchObject({ idleWord: 'Press play', count: null, state: 'ready', elapsed: '0:00', length: '4:13', head: 0, message: '' });
  });
});

describe('play', () => {
  it('loads the picked song, says so only when slow, and never says Press play meanwhile', async () => {
    player.togglePlay();
    expect(view()).toMatchObject({ state: 'loading', idleWord: 'Loading', count: null, message: '' });
    vi.advanceTimersByTime(300);
    expect(view().message).toBe('Loading the song\u2026');
    expect(requests.map((r) => r.url)).toEqual([SONGS[0].file]);
    requests[0].answer(true);
    await settle();
    tick(1);
    expect(view()).toMatchObject({ state: 'playing', message: COPY.soundTip });
    expect(view().count).toBeGreaterThan(0);
  });

  it('a double tap starts one download and one sound', async () => {
    player.togglePlay();
    player.togglePlay();
    await settle();
    requests[0].answer(true);
    await settle();
    expect(requests).toHaveLength(1);
    expect(audio.sources).toHaveLength(1);
    expect(view().state).toBe('playing');
  });

  it('gives the sound tip on the first play of a visit only', async () => {
    await playNow();
    expect(view().message).toBe(COPY.soundTip);
    player.togglePlay();
    player.togglePlay();
    await settle();
    expect(view()).toMatchObject({ state: 'playing', message: '' });
  });

  it('no signal: says so, keeps the song, and the next press tries again', async () => {
    player.pickSong('esa-mujer');
    player.togglePlay();
    await settle();
    requests[0].answer(false);
    await settle();
    expect(view()).toMatchObject({ songId: 'esa-mujer', state: 'ready', problem: true });
    expect(view().message).toMatch(/didn\u2019t load/);
    player.togglePlay();
    expect(view()).toMatchObject({ state: 'loading', problem: false, message: '' });
    await settle();
    requests[1].answer(true);
    await settle();
    expect(view()).toMatchObject({ songId: 'esa-mujer', state: 'playing' });
  });

  it('says so where the browser has no sound, and downloads nothing', () => {
    player.stop();
    player = new CounterPlayer({ audio, supported: () => false, fetcher, wake });
    player.start();
    player.togglePlay();
    expect(view()).toMatchObject({ problem: true, state: 'ready' });
    expect(requests).toHaveLength(0);
  });
});

describe('picking the other song', () => {
  it('while playing: stops, starts from the top, loop off, and does not play by itself', async () => {
    await playNow();
    player.jump(4);
    player.toggleLoop();
    expect(view()).toMatchObject({ loop: true, message: 'Looping Mambo 1.' });
    player.pickSong('esa-mujer');
    await settle();
    expect(sounding()).toBe(0);
    expect(requests).toHaveLength(1);
    expect(view()).toMatchObject({ songId: 'esa-mujer', partIndex: 0, count: null, loop: false, state: 'ready', message: '', elapsed: '0:00', length: '4:40' });
  });

  it('mid-load: drops the download and leaves no loading message behind', async () => {
    player.togglePlay();
    vi.advanceTimersByTime(300);
    player.pickSong('esa-mujer');
    expect(requests[0].signal.aborted).toBe(true);
    vi.advanceTimersByTime(1000);
    await settle();
    expect(view()).toMatchObject({ message: '', state: 'ready', idleWord: 'Press play' });
    expect(audio.sources).toHaveLength(0);
  });

  it('is remembered on the next visit', () => {
    player.pickSong('esa-mujer');
    player.stop();
    player = make();
    player.start();
    expect(view().songId).toBe('esa-mujer');
  });

  it('an unknown saved id or blocked storage gives the first song', () => {
    player.stop();
    window.localStorage.setItem('bachata-counter.song', 'gone');
    player = make();
    player.start();
    expect(view().songId).toBe('dardos');
    player.stop();
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    player = make();
    player.start();
    expect(view().songId).toBe('dardos');
    player.pickSong('esa-mujer');
    expect(view().songId).toBe('esa-mujer');
  });
});

describe('leaving the page', () => {
  it('while playing: sound, frames, wake lock and audio all end', async () => {
    await playNow();
    expect(frames.size).toBe(1);
    player.stop();
    expect(sounding()).toBe(0);
    expect(frames.size).toBe(0);
    expect(wake.release).toHaveBeenCalled();
    expect(audio.closed).toBe(1);
  });

  it('while loading: drops the download, and nothing starts later', async () => {
    player.togglePlay();
    player.stop();
    expect(requests[0].signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    await settle();
    expect(audio.sources).toHaveLength(0);
    expect(frames.size).toBe(0);
  });

  it('coming back works without a reload', async () => {
    await playNow();
    player.stop();
    player.start();
    expect(view()).toMatchObject({ state: 'ready', count: null, elapsed: '0:00' });
    await playNow();
    expect(view().state).toBe('playing');
  });

  it('Back out of the browser memory starts from the top', async () => {
    await playNow();
    player.jump(3);
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    expect(view()).toMatchObject({ state: 'ready', partIndex: 0, count: null });
    expect(sounding()).toBe(0);
  });
});

describe('the app put away', () => {
  it('pauses mid-song, says so on return, and one press carries on from the same place', async () => {
    await playNow();
    player.jump(3);
    tick(3);
    const { elapsed } = view();
    setHidden(true);
    expect(view().state).toBe('ready');
    expect(sounding()).toBe(0);
    setHidden(false);
    expect(view().message).toMatch(/paused while the page was hidden/);
    player.togglePlay();
    await settle();
    tick(0.05);
    expect(view()).toMatchObject({ state: 'playing', elapsed, partIndex: 3, message: '' });
  });

  it('put away during the load: does not play unseen', async () => {
    player.togglePlay();
    vi.advanceTimersByTime(300);
    setHidden(true);
    requests[0].answer(true);
    await settle();
    expect(sounding()).toBe(0);
    expect(wake.hold).not.toHaveBeenCalled();
    expect(view()).toMatchObject({ state: 'ready', message: '' });
    setHidden(false);
    expect(view().message).toMatch(/paused while/);
  });
});

describe('the end of Dardos', () => {
  it('does not say End until the music stops, and the length stays put', async () => {
    const seen = new Set<string>();
    player.subscribe(() => seen.add(view().length));
    await playNow();
    runTo(songEndSec(SONGS[0].map) + 1);
    expect(view()).toMatchObject({ state: 'playing', count: null, idleWord: 'Outro', head: 100 });
    tick(5);
    expect(view().idleWord).not.toBe('End');
    tick(10);
    expect(view()).toMatchObject({ state: 'ready', idleWord: 'End', elapsed: '4:13', message: 'End of the song. Press play to start again.' });
    expect([...seen]).toEqual(['4:13']);
    player.togglePlay();
    await settle();
    tick(1);
    expect(view()).toMatchObject({ state: 'playing', partIndex: 0, elapsed: '0:00' });
  });
});

describe('the song line', () => {
  it('meets the edge of each part, measured in counts', () => {
    for (const song of SONGS) {
      player.pickSong(song.id);
      const total = song.map.parts.reduce((n, p) => n + p.counts, 0);
      let before = 0;
      song.map.parts.forEach((part, i) => {
        player.jump(i);
        expect(view().partIndex).toBe(i);
        expect(view().head).toBeCloseTo((before / total) * 100, 0);
        before += part.counts;
      });
    }
  });
});

describe('part buttons', () => {
  it('next, previous and the last part', () => {
    player.next();
    expect(view().partIndex).toBe(0);
    player.next();
    expect(view().partIndex).toBe(1);
    player.previous();
    expect(view().partIndex).toBe(0);
    player.jump(SONGS[0].map.parts.length - 1);
    player.next();
    expect(view().message).toBe('This is the last part.');
  });

  it('loop goes round the part, moves with a jump, and says when it is off', async () => {
    await playNow();
    player.toggleLoop();
    expect(view().message).toBe('Looping Intro.');
    player.jump(4);
    tick(0.04);
    const { map } = SONGS[0];
    tick(partStartSec(map, 5) - partStartSec(map, 4) + 0.01);
    expect(view()).toMatchObject({ partIndex: 4, phraseIndex: 0, count: 1 });
    player.toggleLoop();
    expect(view()).toMatchObject({ loop: false, message: 'Loop off. The song plays on.' });
  });
});

describe('keeping the screen on', () => {
  it('only while playing', async () => {
    player.jump(1);
    expect(wake.hold).not.toHaveBeenCalled();
    await playNow();
    expect(wake.hold).toHaveBeenCalledTimes(1);
    for (const end of [() => player.togglePlay(), () => setHidden(true), () => tick(400)]) {
      if (view().state !== 'playing') {
        hidden = false;
        player.togglePlay();
        await settle();
      }
      wake.release.mockClear();
      end();
      expect(wake.release).toHaveBeenCalled();
      expect(view().state).toBe('ready');
    }
  });

  it('gives back a lock that arrives after the pause, and is silent where unsupported', async () => {
    const lock = { release: vi.fn(async () => undefined) };
    let give: (l: typeof lock) => void = () => undefined;
    vi.stubGlobal('navigator', { wakeLock: { request: () => new Promise((r) => (give = r)) } });
    const screen = new ScreenWake();
    screen.hold();
    screen.release();
    give(lock);
    await settle();
    expect(lock.release).toHaveBeenCalledTimes(1);
    screen.hold();
    give(lock);
    await settle();
    screen.release();
    expect(lock.release).toHaveBeenCalledTimes(2);
    vi.stubGlobal('navigator', {});
    expect(() => { screen.hold(); screen.release(); }).not.toThrow();
  });
});
