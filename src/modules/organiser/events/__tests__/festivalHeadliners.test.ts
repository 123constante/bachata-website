import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

import { parseFestivalDetail } from '@/modules/event-page/useFestivalDetailQuery';
import {
  MAX_HEADLINERS,
  addHeadliner,
  headlinerCount,
  loadFestivalArtists,
  removeHeadliner,
  reorderHeadliners,
  saveFestivalArtists,
  toFestivalArtistsPayload,
  type FestivalArtistRole,
  type FestivalArtistRow,
} from '../festivalHeadliners';

// Shapes come from admin migrations 20261206172442 (get/set) and 20261206194735 (public headliners);
// prod has 0 flagged rows apart from one test draft.
const row = (id: string, role: FestivalArtistRole = 'teacher', is_headliner = false): FestivalArtistRow =>
  ({ person_id: id, role, name: `N-${id}`, is_headliner });
const person = (id: string, role: FestivalArtistRole = 'teacher') => ({ person_id: id, role, name: `N-${id}` });
const ids = (rows: FestivalArtistRow[]) => rows.map((r) => `${r.person_id}:${r.role}:${r.is_headliner ? 'H' : '-'}`);

const head = (id: string, role: string, extra: Record<string, unknown> = {}) =>
  ({ id, display_name: `D-${id}`, avatar_url: null, nationality_code: 'GB', role, ...extra });

describe('parseFestivalDetail headliners', () => {
  it('missing key = []', () => {
    expect(parseFestivalDetail({ event_id: 'e1' })?.headliners).toEqual([]);
  });

  it('reads top-level headliners (not lineup), keeps order, sets role and hrefs', () => {
    const d = parseFestivalDetail({
      event_id: 'e1',
      lineup: { teachers: [{ id: 'x', display_name: 'X' }] },
      headliners: [head('p1', 'performer'), head('d1', 'dj'), head('t1', 'teacher')],
    });
    expect(d?.headliners.map((h) => [h.id, h.role, h.href])).toEqual([
      ['p1', 'performer', '/dancers/p1'],
      ['d1', 'dj', '/djs/d1'],
      ['t1', 'teacher', '/teachers/t1'],
    ]);
    expect(d?.headliners[0]).toMatchObject({ displayName: 'D-p1', avatarUrl: null, nationalityCode: 'GB' });
  });

  it('does not dedupe against lineup', () => {
    const d = parseFestivalDetail({
      event_id: 'e1',
      lineup: { teachers: [{ id: 't1', display_name: 'T' }] },
      headliners: [head('t1', 'teacher')],
    });
    expect(d?.lineup.teachers).toHaveLength(1);
    expect(d?.headliners).toHaveLength(1);
  });

  it('drops bad elements: no id, unknown role, not an object', () => {
    const d = parseFestivalDetail({
      event_id: 'e1',
      headliners: [head('a', 'teacher'), { display_name: 'no id', role: 'dj' }, head('b', 'mc'), 'junk', null, head('c', 'dj')],
    });
    expect(d?.headliners.map((h) => h.id)).toEqual(['a', 'c']);
  });

  it('non-array headliners = []', () => {
    expect(parseFestivalDetail({ event_id: 'e1', headliners: { a: 1 } })?.headliners).toEqual([]);
  });
});

describe('load / save', () => {
  beforeEach(() => rpc.mockReset());

  it('load drops unknown roles and bad rows, reads is_headliner', async () => {
    rpc.mockResolvedValue({
      data: [
        { person_id: 'a', role: 'teacher', name: 'A', is_headliner: true },
        { person_id: 'b', role: 'mc', name: 'B', is_headliner: false },
        { role: 'dj' },
        { person_id: 'c', role: 'performer', name: null },
      ],
      error: null,
    });
    const rows = await loadFestivalArtists('s1');
    expect(rpc).toHaveBeenCalledWith('series_festival_artists_get_v1', { p_series_id: 's1' });
    expect(rows).toEqual([
      { person_id: 'a', role: 'teacher', name: 'A', is_headliner: true },
      { person_id: 'c', role: 'performer', name: null, is_headliner: false },
    ]);
  });

  it('load throws on rpc error', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'nope' } });
    await expect(loadFestivalArtists('s1')).rejects.toEqual({ message: 'nope' });
  });

  it('save sends EVERY row, exactly three keys, in array order', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    const rows = [row('h', 'dj', true), row('a'), row('b', 'performer')];
    await saveFestivalArtists('s1', rows);
    const [fn, args] = rpc.mock.calls[0];
    expect(fn).toBe('series_festival_artists_set_v1');
    expect(args.p_series_id).toBe('s1');
    expect(args.p_artists).toEqual([
      { person_id: 'h', role: 'dj', is_headliner: true },
      { person_id: 'a', role: 'teacher', is_headliner: false },
      { person_id: 'b', role: 'performer', is_headliner: false },
    ]);
    for (const p of args.p_artists) expect(Object.keys(p).sort()).toEqual(['is_headliner', 'person_id', 'role']);
  });

  it('payload keeps every non-headliner row', () => {
    const rows = [row('a'), row('b', 'dj'), row('c', 'performer')];
    const after = addHeadliner(rows, person('z', 'dj'));
    expect(toFestivalArtistsPayload(after)).toHaveLength(4);
    expect(toFestivalArtistsPayload(after).filter((p) => !p.is_headliner).map((p) => p.person_id)).toEqual(['a', 'b', 'c']);
  });
});

describe('add / remove / reorder', () => {
  it('add puts headliners first, others after unchanged', () => {
    const rows = addHeadliner([row('h1', 'dj', true), row('x'), row('y', 'dj')], person('z', 'performer'));
    expect(ids(rows)).toEqual(['h1:dj:H', 'z:performer:H', 'x:teacher:-', 'y:dj:-']);
  });

  it('add flags an existing same-role row instead of duplicating', () => {
    const rows = addHeadliner([row('x', 'dj'), row('a', 'teacher')], person('a', 'teacher'));
    expect(ids(rows)).toEqual(['a:teacher:H', 'x:dj:-']);
  });

  it('same person in a different role gets a new headliner row; their other row stays', () => {
    const rows = addHeadliner([row('a', 'dj')], person('a', 'teacher'));
    expect(ids(rows)).toEqual(['a:teacher:H', 'a:dj:-']);
  });

  it('the same person is never a headliner twice (any role, any case)', () => {
    const one = addHeadliner([], person('a', 'teacher'));
    expect(addHeadliner(one, person('a', 'dj'))).toBe(one);
    expect(addHeadliner(one, person('A', 'teacher'))).toBe(one);
  });

  it(`caps at ${MAX_HEADLINERS}: a 7th add returns the list unchanged`, () => {
    let rows: FestivalArtistRow[] = [row('o')];
    for (let i = 1; i <= MAX_HEADLINERS; i++) rows = addHeadliner(rows, person(`p${i}`));
    expect(headlinerCount(rows)).toBe(6);
    expect(addHeadliner(rows, person('p7'))).toBe(rows);
  });

  it('remove of an added headliner drops that row only', () => {
    const rows = addHeadliner([row('x')], person('a', 'dj'));
    expect(ids(removeHeadliner(rows, 'a'))).toEqual(['x:teacher:-']);
  });

  it('remove of a flagged existing row drops that row (admin parity) but keeps the person other rows', () => {
    const base = [row('a', 'teacher'), row('a', 'dj'), row('x')];
    const flagged = addHeadliner(base, person('a', 'teacher'));
    expect(ids(removeHeadliner(flagged, 'a'))).toEqual(['a:dj:-', 'x:teacher:-']);
  });

  it('remove of a non-headliner is a no-op on rows', () => {
    const rows = [row('h', 'dj', true), row('a')];
    expect(ids(removeHeadliner(rows, 'a'))).toEqual(['h:dj:H', 'a:teacher:-']);
  });

  it('reorder sorts headliners by given ids, unknown ids keep relative order at the end, others untouched', () => {
    const rows = [row('a', 'teacher', true), row('b', 'dj', true), row('c', 'performer', true), row('x')];
    expect(ids(reorderHeadliners(rows, ['c', 'a']))).toEqual(['c:performer:H', 'a:teacher:H', 'b:dj:H', 'x:teacher:-']);
  });
});
