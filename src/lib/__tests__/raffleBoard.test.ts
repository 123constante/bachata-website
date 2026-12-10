import { describe, it, expect, afterEach, vi } from 'vitest';
import { parseRaffleBoard, boardForEvent, thisWeeksWinners, RAFFLE_BOARD_NIGHT_KEYS, nightIsOpen, openUpcomingNights, winnerNamesLabel, winnersListedCount } from '../raffleBoard';
import { BOARD_SHAPES, MULTI_SHAPES } from './raffleBoardFixtures';

const night = (o: Record<string, unknown> = {}) => ({
  occurrence_id: 'o1', public_event_id: 'e1', title: 'T', start_local: '2026-11-12T20:00:00',
  venue_name: 'V', winner_first_name: null, winners_count: 1, seats_left: 1, winners: [], ...o,
});
const board = (nights: unknown[], extra = {}) =>
  ({ pool_count: 10, winners_this_month: 2, total_winners: 766, nights, ...extra });
const EMPTY = { poolCount: 0, winnersThisMonth: 0, totalWinners: 0, winnersEver: null, entriesEver: null, nights: [] };
const NOW = new Date('2026-11-11T12:00:00Z');

const shapes: Array<[string, unknown, number, string | null, boolean]> = [
  ['empty object', {}, 0, null, false],
  ['pool only', { pool_count: 5 }, 0, null, false],
  ['night open no winner', board([night()]), 1, null, true],
  ['locked winner', board([night({ winner_first_name: 'Ana', winners: [{ first_name: 'Ana' }] })]), 1, 'Ana', true],
  ['attended winner', board([night({ winner_first_name: 'Ben', winners: [{ first_name: 'Ben' }], start_local: '2026-11-11T20:00:00' })]), 1, 'Ben', true],
  ['released (winner cleared)', board([night({ winner_first_name: null })]), 1, null, true],
  ['event not in raffle', board([night({ public_event_id: 'other' })]), 1, null, false],
  ['null', null, 0, null, false],
  ['array', [night()], 0, null, false],
  ['garbage', 'x', 0, null, false],
  ['wrong-type nights', { nights: 'no', pool_count: 'abc' }, 0, null, false],
];

describe('raffleBoard shapes', () => {
  it.each(shapes)('%s', (_n, json, nights, winner, inRaffle) => {
    const b = parseRaffleBoard(json);
    expect(b.nights).toHaveLength(nights);
    const e = boardForEvent(b, 'e1', NOW);
    expect(e.inRaffle).toBe(inRaffle);
    expect(e.winnerFirstName).toBe(winner);
    expect(Array.isArray(thisWeeksWinners(b, NOW))).toBe(true);
  });
  it('winners_ever / entries_ever: present, absent, garbage', () => {
    const ok = parseRaffleBoard(board([], { winners_ever: 786, entries_ever: '1400' }));
    expect(ok.winnersEver).toBe(786);
    expect(ok.entriesEver).toBe(1400);
    const absent = parseRaffleBoard(board([]));
    expect(absent.winnersEver).toBeNull();
    expect(absent.entriesEver).toBeNull();
    const bad = parseRaffleBoard(board([], { winners_ever: 'abc', entries_ever: -3 }));
    expect(bad.winnersEver).toBeNull();
    expect(bad.entriesEver).toBeNull();
    expect(parseRaffleBoard(board([], { winners_ever: 0 })).winnersEver).toBe(0);
  });
  it('empty board for non-objects', () => {
    for (const j of [null, undefined, [], 3, 'x']) expect(parseRaffleBoard(j)).toEqual(EMPTY);
  });
  it('reads counts, ignores extra keys, drops malformed nights individually', () => {
    const b = parseRaffleBoard(board([night(), { nope: 1 }, null, night({ start_local: 'bad' }), night({ occurrence_id: 'o2' })], { extra: 1 }));
    expect(b.poolCount).toBe(10);
    expect(b.totalWinners).toBe(766);
    expect(b.nights.map((n) => n.occurrenceId)).toEqual(['o1', 'o2']);
  });
  it('thisWeeksWinners: week with a winner only', () => {
    const b = parseRaffleBoard(board([night({ winner_first_name: 'Ben', start_local: '2026-11-10T20:00:00' }), night({ occurrence_id: 'o2' })]));
    expect(thisWeeksWinners(b, NOW).map((n) => n.winnerFirstName)).toEqual(['Ben']);
  });
  it('earliest matching night wins', () => {
    const b = parseRaffleBoard(board([
      night({ occurrence_id: 'late', start_local: '2026-12-01T20:00:00', winner_first_name: 'Z' }),
      night({ occurrence_id: 'early', start_local: '2026-11-12T20:00:00', winner_first_name: 'A' }),
    ]));
    expect(boardForEvent(b, 'e1', NOW).night?.occurrenceId).toBe('early');
  });
  it('25 nights across two London weeks around the DST change (2026-10-25)', () => {
    const nights = Array.from({ length: 25 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 9, 19 + Math.floor(i / 2), i % 2 ? 23 : 0, 30));
      return night({ occurrence_id: `n${i}`, start_local: d.toISOString().slice(0, 19), winner_first_name: 'W' });
    });
    const b = parseRaffleBoard(board(nights));
    expect(b.nights).toHaveLength(25);
    // week of Mon 26 Oct - Sun 1 Nov (London), now = Wed 28 Oct
    const w2 = thisWeeksWinners(b, new Date('2026-10-28T12:00:00Z')).map((n) => n.occurrenceId);
    // week of Mon 19 - Sun 25 Oct
    const w1 = thisWeeksWinners(b, new Date('2026-10-21T12:00:00Z')).map((n) => n.occurrenceId);
    expect(w1.length + w2.length).toBeLessThanOrEqual(25);
    expect(w1.filter((x) => w2.includes(x))).toEqual([]);
    // 23:30Z on 25 Oct is 23:30 London (GMT after change): still week 1; 00:30Z on 26 Oct is Monday: week 2
    expect(w1).toContain('n13'); // i=13: day 25 Oct, 23:30Z
    expect(w2).toContain('n14'); // i=14: 26 Oct 00:30Z
  });
});

describe('real RPC keys (start_local UTC wall clock, venue_name)', () => {
  const REAL = {
    occurrence_id: 'o1', public_event_id: 'e1', title: 'Friday Social',
    start_local: '2026-07-10T22:30:00', venue_name: 'The Cellar', winner_first_name: 'Ana',
  };
  it('maps start_local and venue_name (blank-venue / dropped-night bug)', () => {
    const b = parseRaffleBoard(board([REAL]));
    expect(b.nights).toHaveLength(1);
    expect(b.nights[0].venue).toBe('The Cellar');
    expect(b.nights[0].start).toBe('2026-07-10T22:30:00Z');
  });
  it('BST: 23:30 London (22:30Z) stays on its London day; 23:30Z is next London day', () => {
    const b = parseRaffleBoard(board([
      { ...REAL, occurrence_id: 'a', start_local: '2026-07-12T22:30:00' }, // 23:30 BST Sun 12 Jul
      { ...REAL, occurrence_id: 'b', start_local: '2026-07-12T23:30:00' }, // 00:30 BST Mon 13 Jul
    ]));
    const week1 = thisWeeksWinners(b, new Date('2026-07-08T12:00:00Z')).map((n) => n.occurrenceId);
    const week2 = thisWeeksWinners(b, new Date('2026-07-14T12:00:00Z')).map((n) => n.occurrenceId);
    expect(week1).toEqual(['a']);
    expect(week2).toEqual(['b']);
  });
  it('GMT after the change: no shift', () => {
    const b = parseRaffleBoard(board([{ ...REAL, start_local: '2026-11-01T23:30:00' }]));
    expect(thisWeeksWinners(b, new Date('2026-10-28T12:00:00Z'))).toHaveLength(1);
  });
  it('earliest night is skipped when it is yesterday (London date)', () => {
    const b = parseRaffleBoard(board([
      { ...REAL, occurrence_id: 'yest', start_local: '2026-11-10T20:00:00', winner_first_name: 'Old' },
      { ...REAL, occurrence_id: 'next', start_local: '2026-11-17T20:00:00', winner_first_name: null },
    ]));
    const e = boardForEvent(b, 'e1', new Date('2026-11-11T09:00:00Z'));
    expect(e.night?.occurrenceId).toBe('next');
    expect(e.winnerFirstName).toBeNull();
  });
  it('a night starting 00:30 London today counts as today', () => {
    const b = parseRaffleBoard(board([{ ...REAL, start_local: '2026-07-13T23:30:00' }])); // 00:30 BST 14 Jul
    expect(boardForEvent(b, 'e1', new Date('2026-07-14T10:00:00Z')).inRaffle).toBe(true);
  });
});

describe('multi-winner nights', () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  const parse = (i: number) => parseRaffleBoard(MULTI_SHAPES[i].json).nights[0];
  it('parses winners_count, seats_left, winners', () => {
    expect(parse(0)).toMatchObject({ winnersCount: 3, seatsLeft: 2, winnerNames: ['Ana'] });
  });
  it('count 3 with 1 winner: open AND its winner is listed', () => {
    const b = parseRaffleBoard(MULTI_SHAPES[0].json);
    expect(nightIsOpen(b.nights[0])).toBe(true);
    expect(winnerNamesLabel(b.nights[0])).toBe('Ana');
    expect(thisWeeksWinners(b, new Date('2026-11-06T12:00:00Z'))).toHaveLength(1);
  });
  it('full night is not open; default night behaves as today', () => {
    expect(nightIsOpen(parse(1))).toBe(false);
    expect(nightIsOpen(parse(2))).toBe(false);
    expect(nightIsOpen(parseRaffleBoard(board([night()])).nights[0])).toBe(true);
  });
  it('old reply (no new keys) uses the no-winner rule; names fall back to winner_first_name', () => {
    const old = { occurrence_id: 'o1', public_event_id: 'e1', title: 'T', start_local: '2026-11-12T20:00:00', venue_name: 'V', winner_first_name: 'Ana' };
    const n = parseRaffleBoard(board([old, { ...old, occurrence_id: 'o2', winner_first_name: null }])).nights;
    expect(n[0].winnerNames).toEqual(['Ana']);
    expect(nightIsOpen(n[0])).toBe(false);
    expect(nightIsOpen(n[1])).toBe(true);
  });
  it('label joins names', () => {
    const l = (names: string[]) => winnerNamesLabel({ ...parse(0), winnerNames: names });
    expect(l([])).toBeNull();
    expect(l(['Ana', 'Ben'])).toBe('Ana, Ben');
    expect(l(['Ana', 'Ben', 'Cleo'])).toBe('Ana, Ben and Cleo');
    expect(l(['A', 'B', 'C', 'D'])).toBe('A, B, C and D');
  });
  it('counter counts people; boardForEvent carries the label', () => {
    const b = parseRaffleBoard(MULTI_SHAPES[1].json);
    expect(winnersListedCount(b)).toBe(3);
    expect(boardForEvent(b, 'evt-1', new Date('2026-11-06T12:00:00Z')).winnerFirstName).toBe('Ana, Ben and Cleo');
  });
  it("flag 'false' = today: open by no-winner, one name, counter counts nights", () => {
    vi.stubEnv('VITE_ENABLE_RAFFLE_MULTI_WINNER', 'false');
    const b0 = parseRaffleBoard(MULTI_SHAPES[0].json);
    expect(nightIsOpen(b0.nights[0])).toBe(false);
    const b1 = parseRaffleBoard(MULTI_SHAPES[1].json);
    expect(winnerNamesLabel(b1.nights[0])).toBe('Ana');
    expect(winnersListedCount(b1)).toBe(1);
  });
});

describe('openUpcomingNights: a night that already happened is never offered', () => {
  const NOW_DEC = new Date('2026-12-10T21:00:00Z');
  const parseNights = (nights: unknown[]) => parseRaffleBoard(board(nights)).nights;
  it('prod shape 2026-12-10: 4 Dec night (attended winner, 1 seat left) is dropped, 31 Dec stays', () => {
    const n = parseNights([
      night({ occurrence_id: 'sv-4dec', public_event_id: 'sv', title: 'Sensual Vibes', start_local: '2026-12-04T22:30:00', winner_first_name: 'Ana', winners: [{ first_name: 'Ana' }], winners_count: 2, seats_left: 1 }),
      night({ occurrence_id: 'nye', public_event_id: 'nye', title: 'NYE', start_local: '2026-12-31T21:30:00', seats_left: 1 }),
    ]);
    expect(nightIsOpen(n[0])).toBe(true); // seats alone say open: this is the bug the date check covers
    expect(openUpcomingNights(n, NOW_DEC).map((x) => x.occurrenceId)).toEqual(['nye']);
  });
  it('yesterday is dropped; tonight and tomorrow stay (London date, not UTC)', () => {
    const n = parseNights([
      night({ occurrence_id: 'yest', start_local: '2026-12-09T20:00:00' }),
      night({ occurrence_id: 'tonight', start_local: '2026-12-10T20:00:00' }),
      night({ occurrence_id: 'tomorrow', start_local: '2026-12-11T20:00:00' }),
    ]);
    expect(openUpcomingNights(n, NOW_DEC).map((x) => x.occurrenceId)).toEqual(['tonight', 'tomorrow']);
  });
  it('summer time: 23:30 UTC on the 9th is already the 10th in London, so a 9th night is past', () => {
    const n = parseNights([night({ occurrence_id: 'late', start_local: '2026-07-09T20:00:00' }), night({ occurrence_id: 'next', start_local: '2026-07-10T20:00:00' })]);
    expect(openUpcomingNights(n, new Date('2026-07-09T23:30:00Z')).map((x) => x.occurrenceId)).toEqual(['next']);
  });
  it('still drops full nights, and an empty list gives an empty list', () => {
    const n = parseNights([night({ occurrence_id: 'full', start_local: '2026-12-20T20:00:00', seats_left: 0 })]);
    expect(openUpcomingNights(n, NOW_DEC)).toEqual([]);
    expect(openUpcomingNights([], NOW_DEC)).toEqual([]);
  });
});

describe('fixture keys = real RPC keys (one shared mapping)', () => {
  const nightsOf = (j: unknown): Record<string, unknown>[] =>
    j && typeof j === 'object' && Array.isArray((j as { nights?: unknown }).nights)
      ? ((j as { nights: Record<string, unknown>[] }).nights)
      : [];
  const all = [...BOARD_SHAPES.flatMap((s) => nightsOf(s.json)), night()];
  it('every fixture night uses exactly the raffle_public_board_v1 night keys', () => {
    expect(all.length).toBeGreaterThan(0);
    for (const n of all) expect(Object.keys(n).sort()).toEqual([...RAFFLE_BOARD_NIGHT_KEYS].sort());
  });
  it('a night with made-up keys (start / venue) is dropped, not silently accepted', () => {
    const wrong = { occurrence_id: 'o1', public_event_id: 'e1', title: 'T', start: '2026-11-12T20:00:00', venue: 'V', winner_first_name: null };
    expect(parseRaffleBoard(board([wrong])).nights).toHaveLength(0);
  });
  it('venue is read from venue_name only', () => {
    const n = { ...night(), venue_name: undefined, venue: 'V' };
    expect(parseRaffleBoard(board([n])).nights[0].venue).toBeNull();
  });
  it('winners: no profile_slug parses; last_initial parses; blank first_name dropped', () => {
    const b = parseRaffleBoard(board([], { winners: [
      { first_name: 'Maya', last_initial: 'r', night_title: 'T', won_at: null },
      { first_name: 'Tom', profile_slug: 'tom-k' },
      { first_name: '  ', last_initial: 'X' },
      { last_initial: 'Y' },
    ] }));
    expect(b.winners).toEqual([
      { firstName: 'Maya', nightTitle: 'T', wonAt: null, lastInitial: 'R' },
      { firstName: 'Tom', nightTitle: '', wonAt: null, profileSlug: 'tom-k' },
    ]);
  });
});
