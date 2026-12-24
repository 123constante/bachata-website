import { describe, expect, it } from 'vitest';
import type { RaffleNight } from '../../events/raffle/raffleModel';
import { RAFFLE_COPY, r4RaffleOf } from '../r4RaffleModel';

const night = (o: Partial<RaffleNight>): RaffleNight => ({
  occurrenceId: 'o1', date: '2026-11-20', startLocal: '2026-11-20T21:00:00', cutoffTime: null, chip: 'closed', raffleOn: false, entries: 0,
  locked: false, winner: null, winnerRole: 'absent', winnersCount: null, canSet: true, refuseReason: null, ...o,
});
const owner = { canEdit: true, viewOnlyReason: null };
const viewer = { canEdit: false, viewOnlyReason: 'ask an owner' };

describe('R4 Raffle: every chip the read returns (organiser_raffle_nights_v1, admin #1576 not on prod)', () => {
  it.each([
    // [case, night, read, steps now index, locked, story title, action]
    ['raffle off (closed), owner', night({}), owner, -1, false, 'Raffle off', 'open'],
    ['open', night({ chip: 'open', raffleOn: true }), owner, 0, false, 'Raffle open', 'close'],
    ['locked, count 23', night({ chip: 'locked', raffleOn: true, entries: 23, locked: true }), owner, 1, true, null, 'message'],
    ['past, count 9 (no-show or backfilled)', night({ chip: 'past', raffleOn: true, entries: 9 }), owner, 2, false, 'Raffle closed', null],
    ['past, count 0', night({ chip: 'past', entries: 0 }), owner, -1, false, 'No winner this night', null],
    ['drawn', night({ chip: 'drawn', entries: 12, winner: { firstName: 'Ana', drawnAt: null, entriesAtDraw: 11 } }), owner, 3, false, null, null],
    ['draft night', night({ chip: 'draft' }), owner, -1, false, 'No raffle yet', null],
    ['cancelled night', night({ chip: 'cancelled' }), owner, -1, false, 'No raffle', null],
    ['closed, view only', night({}), viewer, -1, false, 'Raffle off', 'open'],
  ] as const)('%s', (_c, n, read, now, locked, storyTitle, action) => {
    const m = r4RaffleOf(true, n, read);
    if (m.kind !== 'night') throw new Error('expected a night');
    expect(m.steps.map((s) => s.word)).toEqual(['Open', 'Entries', 'Closed', 'Winner']);
    expect(m.steps.findIndex((s) => s.state === 'now')).toBe(now);
    expect(m.steps.slice(0, Math.max(now, 0)).every((s) => s.state === 'done')).toBe(true);
    expect(!!m.locked).toBe(locked);
    expect(m.story?.title ?? null).toBe(storyTitle);
    expect(JSON.stringify(m)).not.toMatch(/entered|\b(9|11|12|23)\b/);
    expect(m.action?.action ?? null).toBe(action);
  });

  it('view only: the move is off and says why', () => {
    const m = r4RaffleOf(true, night({}), viewer);
    expect(m.kind === 'night' && m.action?.enabled).toBe(false);
    expect(m.kind === 'night' && m.action?.why).toMatch(/ask an owner/);
  });

  it('drawn with no name: never blank', () => {
    const m = r4RaffleOf(true, night({ chip: 'drawn', entries: 3 }), owner);
    expect(m.kind === 'night' && m.winner).toBe(RAFFLE_COPY.noName);
  });

  it('flag off: Coming soon, no read; no night in the read: none', () => {
    expect(r4RaffleOf(false, night({}), owner)).toEqual({ kind: 'soon' });
    expect(r4RaffleOf(true, null, owner)).toEqual({ kind: 'none' });
  });

  it('locked says a winner is picked, never how many people', () => {
    const m = r4RaffleOf(true, night({ chip: 'locked', entries: 23 }), owner);
    expect(m.kind === 'night' && m.locked).toEqual({ title: 'Raffle locked', body: 'We have picked a winner, so the raffle cannot be closed or changed. This keeps it fair for everyone.' });
  });
});
