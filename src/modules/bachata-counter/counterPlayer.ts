/**
 * The song player behind the counter: takes the presses, runs the sound and
 * says what the screen should show. No React and no page globals at import or
 * construction, so the server can make one; start() and stop() are the only
 * places that touch the browser's page.
 *
 * The count, the map and the time are read from the song's own time, which
 * comes from the audio clock. No timer counts beats here, so pause, jump and
 * loop always stay in sync.
 */
import type { CounterView } from './CounterScreen';
import { COPY, SONG_LIST } from './content';
import { FileSong, type Fetcher } from './engine/fileSong';
import { type SongChoice, saveSong, savedSong, songById } from './engine/song';
import {
  type TimedPart, beatAtTime, formatClock, nextPartTarget, partLoop, partStartSec, positionAt,
  previousPartTarget, timeline, totalBeats,
} from './engine/songMap';
import type { SoundOutput } from './engine/songSource';
import { AudioEngine } from './engine/sounds';
import { ScreenWake } from './screenWake';

/** A load quicker than this says nothing. */
const SLOW_LOAD_MS = 300;

const MESSAGE = {
  loading: 'Loading the song\u2026',
  loadFailed: 'The song didn\u2019t load. Check your internet, then press play to try again.',
  noStart: 'The sound wouldn\u2019t start. Check your phone isn\u2019t on silent, then press play.',
  unsupported: 'This browser can\u2019t make sound, so the song can\u2019t play.',
  hidden: 'The song paused while the page was hidden. Press play to carry on.',
  end: 'End of the song. Press play to start again.',
  lastPart: 'This is the last part.',
  loopOff: 'Loop off. The song plays on.',
};

interface Deck {
  choice: SongChoice;
  source: FileSong;
  parts: TimedPart[];
  /** The parts as the screen wants them; the same array for as long as the song is on. */
  shown: CounterView['parts'];
  beats: number;
}

export interface PlayerParts {
  audio?: SoundOutput & { close(): void };
  supported?: () => boolean;
  fetcher?: Fetcher;
  wake?: Pick<ScreenWake, 'hold' | 'release'>;
}

function sameView(a: CounterView, b: CounterView): boolean {
  return (Object.keys(a) as (keyof CounterView)[]).every((key) => Object.is(a[key], b[key]));
}

export class CounterPlayer {
  private readonly audio: SoundOutput & { close(): void };
  private readonly supported: () => boolean;
  private readonly fetcher: Fetcher | undefined;
  private readonly wake: Pick<ScreenWake, 'hold' | 'release'>;
  private readonly listeners = new Set<() => void>();

  private deck: Deck;
  private view: CounterView;
  private running = false;
  private frameId: number | null = null;
  private slowTimer: ReturnType<typeof setTimeout> | null = null;

  /** False until the song has been played or moved, so it first says "Press play". */
  private touched = false;
  private loopOn = false;
  /** Play has been pressed and the song is still getting ready. */
  private waiting = false;
  /** The recording has played to its very end. */
  private finished = false;
  private pausedByHiding = false;
  private tipShown = false;
  private message = '';
  private problem = false;

  constructor(parts: PlayerParts = {}) {
    this.audio = parts.audio ?? new AudioEngine();
    this.supported = parts.supported ?? (() => AudioEngine.supported);
    this.fetcher = parts.fetcher;
    this.wake = parts.wake ?? new ScreenWake();
    this.deck = this.load(songById(null));
    this.view = this.draw();
  }

  /* ---- for the screen ---- */

  readonly getView = (): CounterView => this.view;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** The page is on screen: bring back the last song picked. Downloads nothing. */
  readonly start = (): void => {
    if (this.running) return;
    this.running = true;
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pageshow', this.onPageShow);
    this.put(savedSong(() => window.localStorage));
  };

  /** The page is left: sound, download, frames, timers and wake lock all end here. */
  readonly stop = (): void => {
    if (!this.running) return;
    this.running = false;
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pageshow', this.onPageShow);
    this.put(this.deck.choice);
    this.tipShown = false;
    this.audio.close();
  };

  /* ---- presses ---- */

  readonly togglePlay = (): void => {
    // A second tap while the first is still getting ready changes nothing.
    if (!this.running || this.waiting) return;
    if (this.deck.source.playing) this.pause();
    else void this.play();
  };

  readonly previous = (): void => {
    const { source } = this.deck;
    const { map } = source;
    const target = previousPartTarget(map, source.currentTime());
    this.jump(positionAt(map, target)?.partIndex ?? 0);
  };

  readonly next = (): void => {
    const { source } = this.deck;
    const { map } = source;
    const target = nextPartTarget(map, source.currentTime());
    if (target === null) this.say(MESSAGE.lastPart);
    else this.jump(positionAt(map, target)?.partIndex ?? 0);
  };

  readonly jump = (index: number): void => {
    const { source, parts } = this.deck;
    const { map } = source;
    if (!this.running || !parts[index]) return;
    void this.audio.unlock();
    source.seek(partStartSec(map, index), this.loopOn ? partLoop(map, index) : undefined);
    this.touched = true;
    this.finished = false;
    this.say(this.loopOn ? this.loopingMessage(index) : '');
  };

  readonly toggleLoop = (): void => {
    const { source } = this.deck;
    const { map } = source;
    this.loopOn = !this.loopOn;
    const index = positionAt(map, source.currentTime())?.partIndex ?? 0;
    source.setLoop(this.loopOn ? partLoop(map, index) : null);
    this.say(this.loopOn ? this.loopingMessage(index) : MESSAGE.loopOff);
  };

  readonly pickSong = (id: string): void => {
    const choice = songById(id);
    if (!this.running || choice.id !== id || choice === this.deck.choice) return;
    saveSong(() => window.localStorage, choice.id);
    this.put(choice);
  };

  /* ---- playing ---- */

  private async play(): Promise<void> {
    if (!this.supported()) {
      this.say(MESSAGE.unsupported, true);
      return;
    }
    const { source } = this.deck;
    this.waiting = true;
    this.slowTimer = setTimeout(() => {
      if (source.loadState === 'loading') this.say(MESSAGE.loading);
    }, SLOW_LOAD_MS);
    const starting = source.play();
    // An old error goes at once, so the same one can be announced again.
    this.say('');
    this.follow();
    const ok = await starting;
    // Another song was picked, or the page was left, during the wait: that already reset everything.
    if (source !== this.deck.source || !this.running) return;
    this.clearSlowTimer();
    this.waiting = false;
    if (!ok) {
      // Play is there again, so pressing it is the retry.
      this.say(source.loadState === 'failed' ? MESSAGE.loadFailed : MESSAGE.noStart, true);
      return;
    }
    this.touched = true;
    this.finished = false;
    if (document.hidden) {
      // The page was put away during the wait: don't play unseen.
      this.pause();
      this.pausedByHiding = true;
      this.say('');
      return;
    }
    this.pausedByHiding = false;
    this.wake.hold();
    const firstPlay = !this.tipShown;
    this.tipShown = true;
    this.say(firstPlay ? COPY.soundTip : '');
  }

  private pause(): void {
    this.deck.source.pause();
    this.wake.release();
    this.show();
  }

  private readonly onEnded = (): void => {
    this.finished = true;
    this.wake.release();
    this.say(MESSAGE.end);
  };

  private readonly onVisibility = (): void => {
    if (document.hidden) {
      if (!this.deck.source.playing) return;
      this.pause();
      this.pausedByHiding = true;
    } else if (this.pausedByHiding) {
      this.pausedByHiding = false;
      this.say(MESSAGE.hidden);
    }
  };

  /** Back can bring the page out of the browser's memory: it starts from the top, like any other visit. */
  private readonly onPageShow = (event: PageTransitionEvent): void => {
    if (event.persisted) this.put(this.deck.choice);
  };

  /* ---- changing songs ---- */

  private load(choice: SongChoice): Deck {
    const parts = timeline(choice.map);
    const source = new FileSong(this.audio, choice.map, choice.file, this.fetcher);
    source.onEnded = this.onEnded;
    return {
      choice,
      source,
      parts,
      beats: totalBeats(choice.map),
      shown: parts.map((part) => ({
        name: part.name,
        kind: part.kind,
        counts: part.beats,
        number: parts.filter((other) => other.name === part.name).length > 1 ? part.occurrence : undefined,
      })),
    };
  }

  /** End whatever is on, and show a song from the top: silent, not downloading, no loop, no message. */
  private put(choice: SongChoice): void {
    this.clearSlowTimer();
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
    this.wake.release();
    this.deck.source.close();
    this.deck = this.load(choice);
    this.touched = false;
    this.loopOn = false;
    this.waiting = false;
    this.finished = false;
    this.pausedByHiding = false;
    this.say('');
  }

  private clearSlowTimer(): void {
    if (this.slowTimer !== null) clearTimeout(this.slowTimer);
    this.slowTimer = null;
  }

  /* ---- showing where we are ---- */

  private loopingMessage(index: number): string {
    const part = this.deck.shown[index];
    return `Looping ${part?.name ?? ''}${part?.number ? ` ${part.number}` : ''}.`;
  }

  private say(message: string, problem = false): void {
    this.message = message;
    this.problem = problem;
    this.show();
  }

  private show(): void {
    const next = this.draw();
    if (sameView(this.view, next)) return;
    this.view = next;
    for (const listener of this.listeners) listener();
  }

  /** Redraw on every frame while there is something moving, and not otherwise. */
  private follow(): void {
    if (this.frameId !== null) return;
    const frame = () => {
      this.frameId = null;
      this.show();
      if (this.waiting || this.deck.source.playing) this.frameId = requestAnimationFrame(frame);
    };
    this.frameId = requestAnimationFrame(frame);
  }

  private draw(): CounterView {
    const { choice, source, shown, beats } = this.deck;
    const { map, lengthSec } = choice;
    const song = SONG_LIST.find((s) => s.id === choice.id) ?? SONG_LIST[0];
    const time = source.currentTime();
    const position = positionAt(map, time);
    const partIndex = position?.partIndex ?? 0;
    const playing = source.playing;
    const counting = position && !position.beforeStart && !position.ended;
    const count = counting && !this.waiting && !this.finished && (this.touched || playing) ? position.count : null;

    let idleWord = 'Press play';
    if (this.waiting) idleWord = 'Loading';
    else if (this.finished) idleWord = 'End';
    // Sound with no count: before the first 1, or the music still running on after the last part.
    else if (playing) idleWord = position?.ended ? (shown[partIndex]?.name ?? '') : 'Get ready';

    return {
      songId: choice.id,
      title: song.name,
      by: song.by,
      bpm: song.bpm,
      elapsed: formatClock(this.finished ? lengthSec : Math.min(time, lengthSec)),
      length: formatClock(lengthSec),
      parts: shown,
      partIndex,
      phraseIndex: position?.phraseIndex ?? 0,
      phrases: position?.phrases ?? 0,
      count,
      idleWord,
      state: playing ? 'playing' : this.waiting ? 'loading' : 'ready',
      loop: this.loopOn,
      message: this.message,
      problem: this.problem,
      songs: SONG_LIST,
      // In counts, to a tenth of a percent: fine enough to look smooth, coarse enough not to redraw every frame.
      head: position?.ended ? 100 : Math.max(0, Math.round((beatAtTime(map, time) / beats) * 1000) / 10),
    };
  }
}
