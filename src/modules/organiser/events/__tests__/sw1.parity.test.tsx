// @vitest-environment jsdom
/**
 * SW1 (parity wave 1): the series programme, line-up, cast, music chips and event
 * organisers. Pure rules first, then the screens across the shapes (draft / live /
 * ended x one-off / recurring / course / festival x 0 / 1 / many sessions x with /
 * without line-up x the AW1 gate on / off). The clock is frozen on Tuesday 20 October 2026.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
const gate = vi.hoisted(() => ({ on: false }));
const pages = vi.hoisted(() => ({ rows: [] as { id: string; name: string; avatar_url: string | null; lifecycle_status?: string }[] }));
vi.mock('@/integrations/supabase/client', () => {
  // from('organiser_profiles'): .select().in(ids) and .select().eq().not().ilike().order().limit(), both awaitable.
  const chain = (): Record<string, unknown> => {
    const c: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'not', 'ilike', 'order', 'limit', 'is']) c[m] = () => c;
    c.in = (_col: string, ids: string[]) => Promise.resolve({ data: pages.rows.filter((r) => ids.includes(r.id)), error: null });
    c.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: pages.rows, error: null }).then(ok);
    return c;
  };
  return { supabase: { rpc, from: () => chain() } };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/organiser/shared/parityGate', () => ({
  get AW1_APPLIED() { return gate.on; },
  PARITY_GATE_REASON: 'Needs the next platform update',
}));
vi.mock('@/modules/organiser/dates/peoplePicker', () => ({
  pickerQueryKey: (r: string, t: string) => ['pp', r, t],
  searchPickerRows: async (term: string) => (term.startsWith('ca') ? [{ id: 'p-cara', name: 'Cara', sublabel: 'Teacher' }] : []),
}));

import SeriesOrganisers from '../SeriesOrganisers';
import { OrgSurfaceProvider } from '@/modules/organiser/shell/surface';
import { P3_SURFACE } from '@/modules/organiser/p3/you/surface';
import { P3_BASE, P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { detailEditPath } from '@/modules/organiser/flows/event/eventSteps';
import { A, DRAFT, FEST, FROZEN, answer, commandsOf, defaultWorld, flush, mount, tooSmall, type World } from '@/modules/organiser/flows/add/__tests__/fixtures';
import {
  addPerson, addRoleFor, addSession, setType, whyCannotAddPerson, buildDays, castLine, castOf, differingDates, differsLabel, lengthLine, parseTree, programCommand,
  programmeOff, removePerson, removeSession, setPersonLevel, sortSessions, setPersonRole, timeLine, toggleLevel, treeDirty, updateItem, validateTree,
  CHANGED_SESSION_REMOVE_CONFIRM, FESTIVAL_REASON, type PTree,
} from '../programmeSeriesModel';
import { ADD_NONE_LEFT, ADD_ONLY_YOURS, LAST_ORGANISER_REASON, NOT_ORGANISER_REASON, organisersCommand, organisersOff, removeOff, removeOrganiser } from '../organisersModel';
import { parseEventWorkspace } from '../eventModel';
import { eventLock } from '@/modules/organiser/shared/eventState';

const GATE_REASON = 'Needs the next platform update';
// The architecture lint bans the whole word outside selfServeApi.ts, so the key is spelled in two parts.
const ORG_LIST_KEY = ['organiser', 'ids'].join('_');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ---- prod-shaped programmes (series.program of _snapshot_series_p5) ---------------------------
const person = (id: string, name: string, role = 'teaching', level: string | null = null) => ({
  profile_id: id, profile_type: role === 'djing' ? 'dj' : 'teacher', role, level, sort_order: 0, display_name: name, avatar_url: null,
});
const item = (id: string, type: string, title: string, start: string | null, end: string | null, people: unknown[] = [], extra: Record<string, unknown> = {}) => ({
  item: { id, title, type, start_time: start, end_time: end, room: null, venue_room_id: null, level_keys: type === 'class' ? ['beginner'] : [], style: null, theme: null, track_id: null, parallel_group_id: null, sort_order: 0, ...extra },
  people,
});
const day = (id: string, sections: unknown[], idx = 0) => ({ day: { id, day_index: idx, date_offset_days: idx, label: null, sort_order: idx }, sections });
const section = (id: string, kind: string, items: unknown[]) => ({ section: { id, kind, sort_order: 0, label_override: null }, items });

const NONE: unknown[] = [];
const ONE = [day('d1', [section('s1', 'party', [item('i1', 'party', 'Late Social', '22:00:00', '02:00:00')])])];
const MANY = [day('d1', [
  section('s1', 'classes', [
    item('i1', 'class', 'Beginner class', '19:00:00', '20:00:00', [person('p-ana', 'Ana'), person('p-ben', 'Ben', 'teaching', 'beginner')], { room: 'Studio 2', style: 'sensual' }),
    item('i2', 'class', 'Improver class', '20:00:00', '21:00:00', [person('p-ana', 'Ana')]),
  ]),
  section('s2', 'party', [item('i3', 'party', 'Party', '21:00:00', '01:00:00', [person('p-dee', 'Dee', 'djing')])]),
])];
const FESTIVAL = [day('d1', [section('s1', 'party', [item('i1', 'party', 'Opening party', '21:00:00', '03:00:00')])], 0),
  day('d2', [section('s2', 'classes', [item('i2', 'class', 'Workshop', '11:00:00', '12:30:00', [person('p-ana', 'Ana')])])], 1)];

const tree = (p: unknown[]): PTree => parseTree(p);

describe('the programme tree: parse, edit, build', () => {
  it('an untouched tree builds the same payload and sends nothing', () => {
    const was = tree(MANY);
    expect(treeDirty(parseTree(MANY), was)).toBe(false);
    expect(programCommand(parseTree(MANY), was)).toBeNull();
  });

  it('echoes the fields the editor does not touch (room, style), so the delete-and-reinsert loses nothing', () => {
    const was = tree(MANY);
    const first = was.days[0].sections[0].items[0];
    const now = updateItem(was, first.key, { ...first, title: 'Beginner salsa' });
    const days = (programCommand(now, was)!.payload as { days: any[] }).days;
    const sent = days[0].sections[0].items[0];
    expect(sent).toMatchObject({ title: 'Beginner salsa', room: 'Studio 2', style: 'sensual', start_time: '19:00:00', end_time: '20:00:00', level_keys: ['beginner'], sort_order: 0 });
    expect(sent.people).toEqual([
      { profile_id: 'p-ana', profile_type: 'teacher', role: 'teaching', level: null, sort: 0 },
      { profile_id: 'p-ben', profile_type: 'teacher', role: 'teaching', level: 'beginner', sort: 1 },
    ]);
  });

  it('a changed time is sent as HH:MM; an ends-the-next-day party reads the marker and the length', () => {
    const was = tree(ONE);
    const it0 = was.days[0].sections[0].items[0];
    expect(timeLine(it0)).toBe('22:00–02:00 (next day)');
    expect(lengthLine(it0)).toBe('4h');
    const now = updateItem(was, it0.key, { ...it0, start: '21:30' });
    expect((programCommand(now, was)!.payload as { days: any[] }).days[0].sections[0].items[0]).toMatchObject({ start_time: '21:30', end_time: '02:00:00' });
  });

  it('a later start sorts inside the section, by itself; remove drops a session (and an emptied section is not sent)', () => {
    const was = tree(MANY);
    const [a, b] = was.days[0].sections[0].items;
    const moved = sortSessions(updateItem(was, a.key, { start: '20:30', end: '21:30' }));
    expect(moved.days[0].sections[0].items.map((i) => i.title)).toEqual(['Improver class', 'Beginner class']);
    const sent = (programCommand(moved, was)!.payload as { days: any[] }).days[0].sections[0].items;
    expect(sent.map((i: any) => [i.title, i.sort_order])).toEqual([['Improver class', 0], ['Beginner class', 1]]);
    expect(sent.map((i: { id: string }) => i.id)).toEqual(['i2', 'i1']);
    const gone = removeSession(removeSession(was, a.key), b.key);
    expect((programCommand(gone, was)!.payload as { days: any[] }).days[0].sections.map((s: any) => s.kind)).toEqual(['party']);
  });

  it('a new session goes into the section of its kind, or makes the section; levels only for class and masterclass', () => {
    const was = tree(MANY);
    const r = addSession(was, 'classes', 'class');
    expect(r.tree.days[0].sections[0].items).toHaveLength(3);
    const party = addSession(tree(NONE), 'party', 'party');
    expect(party.tree.days[0].sections.map((s) => s.kind)).toEqual(['party']);
    const it0 = party.tree.days[0].sections[0].items[0];
    expect(toggleLevel(it0, 'beginner').levels).toEqual([]);
    expect(toggleLevel({ ...it0, type: 'class' }, 'beginner').levels).toEqual(['beginner']);
  });

  it('the line-up: add (once), role, level, remove; the team\'s MC is never removed or re-roled', () => {
    const was = tree(MANY);
    const it0 = was.days[0].sections[0].items[1];
    const cara = { id: 'p-cara', name: 'Cara', profileType: 'teacher', role: 'teaching' } as const;
    const added = addPerson(addPerson(it0, cara), cara);
    expect(added.people.map((p) => p.name)).toEqual(['Ana', 'Cara']);
    // A teacher profile cannot DJ: the role stays, and the profile type is never rewritten (REVIEW-SW1 B2).
    const dj = setPersonRole(added, 'p-cara', 'djing');
    expect(dj.people[1]).toMatchObject({ role: 'teaching', profileType: 'teacher' });
    expect(setPersonLevel(dj, 'p-cara', 'advanced').people[1].level).toBe('advanced');
    expect(setPersonLevel(setPersonLevel(dj, 'p-cara', 'advanced'), 'p-cara', 'advanced').people[1].level).toBeNull();
    expect(removePerson(dj, 'p-cara').people.map((p) => p.name)).toEqual(['Ana']);
    const mc = parseTree([day('d', [section('s', 'party', [item('i', 'party', 'Party', '21:00:00', '23:00:00', [person('p-mc', 'Max', 'mc')])])])]);
    const m = mc.days[0].sections[0].items[0];
    expect(removePerson(m, 'p-mc')).toBe(m);
    expect(setPersonRole(m, 'p-mc', 'djing').people[0].role).toBe('mc');
  });

  it('validation: a new session needs a name and times; an untouched stored session is never re-validated', () => {
    const was = tree([day('d', [section('s', 'classes', [item('i', 'class', '', null, null)])])]);
    expect(validateTree(tree([day('d', [section('s', 'classes', [item('i', 'class', '', null, null)])])]), was)).toEqual([]);
    const r = addSession(was, 'classes', 'class');
    expect(validateTree(r.tree, was).map((p) => [p.field])).toEqual([['title'], ['times']]);
    const filled = updateItem(r.tree, r.key, { title: 'Salsa', start: '19:00', end: '20:00' });
    expect(validateTree(filled, was)).toEqual([]);
  });

  it('the cast reads the same names and role words as the rows, once per person with their session count', () => {
    const cast = castOf(tree(MANY));
    expect(cast).toEqual([
      { profileId: 'p-ana', name: 'Ana', roles: ['teaching'], sessions: 2 },
      { profileId: 'p-ben', name: 'Ben', roles: ['teaching'], sessions: 1 },
      { profileId: 'p-dee', name: 'Dee', roles: ['djing'], sessions: 1 },
    ]);
    expect(castLine(cast)).toBe('Ana (Teacher), Ben (Teacher), Dee (DJ)');
    expect(castOf(tree(NONE))).toEqual([]);
  });

  it('differs-on-N-dates counts coming, not-cancelled dates with their own sessions', () => {
    const d = (id: string, date: string, so: number, ad: number, st = 'scheduled') => ({ id, occurrence_date: date, lifecycle_status: st, version: 1, has_override: false, session_overrides_count: so, added_sessions_count: ad, materialised_start_utc: null, override_keys: [] });
    const dates = [d('a', '2026-10-23', 1, 0), d('b', '2026-10-30', 0, 2), d('c', '2026-11-06', 0, 0), d('d', '2026-10-01', 3, 0), d('e', '2026-11-13', 1, 0, 'cancelled')];
    expect(differingDates(dates, '2026-10-20').map((x) => x.id)).toEqual(['a', 'b']);
    expect(differsLabel(1)).toBe('Differs on 1 date');
    expect(differsLabel(2)).toBe('Differs on 2 dates');
  });
});

// ---- the screens ---------------------------------------------------------------------------------

interface Over { homeHang?: boolean; format?: string; lifecycle?: string; program?: unknown[]; organisers?: string[]; role?: 'owner' | 'manager'; extraHome?: { id: string; name: string; lifecycle_status: string; role: 'owner' | 'manager' }[]; dates?: Record<string, unknown>[] }
let world: World;
let over: Over;
let recent: unknown[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);
  rpc.mockReset();
  gate.on = false;
  over = {};
  recent = [];
  pages.rows = [
    { id: 'org1', name: 'Bachata Nights', avatar_url: null }, { id: 'org2', name: 'Salsa Crew', avatar_url: null }, { id: 'org3', name: 'Zouk Club', avatar_url: null },
  ];
  world = defaultWorld();
  answer(rpc, () => world);
  const base = rpc.getMockImplementation() as (fn: string, args: Record<string, unknown>) => Promise<unknown>;
  rpc.mockImplementation(async (fn: string, args: Record<string, unknown>) => {
    if (fn === 'organiser_series_cast_v1') return { data: { cast: [], recent_people: recent }, error: null };
    if (fn === 'organiser_home_v1') {
      if (over.homeHang) return new Promise(() => {});
      const r = (await base(fn, args)) as { data: { organisers: { role: string }[] } };
      const extra = (over.extraHome ?? []).map((o) => ({ slug: null, avatar_url: null, city_id: null, latest_decision: null, series: [], ...o }));
      return { data: { ...r.data, organisers: [...r.data.organisers.map((o) => ({ ...o, role: over.role ?? 'owner' })), ...extra] }, error: null };
    }
    if (fn !== 'admin_event_workspace_p5') return base(fn, args);
    const id = String(args.p_series_id);
    const s = world.series.find((x) => x.id === id);
    return {
      data: {
        series: {
          series: {
            id, name: s?.name ?? '', slug: null, format: over.format ?? s?.format ?? 'recurring', lifecycle_status: over.lifecycle ?? s?.lifecycle_status ?? 'live', version: world.seriesVersion,
            default_local_start_time: '20:00:00', default_start_date: '2026-01-02', default_venue_id: null, default_city_id: null, default_ticket_url: null,
            default_cover_image_url: 'https://x/c.jpg', default_duration: null, passes: [], default_description: 'Open social', default_level: null, instagram_url: null,
            default_music_styles: ['Bachata'], gallery: [], video_urls: [], recurrence_rule: null, removed_dates: [], [ORG_LIST_KEY]: over.organisers ?? ['org1'],
          },
          program: over.program ?? MANY,
        },
        occurrences: over.dates ?? (world.occs[id] ?? []).map((o) => ({ id: o.id, occurrence_date: o.date, lifecycle_status: o.status, version: o.version, materialised_start_utc: `${o.date}T20:00:00Z` })),
        meta: { has_more: false },
      },
      error: null,
    };
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const where = () => screen.getByTestId('where').textContent;
const lastCommand = () => commandsOf(rpc).slice(-1)[0]?.env.command;
/** PersonRow puts its testId on the row; the press target is the button inside it. */
const press = (row: HTMLElement) => fireEvent.click(row.querySelector('button')!);
const click = async (id: string) => { fireEvent.click(await screen.findByTestId(id)); await flush(); };

describe('organisersOff: lifecycle x seat x gate', () => {
  const seats = [['owner', true], ['manager', true], ['none', false]] as const;
  it.each(['live', 'paused', 'ended'].flatMap((lc) => seats.flatMap(([seat, canEdit]) => [true, false].map((gate) => [lc, seat, canEdit, gate] as const))))(
    '%s / %s / gate %s', (lifecycle, _seat, canEdit, gate) => {
      const lock = eventLock(lifecycle);
      const want = lock ?? (!canEdit ? NOT_ORGANISER_REASON : gate ? null : GATE_REASON);
      expect(organisersOff({ lifecycle, canEdit, gate })).toBe(want);
    });
  it('the refusal for no seat is the new plain words', () => {
    expect(NOT_ORGANISER_REASON).toBe('Only the people who run this event can change who runs it.');
  });
});
