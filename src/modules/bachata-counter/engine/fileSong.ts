/**
 * The song's sound: a recorded file, fetched and decoded once, then played
 * through Web Audio from memory.
 *
 * Song time is the time in the recording. It is never counted here: it is
 * worked out from the audio clock and the place where the sound was last
 * started (transportTime), so the count on screen and the sound cannot
 * drift apart, also across pause, jump and loop. The loop is the audio
 * node's own, so it repeats without a gap.
 */

import type { LoadState, SongSource, SoundOutput } from './songSource';
import { type Anchor, type Loop, type SongMap, loopWithin, startPoint, transportTime } from './songMap';

/** Quiet moment between asking for sound and the sound starting. */
const LEAD_IN_SEC = 0.04;
/** Starts and stops fade over this long, so they never click. */
const FADE_SEC = 0.02;
/** Pressing play this close to the end of the sound starts it again. */
const END_SLACK_SEC = 0.05;

export type Fetcher = (url: string, signal: AbortSignal) => Promise<Response>;

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** Stopped by us, so its ending is not the end of the song. */
  cancelled: boolean;
}

/** Decode with either form of decodeAudioData: older Safari only has the callback one. */
function decode(ctx: AudioContext, bytes: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise<AudioBuffer>((resolve, reject) => {
    const result = ctx.decodeAudioData(bytes, resolve, reject) as Promise<AudioBuffer> | undefined;
    if (result && typeof result.then === 'function') result.then(resolve, reject);
  });
}

function sameLoop(a: Loop | null, b: Loop | null): boolean {
  if (!a || !b) return a === b;
  return a.startSec === b.startSec && a.endSec === b.endSec;
}

export class FileSong implements SongSource {
  readonly map: SongMap;
  onEnded: (() => void) | null = null;

  private state: LoadState = 'idle';
  private closed = false;
  private loading: Promise<boolean> | null = null;
  private buffer: AudioBuffer | null = null;
  /** Drops the download when the song is closed. */
  private readonly aborter = new AbortController();

  private isPlaying = false;
  private pausedAt = 0;
  /** The loop asked for. */
  private wantedLoop: Loop | null = null;
  /** The loop the sound now playing was started with, cut to fit the file. */
  private activeLoop: Loop | null = null;
  private anchor: Anchor = { songSec: 0, clockSec: 0 };
  /** The anchor counts from this clock time on. */
  private fromClock = 0;
  /** What was playing before that, when the sound carried straight on. */
  private earlier: { anchor: Anchor; loop: Loop | null } | null = null;
  private ctx: AudioContext | null = null;
  private voice: Voice | null = null;

  constructor(
    private readonly audio: SoundOutput,
    map: SongMap,
    private readonly url: string,
    private readonly fetcher: Fetcher = (address, signal) => fetch(address, { signal }),
  ) {
    this.map = map;
  }

  get playing(): boolean {
    return this.isPlaying;
  }

  get loadState(): LoadState {
    return this.state;
  }

  duration(): number | null {
    return this.buffer ? this.buffer.duration : null;
  }

  currentTime(): number {
    const ctx = this.ctx;
    const buffer = this.buffer;
    if (!this.isPlaying || !ctx || !buffer) return this.pausedAt;
    // The clock stands still while sound is held up, and so does the song.
    const heard = ctx.currentTime - this.audio.latency();
    let time: number;
    if (heard >= this.fromClock) time = transportTime(this.anchor, heard, this.activeLoop);
    else if (this.earlier) time = transportTime(this.earlier.anchor, heard, this.earlier.loop);
    else time = this.anchor.songSec;
    return Math.min(buffer.duration, Math.max(0, time));
  }

  /** Fetch and decode the file, once. After a failure the next call tries again. */
  prepare(): Promise<boolean> {
    if (this.closed) return Promise.resolve(false);
    if (!this.loading) {
      this.state = 'loading';
      this.loading = this.load().then((ok) => {
        this.state = ok ? 'ready' : 'failed';
        if (!ok) this.loading = null;
        return ok;
      });
    }
    return this.loading;
  }

  async play(): Promise<boolean> {
    if (this.closed) return false;
    if (this.isPlaying) return true;
    // Both begin inside the press: waking the sound, and loading if still needed.
    const waking = this.audio.unlock();
    const loaded = this.prepare();
    let ctx = await waking;
    if (!(await loaded)) return false;
    // A slow load gives the sound more time to wake.
    ctx = ctx ?? this.audio.running();
    const buffer = this.buffer;
    if (!ctx || !buffer || this.closed) return false;
    if (this.isPlaying) return true;
    const loop = loopWithin(this.wantedLoop, buffer.duration);
    const from = !loop && this.pausedAt >= buffer.duration - END_SLACK_SEC ? 0 : this.pausedAt;
    this.begin(from, ctx, ctx.currentTime + LEAD_IN_SEC, false);
    return true;
  }

  pause(): void {
    if (!this.isPlaying) return;
    this.pausedAt = this.currentTime();
    this.silence(this.ctx ? this.ctx.currentTime : 0);
    this.isPlaying = false;
  }

  close(): void {
    this.closed = true;
    this.onEnded = null;
    this.pause();
    this.aborter.abort();
    // A decoded song is tens of megabytes: let it go now.
    this.buffer = null;
  }

  seek(timeSec: number, loop?: Loop | null): void {
    if (loop !== undefined) this.wantedLoop = loop;
    const time = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
    const ctx = this.ctx;
    if (this.isPlaying && ctx) {
      this.silence(ctx.currentTime);
      this.begin(time, ctx, ctx.currentTime + LEAD_IN_SEC, false);
    } else {
      this.pausedAt = this.buffer ? Math.min(time, this.buffer.duration) : time;
    }
  }

  setLoop(loop: Loop | null): void {
    this.wantedLoop = loop;
    const ctx = this.ctx;
    const buffer = this.buffer;
    if (!this.isPlaying || !ctx || !buffer) return;
    const next = loopWithin(loop, buffer.duration);
    if (sameLoop(next, this.activeLoop)) return;

    // A loop cannot be changed safely on a sound that is playing, so the
    // same sound starts again at the same place with the new loop, and the
    // two cross over: nothing is heard, and the time on screen carries on.
    const when = ctx.currentTime + LEAD_IN_SEC;
    const scheduled = Math.min(buffer.duration, Math.max(0, transportTime(this.anchor, when, this.activeLoop)));
    if (next && scheduled >= next.endSec - 1e-3) {
      // The sound has already run past the loop, though the ear (a moment
      // behind) may not have: go back to what is heard, or to the loop's start.
      const heard = this.currentTime();
      this.silence(ctx.currentTime);
      this.begin(heard, ctx, when, false);
      return;
    }
    this.silence(when);
    this.begin(scheduled, ctx, when, true);
  }

  /* ---- getting ready ---- */

  private async load(): Promise<boolean> {
    try {
      const ctx = this.audio.context();
      if (!ctx) return false;
      const response = await this.fetcher(this.url, this.aborter.signal);
      if (!response.ok) return false;
      const bytes = await response.arrayBuffer();
      if (this.closed) return false;
      const buffer = await decode(ctx, bytes);
      if (this.closed || !(buffer.duration > 0)) return false;
      this.buffer = buffer;
      this.pausedAt = Math.min(this.pausedAt, buffer.duration);
      return true;
    } catch {
      // No internet, a missing file or one the browser cannot read.
      return false;
    }
  }

  /* ---- playing ---- */

  /**
   * Start the sound at a song time, at a clock time a moment ahead.
   * carryOn: the sound before it runs on to that moment, so the time does too.
   */
  private begin(songSec: number, ctx: AudioContext, when: number, carryOn: boolean): void {
    const buffer = this.buffer;
    if (!buffer) return;
    const loop = loopWithin(this.wantedLoop, buffer.duration);
    const from = startPoint(songSec, loop, buffer.duration);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (loop) {
      source.loop = true;
      source.loopStart = loop.startSec;
      source.loopEnd = loop.endSec;
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + FADE_SEC);
    source.connect(gain);
    gain.connect(ctx.destination);

    const voice: Voice = { source, gain, cancelled: false };
    source.onended = () => {
      gain.disconnect();
      if (!voice.cancelled && this.voice === voice) this.finish();
    };
    source.start(when, from);

    this.earlier = carryOn ? { anchor: this.anchor, loop: this.activeLoop } : null;
    this.anchor = { songSec: from, clockSec: when };
    this.fromClock = when;
    this.activeLoop = loop;
    this.ctx = ctx;
    this.voice = voice;
    this.isPlaying = true;
  }

  /** Fade the sound out from a clock time and stop it, without deciding where the song stands. */
  private silence(at: number): void {
    const voice = this.voice;
    this.voice = null;
    if (!voice) return;
    voice.cancelled = true;
    const level = voice.gain.gain;
    try {
      level.cancelScheduledValues(at);
      level.setValueAtTime(level.value, at);
      level.linearRampToValueAtTime(0, at + FADE_SEC);
      voice.source.stop(at + FADE_SEC + 0.01);
    } catch {
      // Already stopped.
    }
  }

  /** The recording has played to its very end. */
  private finish(): void {
    this.voice = null;
    this.isPlaying = false;
    this.pausedAt = this.buffer ? this.buffer.duration : this.pausedAt;
    this.onEnded?.();
  }
}
