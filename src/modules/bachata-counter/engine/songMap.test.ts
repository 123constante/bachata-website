import { describe, expect, it } from 'vitest';
import { ESA_BEATS } from './esamujer.beats';
import { ESA_MUJER, SONG, SONG_FILE, SONGS, saveSong, savedSong, songById } from './song';
import {
  type SongMap,
  beatAtTime,
  countsInPhrase,
  formatClock,
  loopWithin,
  nextPartTarget,
  partIndexAtBeat,
  partLoop,
  partStartSec,
  positionAt,
  previousPartTarget,
  songEndSec,
  splitTitle,
  startPoint,
  timeAtBeat,
  timeline,
  totalBeats,
  transportTime,
} from './songMap';

/** 120 BPM: a count lasts 0.5 s, an 8-count 4 s. */
const SMALL: SongMap = {
  title: 'Test',
  bpm: 120,
  firstOneSec: 0,
  parts: [
    { name: 'Intro', kind: 'intro', counts: 16 }, // 0 to 8 s
    { name: 'Verse', kind: 'verse', counts: 32 }, // 8 to 24 s
    { name: 'Chorus', kind: 'chorus', counts: 16 }, // 24 to 32 s
    { name: 'Verse', kind: 'verse', counts: 8 }, // 32 to 36 s
  ],
};

describe('the song', () => {
  it('is the map as given, number for number', () => {
    expect(SONG.title).toBe('Dardos - Romeo Santos & Prince Royce');
    expect(SONG.bpm).toBe(127);
    expect(SONG.firstOneSec).toBe(0.36);
    expect(SONG.parts.map((part) => `${part.name}/${part.kind}/${part.counts}`)).toEqual([
      'Intro/intro/32',
      'Verse/verse/64',
      'Pre-chorus/pre-chorus/32',
      'Chorus/chorus/64',
      'Mambo/mambo/36',
      'Pre-chorus/pre-chorus/32',
      'Chorus/chorus/64',
      'Mambo/mambo/32',
      'Interlude/bridge/16',
      'Bridge/bridge/24',
      'Chorus/chorus/64',
      'Outro/outro/48',
    ]);
    expect(SONG_FILE).toBe('https://media.bachatacalendar.co.uk/counter/dardos-v1.mp3');
  });

  it('is plain data', () => {
    expect(JSON.parse(JSON.stringify(SONG))).toEqual(SONG);
  });

  it('lasts 508 counts: four minutes from the first 1', () => {
    expect(totalBeats(SONG)).toBe(508);
    expect(songEndSec(SONG)).toBeCloseTo(240.36, 9);
  });

  it('starts every part on 1, also the part after the Break', () => {
    for (const part of timeline(SONG)) {
      expect(positionAt(SONG, part.startSec)).toMatchObject({ partIndex: part.index, phraseIndex: 0, count: 1 });
      expect(positionAt(SONG, part.startSec + 0.01)).toMatchObject({ partIndex: part.index, count: 1 });
    }
  });

  it('gives each part its 8-counts, with a short last one in the Break', () => {
    const parts = timeline(SONG);
    expect(parts.map((part) => part.phrases)).toEqual([4, 8, 4, 8, 5, 4, 8, 4, 2, 3, 8, 6]);
    for (const part of parts) {
      const last = countsInPhrase(part.beats, part.phrases - 1);
      expect(last).toBe(part.index === 4 ? 4 : 8);
    }
  });

  it('counts the first Mambo 1 to 8 four times, then 1 2 3 4, then 1 of the next part', () => {
    const beat = 60 / SONG.bpm;
    const breakPart = timeline(SONG)[4];
    expect(breakPart?.name).toBe('Mambo');
    const start = breakPart?.startSec ?? 0;
    const seen: number[] = [];
    for (let i = 0; i < 37; i += 1) {
      const position = positionAt(SONG, start + (i + 0.5) * beat);
      seen.push(position?.count ?? 0);
      if (i < 36) {
        expect(position).toMatchObject({ partIndex: 4, phrases: 5, phraseIndex: Math.floor(i / 8) });
        expect(position?.phraseCounts).toBe(i < 32 ? 8 : 4);
      }
    }
    const eight = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(seen).toEqual([...eight, ...eight, ...eight, ...eight, 1, 2, 3, 4, 1]);
    // The last count of the first Mambo is a 4, so it is still a tap.
    expect(positionAt(SONG, start + 35.5 * beat)).toMatchObject({ count: 4, isTap: true });
    expect(positionAt(SONG, start + 36.5 * beat)).toMatchObject({ partIndex: 5, phraseIndex: 0, count: 1 });
  });

  it('numbers repeated parts by name, so only same-named parts share a run', () => {
    expect(timeline(SONG).map((part) => `${part.name} ${part.occurrence}`)).toEqual([
      'Intro 1',
      'Verse 1',
      'Pre-chorus 1',
      'Chorus 1',
      'Mambo 1',
      'Pre-chorus 2',
      'Chorus 2',
      'Mambo 2',
      'Interlude 1',
      'Bridge 1',
      'Chorus 3',
      'Outro 1',
    ]);
  });

  it('has no count yet before the first 1, back to a second before the file', () => {
    for (let time = -1; time < SONG.firstOneSec - 1e-3; time += 0.02) {
      expect(positionAt(SONG, time)).toMatchObject({ beforeStart: true, ended: false, partIndex: 0, phraseIndex: 0 });
    }
    expect(positionAt(SONG, 0.36)).toMatchObject({ beforeStart: false, partIndex: 0, count: 1 });
    expect(previousPartTarget(SONG, 0)).toBe(0.36);
    expect(nextPartTarget(SONG, 0)).toBe(0.36);
  });

  it('stays in the last part through any sound after it', () => {
    const end = songEndSec(SONG);
    expect(positionAt(SONG, end - 0.01)).toMatchObject({ ended: false, partIndex: 11, phraseIndex: 5, count: 8 });
    for (const after of [0, 0.5, 2.9, 60, 3600]) {
      expect(positionAt(SONG, end + after)).toMatchObject({ ended: true, partIndex: 11, phraseIndex: 5, phrases: 6 });
    }
    expect(nextPartTarget(SONG, end + 1)).toBeNull();
    expect(previousPartTarget(SONG, end + 1)).toBe(partStartSec(SONG, 11));
  });

  it('loops the first Mambo over exactly its 36 counts', () => {
    const loop = partLoop(SONG, 4);
    const beat = 60 / SONG.bpm;
    expect((loop?.endSec ?? 0) - (loop?.startSec ?? 0)).toBeCloseTo(36 * beat, 9);
    const anchor = { songSec: loop?.startSec ?? 0, clockSec: 0 };
    // Half a count before the loop's end is the short 8-count's 4; half a count after is 1 again.
    expect(positionAt(SONG, transportTime(anchor, 35.5 * beat, loop))).toMatchObject({ partIndex: 4, phraseIndex: 4, count: 4 });
    expect(positionAt(SONG, transportTime(anchor, 36.5 * beat, loop))).toMatchObject({ partIndex: 4, phraseIndex: 0, count: 1 });
  });
});

describe('timeline', () => {
  it('lays the parts end to end', () => {
    const parts = timeline(SMALL);
    expect(parts.map((part) => [part.startSec, part.endSec])).toEqual([
      [0, 8],
      [8, 24],
      [24, 32],
      [32, 36],
    ]);
    expect(parts.map((part) => part.phrases)).toEqual([2, 4, 2, 1]);
    expect(totalBeats(SMALL)).toBe(72);
    expect(songEndSec(SMALL)).toBe(36);
  });

  it('numbers repeated parts', () => {
    expect(timeline(SMALL).map((part) => part.occurrence)).toEqual([1, 1, 1, 2]);
  });

  it('counts a shorter last 8-count as an 8-count', () => {
    const odd: SongMap = { ...SMALL, parts: [{ name: 'Break', kind: 'mambo', counts: 36 }] };
    expect(timeline(odd)[0]).toMatchObject({ beats: 36, phrases: 5, startSec: 0, endSec: 18 });
  });

  it('starts the map at the first 1', () => {
    const late = { ...SMALL, firstOneSec: 1.5 };
    expect(timeline(late)[1]?.startSec).toBe(9.5);
    expect(songEndSec(late)).toBe(37.5);
  });

  it('finds the part for any beat', () => {
    const parts = timeline(SMALL);
    expect(partIndexAtBeat(parts, -5)).toBe(0);
    expect(partIndexAtBeat(parts, 0)).toBe(0);
    expect(partIndexAtBeat(parts, 15)).toBe(0);
    expect(partIndexAtBeat(parts, 16)).toBe(1);
    expect(partIndexAtBeat(parts, 63)).toBe(2);
    expect(partIndexAtBeat(parts, 64)).toBe(3);
    expect(partIndexAtBeat(parts, 999)).toBe(3);
    expect(partIndexAtBeat([], 3)).toBe(-1);
  });
});

describe('positionAt: time to part, 8-count and count', () => {
  it('starts on 1 of the first 8-count of the first part', () => {
    expect(positionAt(SMALL, 0)).toMatchObject({ partIndex: 0, phraseIndex: 0, phrases: 2, count: 1, isTap: false });
  });

  it('counts through an 8-count, with 4 and 8 as the tap', () => {
    const counts = Array.from({ length: 8 }, (_, i) => positionAt(SMALL, i * 0.5 + 0.1));
    expect(counts.map((p) => p?.count)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(counts.map((p) => p?.isTap)).toEqual([false, false, false, true, false, false, false, true]);
  });

  it('moves to the next 8-count of the part', () => {
    expect(positionAt(SMALL, 4.1)).toMatchObject({ partIndex: 0, phraseIndex: 1, count: 1 });
    expect(positionAt(SMALL, 20.1)).toMatchObject({ partIndex: 1, phraseIndex: 3, phrases: 4, count: 1 });
  });

  it('changes part exactly on the boundary', () => {
    expect(positionAt(SMALL, 7.99)).toMatchObject({ partIndex: 0, phraseIndex: 1, count: 8 });
    expect(positionAt(SMALL, 8)).toMatchObject({ partIndex: 1, phraseIndex: 0, count: 1 });
    // Floating point that lands on a beat must not slip back a count.
    const beat = 60 / SONG.bpm;
    for (const part of timeline(SONG)) {
      expect(positionAt(SONG, SONG.firstOneSec + part.startBeat * beat)).toMatchObject({ partIndex: part.index, count: 1 });
    }
  });

  it('starts every part on 1, even after a part that is not whole 8-counts', () => {
    const odd: SongMap = { ...SMALL, parts: [{ name: 'Intro', kind: 'intro', counts: 12 }, ...SMALL.parts.slice(1)] };
    expect(positionAt(odd, 5.9)).toMatchObject({ partIndex: 0, phraseIndex: 1, phrases: 2, phraseCounts: 4, count: 4 });
    expect(positionAt(odd, 6)).toMatchObject({ partIndex: 1, phraseIndex: 0, phraseCounts: 8, count: 1 });
  });

  it('says how many counts each 8-count holds', () => {
    expect(positionAt(SMALL, 0)?.phraseCounts).toBe(8);
    expect([0, 1, 2, 3, 4].map((i) => countsInPhrase(36, i))).toEqual([8, 8, 8, 8, 4]);
    expect([0, 1, 2].map((i) => countsInPhrase(16, i))).toEqual([8, 8, 0]);
    expect(countsInPhrase(3, 0)).toBe(3);
    expect(countsInPhrase(16, -1)).toBe(0);
    expect(countsInPhrase(16, 0.5)).toBe(0);
  });

  it('gives the time inside the part', () => {
    expect(positionAt(SMALL, 10.25)?.timeInPart).toBeCloseTo(2.25, 9);
  });

  it('counts backwards before the first 1', () => {
    const late = { ...SMALL, firstOneSec: 2 };
    expect(positionAt(late, 1.75)).toMatchObject({ beforeStart: true, partIndex: 0, phraseIndex: 0, count: 8 });
    expect(positionAt(late, 0.1)).toMatchObject({ beforeStart: true, count: 5 });
    expect(positionAt(late, 2)).toMatchObject({ beforeStart: false, count: 1 });
  });

  it('stays on the last count at the end of the song', () => {
    expect(positionAt(SMALL, 36)).toMatchObject({ ended: true, partIndex: 3, count: 8 });
    expect(positionAt(SMALL, 500)).toMatchObject({ ended: true, partIndex: 3 });
    expect(positionAt(SMALL, 35.9)).toMatchObject({ ended: false, count: 8 });
  });

  it('pause: the same time always gives the same place', () => {
    const first = positionAt(SONG, 61.37);
    for (let i = 0; i < 50; i += 1) expect(positionAt(SONG, 61.37)).toEqual(first);
  });

  it('refuses nonsense', () => {
    expect(positionAt(SMALL, Number.NaN)).toBeNull();
    expect(positionAt({ ...SMALL, parts: [] }, 1)).toBeNull();
  });
});

describe('jumping', () => {
  it('jumps to the start of a part', () => {
    expect(partStartSec(SMALL, 2)).toBe(24);
    expect(partStartSec(SMALL, -3)).toBe(0);
    expect(partStartSec(SMALL, 40)).toBe(32);
    // And the count there is 1 of that part.
    expect(positionAt(SMALL, partStartSec(SMALL, 2))).toMatchObject({ partIndex: 2, count: 1, phraseIndex: 0 });
  });

  it('next part goes to the start of the following part', () => {
    expect(nextPartTarget(SMALL, 0)).toBe(8);
    expect(nextPartTarget(SMALL, 23.9)).toBe(24);
    expect(nextPartTarget(SMALL, 24)).toBe(32);
  });

  it('next part does nothing from the last part', () => {
    expect(nextPartTarget(SMALL, 33)).toBeNull();
    expect(nextPartTarget(SMALL, 36)).toBeNull();
  });

  it('previous part restarts the part when well into it', () => {
    expect(previousPartTarget(SMALL, 15)).toBe(8);
  });

  it('previous part goes back a part near the start of one', () => {
    expect(previousPartTarget(SMALL, 8)).toBe(0);
    expect(previousPartTarget(SMALL, 9.5)).toBe(0);
    expect(previousPartTarget(SMALL, 24.4)).toBe(8);
  });

  it('previous part stays at the start in the first part', () => {
    expect(previousPartTarget(SMALL, 0)).toBe(0);
    expect(previousPartTarget(SMALL, 1)).toBe(0);
  });

  it('previous part from the end goes to the start of the last part', () => {
    expect(previousPartTarget(SMALL, 36)).toBe(32);
  });
});

describe('transportTime: song time from the audio clock', () => {
  it('runs with the clock from the anchor', () => {
    const anchor = { songSec: 10, clockSec: 100 };
    expect(transportTime(anchor, 100, null)).toBe(10);
    expect(transportTime(anchor, 103.25, null)).toBeCloseTo(13.25, 9);
  });

  it('runs back a little before the anchor too, so a new anchor never makes the count stick', () => {
    expect(transportTime({ songSec: 10, clockSec: 100 }, 99.9, null)).toBeCloseTo(9.9, 9);
  });

  it('pause: a new anchor holds the time, then carries on from it', () => {
    const playing = { songSec: 0, clockSec: 50 };
    const pausedAt = transportTime(playing, 57.3, null);
    // Later, play again from the paused time at a new clock reading.
    const resumed = { songSec: pausedAt, clockSec: 300 };
    expect(transportTime(resumed, 300, null)).toBeCloseTo(7.3, 9);
    expect(transportTime(resumed, 301, null)).toBeCloseTo(8.3, 9);
  });

  it('jump: a new anchor moves straight to the new place', () => {
    const jumped = { songSec: partStartSec(SMALL, 2), clockSec: 20 };
    expect(positionAt(SMALL, transportTime(jumped, 20.01, null))).toMatchObject({ partIndex: 2, count: 1 });
  });

  it('loop: goes back to the start of the part at its end, every time', () => {
    const loop = partLoop(SMALL, 2); // 24 to 32 s
    expect(loop).toEqual({ startSec: 24, endSec: 32 });
    const anchor = { songSec: 30, clockSec: 0 };
    expect(transportTime(anchor, 1.9, loop)).toBeCloseTo(31.9, 9);
    expect(transportTime(anchor, 2, loop)).toBeCloseTo(24, 9);
    expect(transportTime(anchor, 2.5, loop)).toBeCloseTo(24.5, 9);
    // Many times round: 2 s to the end, then 100 whole loops of 8 s, then 1 s.
    expect(transportTime(anchor, 2 + 800 + 1, loop)).toBeCloseTo(25, 6);
  });

  it('loop: the map stays inside the part and starts again on 1', () => {
    const loop = partLoop(SMALL, 1); // 8 to 24 s
    const anchor = { songSec: 8, clockSec: 0 };
    for (let clock = 0; clock < 100; clock += 0.37) {
      const position = positionAt(SMALL, transportTime(anchor, clock, loop));
      expect(position?.partIndex).toBe(1);
    }
    expect(positionAt(SMALL, transportTime(anchor, 16.01, loop))).toMatchObject({ partIndex: 1, phraseIndex: 0, count: 1 });
  });

  it('loop switched on before the part still loops once it gets there', () => {
    const loop = { startSec: 24, endSec: 32 };
    const anchor = { songSec: 20, clockSec: 0 };
    expect(transportTime(anchor, 10, loop)).toBeCloseTo(30, 9);
    expect(transportTime(anchor, 13, loop)).toBeCloseTo(25, 9);
  });

  it('loop behind the song does nothing', () => {
    expect(transportTime({ songSec: 33, clockSec: 0 }, 2, { startSec: 24, endSec: 32 })).toBeCloseTo(35, 9);
  });

  it('a loop with no length is ignored', () => {
    expect(transportTime({ songSec: 5, clockSec: 0 }, 2, { startSec: 6, endSec: 6 })).toBe(7);
    expect(partLoop(SMALL, 99)).toBeNull();
  });
});

describe('fitting play and loops to the length of the recording', () => {
  it('keeps a loop that fits as it is', () => {
    expect(loopWithin({ startSec: 24, endSec: 32 }, 40)).toEqual({ startSec: 24, endSec: 32 });
    expect(loopWithin(null, 40)).toBeNull();
  });

  it('cuts a loop the recording stops inside, and drops one it never reaches', () => {
    expect(loopWithin({ startSec: 24, endSec: 32 }, 30)).toEqual({ startSec: 24, endSec: 30 });
    expect(loopWithin({ startSec: 24, endSec: 32 }, 24.01)).toBeNull();
    expect(loopWithin({ startSec: 24, endSec: 32 }, 10)).toBeNull();
    expect(loopWithin({ startSec: 5, endSec: 5 }, 40)).toBeNull();
    expect(loopWithin({ startSec: 24, endSec: 32 }, Number.NaN)).toBeNull();
  });

  it('starts where asked, kept inside the recording', () => {
    expect(startPoint(12.5, null, 40)).toBe(12.5);
    expect(startPoint(-1, null, 40)).toBe(0);
    expect(startPoint(99, null, 40)).toBe(40);
    expect(startPoint(Number.NaN, null, 40)).toBe(0);
  });

  it('starts before or inside a loop where asked, and past its end at its start', () => {
    const loop = { startSec: 24, endSec: 32 };
    expect(startPoint(3, loop, 40)).toBe(3);
    expect(startPoint(24, loop, 40)).toBe(24);
    expect(startPoint(31.9, loop, 40)).toBe(31.9);
    expect(startPoint(32, loop, 40)).toBe(24);
    expect(startPoint(39, loop, 40)).toBe(24);
  });
});

describe('splitTitle', () => {
  it('splits "Song - Artist"', () => {
    expect(splitTitle(SONG.title)).toEqual({ name: 'Dardos', by: 'Romeo Santos & Prince Royce' });
    expect(splitTitle('One – Two - Three')).toEqual({ name: 'One', by: 'Two - Three' });
  });

  it('leaves other titles whole', () => {
    expect(splitTitle('Only a name')).toEqual({ name: 'Only a name', by: '' });
    expect(splitTitle('Well-known')).toEqual({ name: 'Well-known', by: '' });
    expect(splitTitle('')).toEqual({ name: '', by: '' });
  });
});

/** Uneven beats: gaps of 1, 0.5, 2 and 0.25 s. The first 1 is the second beat. */
const UNEVEN: SongMap = {
  title: 'Uneven',
  bpm: 999, // must be ignored
  firstOneSec: 11,
  beatTimes: [10, 11, 11.5, 13.5, 13.75],
  parts: [
    { name: 'Intro', kind: 'intro', counts: 2 }, // beats 0 to 2: 11 to 13.5 s
    { name: 'Verse', kind: 'verse', counts: 4 }, // beats 2 to 6: 13.5 s to past the last beat
  ],
};

describe('beat times: a band that changes speed', () => {
  it('turns time into beats between the beats, and back', () => {
    expect(beatAtTime(UNEVEN, 11)).toBe(0);
    expect(beatAtTime(UNEVEN, 11.25)).toBeCloseTo(0.5, 9);
    expect(beatAtTime(UNEVEN, 12.5)).toBeCloseTo(1.5, 9);
    expect(beatAtTime(UNEVEN, 13.625)).toBeCloseTo(2.5, 9);
    expect(timeAtBeat(UNEVEN, 0)).toBe(11);
    expect(timeAtBeat(UNEVEN, 0.5)).toBeCloseTo(11.25, 9);
    expect(timeAtBeat(UNEVEN, 1.5)).toBeCloseTo(12.5, 9);
    expect(timeAtBeat(UNEVEN, 2.5)).toBeCloseTo(13.625, 9);
  });

  it('carries the first and last gaps on outside the beats', () => {
    expect(beatAtTime(UNEVEN, 9)).toBeCloseTo(-2, 9); // before: 1 s a beat
    expect(timeAtBeat(UNEVEN, -3)).toBeCloseTo(8, 9);
    expect(beatAtTime(UNEVEN, 14.25)).toBeCloseTo(5, 9); // after: 0.25 s a beat
    expect(timeAtBeat(UNEVEN, 6)).toBeCloseTo(14.5, 9);
  });

  it('goes there and back to the same place anywhere', () => {
    for (let time = 7; time < 16; time += 0.0737) {
      expect(timeAtBeat(UNEVEN, beatAtTime(UNEVEN, time))).toBeCloseTo(time, 9);
    }
    for (let beat = -4; beat < 9; beat += 0.113) {
      expect(beatAtTime(UNEVEN, timeAtBeat(UNEVEN, beat))).toBeCloseTo(beat, 9);
    }
  });

  it('a first 1 between two beats counts from there', () => {
    const between = { ...UNEVEN, firstOneSec: 12.5 }; // halfway through the 2 s gap
    expect(beatAtTime(between, 12.5)).toBe(0);
    expect(beatAtTime(between, 13.5)).toBeCloseTo(0.5, 9);
    expect(timeAtBeat(between, 0.5)).toBeCloseTo(13.5, 9);
  });

  it('places parts, the count, the tap and the end by the beats', () => {
    expect(timeline(UNEVEN).map((part) => [part.startSec, part.endSec])).toEqual([
      [11, 13.5],
      [13.5, 14.5],
    ]);
    expect(songEndSec(UNEVEN)).toBeCloseTo(14.5, 9);
    expect(positionAt(UNEVEN, 11.4)).toMatchObject({ partIndex: 0, count: 1 });
    expect(positionAt(UNEVEN, 11.5)).toMatchObject({ partIndex: 0, count: 2 });
    expect(positionAt(UNEVEN, 13.4)).toMatchObject({ partIndex: 0, count: 2 });
    expect(positionAt(UNEVEN, 13.5)).toMatchObject({ partIndex: 1, count: 1 });
    expect(positionAt(UNEVEN, 14.3)).toMatchObject({ partIndex: 1, count: 4, isTap: true });
    expect(positionAt(UNEVEN, 10.5)).toMatchObject({ beforeStart: true, count: 8, isTap: true });
    expect(positionAt(UNEVEN, 20)).toMatchObject({ ended: true, partIndex: 1, count: 4 });
  });

  it('jumps and loops by the beats', () => {
    expect(partStartSec(UNEVEN, 1)).toBe(13.5);
    expect(nextPartTarget(UNEVEN, 11.2)).toBe(13.5);
    expect(partLoop(UNEVEN, 0)).toEqual({ startSec: 11, endSec: 13.5 });
  });

  it('too few beat times fall back to the BPM', () => {
    const one = { ...SMALL, beatTimes: [5] };
    expect(beatAtTime(one, 1)).toBe(beatAtTime(SMALL, 1));
    expect(timeline(one)).toEqual(timeline(SMALL));
  });

  it('without beat times, the BPM gives the same as before', () => {
    expect(beatAtTime(SMALL, 3.25)).toBeCloseTo(6.5, 12);
    expect(timeAtBeat(SMALL, 6.5)).toBeCloseTo(3.25, 12);
    expect(beatAtTime({ ...SMALL, bpm: 0 }, 1)).toBeNaN();
    expect(positionAt({ ...SMALL, bpm: 0 }, 1)).toBeNull();
  });
});

describe('Esa Mujer', () => {
  it('is the map as given', () => {
    expect(ESA_MUJER.title).toBe('Esa Mujer - Luis Vargas');
    expect(ESA_MUJER.firstOneSec).toBe(ESA_BEATS[0]);
    expect(ESA_MUJER.bpm).toBe(166);
    expect(ESA_MUJER.parts.map((part) => `${part.name}/${part.kind}/${part.counts}`)).toEqual([
      'Intro/intro/64',
      'Interlude/bridge/32',
      'Verse/verse/200',
      'Interlude/bridge/72',
      'Mambo/mambo/104',
      'Mambo/mambo/72',
      'Verse/verse/80',
      'Interlude/bridge/80',
      'Verse/verse/40',
      'Outro/outro/16',
    ]);
  });

  it('has one count for every gap between its beats', () => {
    expect(ESA_BEATS).toHaveLength(761);
    expect(totalBeats(ESA_MUJER)).toBe(ESA_BEATS.length - 1);
    expect(songEndSec(ESA_MUJER)).toBeCloseTo(ESA_BEATS[ESA_BEATS.length - 1] ?? 0, 9);
  });

  it('beat times always go forwards', () => {
    for (let i = 1; i < ESA_BEATS.length; i += 1) expect(ESA_BEATS[i]).toBeGreaterThan(ESA_BEATS[i - 1] ?? 0);
  });

  it('puts every count on its own beat time', () => {
    for (let beat = 0; beat < ESA_BEATS.length - 1; beat += 1) {
      const mid = ((ESA_BEATS[beat] ?? 0) + (ESA_BEATS[beat + 1] ?? 0)) / 2;
      const position = positionAt(ESA_MUJER, mid);
      expect(position?.beatIndex).toBe(beat);
      expect(position?.count).toBe((beat - (timeline(ESA_MUJER)[position?.partIndex ?? 0]?.startBeat ?? 0)) % 8 + 1);
    }
  });

  it('starts every part on 1, on a beat time', () => {
    for (const part of timeline(ESA_MUJER)) {
      expect(part.startSec).toBeCloseTo(ESA_BEATS[part.startBeat] ?? 0, 9);
      expect(positionAt(ESA_MUJER, part.startSec)).toMatchObject({ partIndex: part.index, phraseIndex: 0, count: 1 });
    }
  });
});

describe('picking a song', () => {
  class FakeStorage {
    items = new Map<string, string>();
    getItem(key: string): string | null {
      return this.items.get(key) ?? null;
    }
    setItem(key: string, value: string): void {
      this.items.set(key, value);
    }
  }
  const use = (store: FakeStorage) => () => store as unknown as Storage;

  it('has Dardos first, then Esa Mujer', () => {
    expect(SONGS.map((song) => [song.id, song.file, song.map.title])).toEqual([
      ['dardos', 'https://media.bachatacalendar.co.uk/counter/dardos-v1.mp3', SONG.title],
      ['esa-mujer', 'https://media.bachatacalendar.co.uk/counter/esamujer-v1.mp3', ESA_MUJER.title],
    ]);
  });

  it('finds a song by id, and gives Dardos for anything else', () => {
    expect(songById('esa-mujer').map).toBe(ESA_MUJER);
    for (const wrong of ['', 'Esa-Mujer', 'nope', null, undefined, 3]) expect(songById(wrong).map).toBe(SONG);
  });

  it('remembers the choice for next time', () => {
    const store = new FakeStorage();
    expect(savedSong(use(store)).id).toBe('dardos');
    saveSong(use(store), 'esa-mujer');
    expect(savedSong(use(store)).map).toBe(ESA_MUJER);
    saveSong(use(store), 'dardos');
    expect(savedSong(use(store)).map).toBe(SONG);
  });

  it('a wrong saved value gives Dardos', () => {
    const store = new FakeStorage();
    store.setItem('bachata-counter.song', 'something old');
    expect(savedSong(use(store)).map).toBe(SONG);
  });

  it('blocked storage gives Dardos and never throws', () => {
    const blocked = (): Storage => {
      throw new Error('SecurityError');
    };
    const broken = () => ({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('full'); } }) as unknown as Storage;
    expect(savedSong(blocked).map).toBe(SONG);
    expect(savedSong(broken).map).toBe(SONG);
    expect(savedSong(() => null).map).toBe(SONG);
    expect(() => saveSong(blocked, 'esa-mujer')).not.toThrow();
    expect(() => saveSong(broken, 'esa-mujer')).not.toThrow();
  });
});

describe('formatClock', () => {
  it('shows minutes and seconds', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65.9)).toBe('1:05');
    expect(formatClock(243.2)).toBe('4:03');
    expect(formatClock(-3)).toBe('0:00');
  });
});
