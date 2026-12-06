import { describe, it, expect } from 'vitest';
import { parseBeenBefore } from '../model';

describe('parseBeenBefore (raffle_win_been_before_v1)', () => {
  it.each([
    [{ ok: true, win_id: 'w', marked: [], added: [] }, { kind: 'marked' }],
    [{ ok: false, reason: 'not_found' }, { kind: 'screen', screen: 'cancel' }],
    [{ ok: false, reason: 'not_claimable' }, { kind: 'screen', screen: 'cancel' }],
    [{ ok: false, reason: 'night_not_open' }, { kind: 'drop' }],
    [{ ok: false, reason: 'bad_organisers' }, { kind: 'drop' }],
    [{ ok: false, reason: 'no_organisers' }, { kind: 'error' }],
    [{ ok: false, reason: 'no_phone' }, { kind: 'error' }],
    [{ ok: false, reason: 'organisers_required', organisers: [] }, { kind: 'error' }],
    [{ ok: false }, { kind: 'error' }],
    [null, { kind: 'error' }],
    ['x', { kind: 'error' }],
  ])('%j -> %j', (data, want) => { expect(parseBeenBefore(data)).toEqual(want); });

  it('organisers_required keeps valid organisers, names fall back', () => {
    expect(parseBeenBefore({ ok: false, reason: 'organisers_required', organisers: [
      { organiser_id: 'a', name: 'Mambo City' }, { organiser_id: 'b' }, { name: 'no id' }, 'junk',
    ] })).toEqual({ kind: 'which', organisers: [{ organiserId: 'a', name: 'Mambo City' }, { organiserId: 'b', name: 'Organiser' }] });
  });
});
