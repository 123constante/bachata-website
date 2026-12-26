/**
 * What the song screen needs from whatever makes the sound. The recorded
 * file played through Web Audio (fileSong.ts) is the one in use; another
 * source with its own map could take its place and the screen would not
 * change.
 */

import type { Loop, SongMap } from './songMap';

/** Where getting the sound ready has got to. "failed" can be tried again. */
export type LoadState = 'idle' | 'loading' | 'ready' | 'failed';

/** The page's audio output, as much of it as a sound source needs. */
export interface SoundOutput {
  /** The audio context, made if need be. It may still be asleep. */
  context(): AudioContext | null;
  /** Switch sound on, from a press. The running context, or null. */
  unlock(): Promise<AudioContext | null>;
  /** The audio context, only if sound is really running. */
  running(): AudioContext | null;
  /** How long a sound takes to reach the ear after its scheduled time. */
  latency(): number;
}

export interface SongSource {
  readonly map: SongMap;
  readonly playing: boolean;
  readonly loadState: LoadState;
  /** The song time the listener hears right now, read from the audio clock. */
  currentTime(): number;
  /**
   * The length of the sound itself, once known. It may run on a little
   * past the map's last part, or stop short of it.
   */
  duration(): number | null;
  /** Get ready to play (fetch and decode the file). Safe to call early, and again after a failure. */
  prepare(): Promise<boolean>;
  /**
   * Must be called from a press, so the browser allows sound. False if the
   * sound would not start; loadState says whether loading was the reason.
   */
  play(): Promise<boolean>;
  pause(): void;
  /**
   * Move to a song time, playing or not. Pass a loop (or null) to change
   * the loop in the same step, so a jump while looping lands cleanly.
   */
  seek(timeSec: number, loop?: Loop | null): void;
  /** Repeat a stretch of the song, or null to play straight on. */
  setLoop(loop: Loop | null): void;
  /** Stop for good (another song was picked, or the page was left): sound off, download dropped, and a play still waiting never starts. */
  close(): void;
  /** Called once the sound has played to its end. */
  onEnded: (() => void) | null;
}
