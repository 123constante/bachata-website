/**
 * The songs, as plain data only: the recording's file, and its map (title,
 * speed, the time of its first 1 and its parts), written by hand.
 *
 * The numbers belong to each recording. Some of Dardos's parts are not
 * whole 8-counts on purpose: the song has an extra half 8-count, so the
 * first Mambo ends on a short one.
 */

import { ESA_BEATS } from './esamujer.beats';
import type { SongMap } from './songMap';

/** Where the recordings live: the site's own media bucket, never this repo. */
const SONG_HOST = 'https://media.bachatacalendar.co.uk/counter';

/** The recording. The owner has permission to use it. */
export const SONG_FILE = `${SONG_HOST}/dardos-v1.mp3`;

export const SONG: SongMap = {
  title: 'Dardos - Romeo Santos & Prince Royce',
  bpm: 127,
  firstOneSec: 0.36,
  parts: [
    { name: 'Intro', kind: 'intro', counts: 32 },
    { name: 'Verse', kind: 'verse', counts: 64 },
    { name: 'Pre-chorus', kind: 'pre-chorus', counts: 32 },
    { name: 'Chorus', kind: 'chorus', counts: 64 },
    { name: 'Mambo', kind: 'mambo', counts: 36 },
    { name: 'Pre-chorus', kind: 'pre-chorus', counts: 32 },
    { name: 'Chorus', kind: 'chorus', counts: 64 },
    { name: 'Mambo', kind: 'mambo', counts: 32 },
    { name: 'Interlude', kind: 'bridge', counts: 16 },
    { name: 'Bridge', kind: 'bridge', counts: 24 },
    { name: 'Chorus', kind: 'chorus', counts: 64 },
    { name: 'Outro', kind: 'outro', counts: 48 },
  ],
};

/** The second recording. Its band speeds up, so its map follows every beat. */
export const ESA_MUJER: SongMap = {
  title: 'Esa Mujer - Luis Vargas',
  bpm: 166,
  firstOneSec: ESA_BEATS[0] ?? 0,
  beatTimes: ESA_BEATS,
  parts: [
    { name: 'Intro', kind: 'intro', counts: 64 },
    { name: 'Interlude', kind: 'bridge', counts: 32 },
    { name: 'Verse', kind: 'verse', counts: 200 },
    { name: 'Interlude', kind: 'bridge', counts: 72 },
    { name: 'Mambo', kind: 'mambo', counts: 104 },
    { name: 'Mambo', kind: 'mambo', counts: 72 },
    { name: 'Verse', kind: 'verse', counts: 80 },
    { name: 'Interlude', kind: 'bridge', counts: 80 },
    { name: 'Verse', kind: 'verse', counts: 40 },
    { name: 'Outro', kind: 'outro', counts: 16 },
  ],
};

export interface SongChoice {
  /** Kept on the device to remember the choice. */
  id: string;
  /** The recording's full address. */
  file: string;
  /**
   * The recording's length, written by hand so the length on screen is there
   * before the download and never changes when the file arrives.
   */
  lengthSec: number;
  map: SongMap;
}

/** The songs to pick from. The first is the one used unless another was chosen. */
export const SONGS: readonly SongChoice[] = [
  { id: 'dardos', file: SONG_FILE, lengthSec: 253, map: SONG },
  { id: 'esa-mujer', file: `${SONG_HOST}/esamujer-v1.mp3`, lengthSec: 280, map: ESA_MUJER },
];

const CHOICE_KEY = 'bachata-counter.song';

/** The song with this id, or the first song for anything else. */
export function songById(id: unknown): SongChoice {
  return SONGS.find((song) => song.id === id) ?? (SONGS[0] as SongChoice);
}

/** The song chosen last time. Blocked or broken storage gives the first song. */
export function savedSong(storage: () => Storage | null): SongChoice {
  try {
    return songById(storage()?.getItem(CHOICE_KEY));
  } catch {
    return songById(null);
  }
}

/** Remember the choice, if the device allows it. */
export function saveSong(storage: () => Storage | null, id: string): void {
  try {
    storage()?.setItem(CHOICE_KEY, id);
  } catch {
    // Not remembered; the page works on.
  }
}
