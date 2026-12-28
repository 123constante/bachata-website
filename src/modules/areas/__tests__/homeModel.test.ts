/** What the teacher / DJ home shows, over the shapes real accounts have (counts, nulls, no slug, page known or not). */
import { describe, expect, it } from 'vitest';
import {
  countDates, hiddenWhyOf, homeMain, homeMeasure, homeName, homeState, noName, pageLiveOf, readState, toGigs, type ReadState,
} from '../shared/homeModel';
import { groupLineup } from '../shared/LineupList';
import { ROLE_FIELDS, type Role } from '../shared/fieldRegistry';

type Lineup = Parameters<typeof groupLineup>[0];
const row = (id: string, date = '2026-12-06', over: Record<string, unknown> = {}) =>
  ({ seriesId: id, eventName: `Event ${id}`, slug: `slug-${id}`, date, sessionTitle: null, ...over }) as Lineup[number];
const many = (n: number) => Array.from({ length: n }, (_, i) => row(String(i)));
const gigsOf = (rows: Lineup) => toGigs(groupLineup(rows));

describe('readState', () => {
  it.each([
    ['never asked, on its way', { data: undefined, status: 'pending', fetchStatus: 'fetching' }, 'loading'],
    ['no signal: paused, not loading for ever', { data: undefined, status: 'pending', fetchStatus: 'paused' }, 'error'],
    ['failed', { data: undefined, status: 'error', fetchStatus: 'idle' }, 'error'],
    ['answered', { data: [], status: 'success', fetchStatus: 'idle' }, 'ready'],
    ['answered, then a refresh failed', { data: [], status: 'error', fetchStatus: 'idle' }, 'ready'],
    ['answered, offline now', { data: [], status: 'success', fetchStatus: 'paused' }, 'ready'],
  ] as const)('%s', (_n, q, want) => expect(readState(q)).toBe(want));
});

describe('homeState', () => {
  const base = { blocked: null, roles: 'ready', progress: 'ready', details: 'ready', dancer: 'ready', shown: true, declined: false } as const;
  it.each([
    ['held', {}, 'ready'],
    ['signed out', { blocked: 'not_signed_in' }, 'signedOut'],
    ['no dancer profile', { blocked: 'no_profile' }, 'noProfile'],
    ['signed out wins over a failed read', { blocked: 'not_signed_in', roles: 'error' }, 'signedOut'],
    ['roles on their way', { roles: 'loading' }, 'loading'],
    ['progress on its way', { progress: 'loading', shown: false }, 'loading'],
    ['roles failed: not "not added"', { roles: 'error', shown: false }, 'error'],
    ['dancer only', { shown: false }, 'notAdded'],
    ['said no', { shown: false, declined: true }, 'saidNo'],
    ['progress failed, role held', { progress: 'error' }, 'ready'],
    ['details on their way', { details: 'loading' }, 'loading'],
    ['details failed: the rest still shows', { details: 'error' }, 'ready'],
    ['photo and city on their way', { dancer: 'loading' }, 'loading'],
    ['photo and city failed: the rest still shows', { dancer: 'error' }, 'ready'],
  ] as const)('%s', (_n, over, want) => {
    expect(homeState({ ...base, ...(over as Partial<Record<'roles', ReadState>>) })).toBe(want);
  });
});

describe('pageLiveOf: yes, no, or not known', () => {
  const both = { avatar_url: 'https://x/a.jpg', based_city_id: 'c1' };
  it.each([
    ['teacher', true, 'p', both, true],
    ['teacher', true, 'p', { ...both, avatar_url: null }, false],
    ['teacher', true, 'p', { ...both, avatar_url: '  ' }, false],
    ['teacher', true, 'p', { ...both, based_city_id: null }, false],
    ['teacher', true, 'p', {}, false],
    ['teacher', false, 'p', both, false],
    ['teacher', true, 'p', undefined, null],
    ['teacher', true, null, both, null],
    ['dj', true, 'p', {}, true],
    ['dj', true, 'p', undefined, true],
    ['dj', false, 'p', both, false],
    ['dj', true, null, both, null],
  ] as const)('%s, saved %s, person %s, %j -> %s', (role, held, person, dancer, want) => {
    expect(pageLiveOf(role, held, person, dancer)).toBe(want);
  });
});

describe('hiddenWhyOf: the hidden line names what is really missing', () => {
  const both = { avatar_url: 'https://x/a.jpg', based_city_id: 'c1' };
  it.each([
    ['teacher', true, { ...both, avatar_url: null }, 'photo'],
    ['teacher', true, { ...both, based_city_id: null }, 'photo'],
    ['teacher', false, both, 'role'],
    ['teacher', false, { ...both, avatar_url: null }, 'both'],
    ['teacher', false, { ...both, based_city_id: null }, 'both'],
    ['dj', false, both, 'role'],
    ['dj', false, {}, 'role'],
    ['dj', false, undefined, 'role'],
  ] as const)('%s, saved %s, %j -> %s', (role, held, dancer, want) => {
    expect(hiddenWhyOf(role, held, dancer)).toBe(want);
  });
});

describe('homeMeasure: role details plus photo and city', () => {
  // The one private lessons picker (flag teacherDancer) stands for four old boxes.
  const totals = { teacher: { picker: 6, old: 9 }, dj: { picker: 7, old: 7 } };
  const full = (role: Role) => Object.fromEntries(ROLE_FIELDS[role].map((f) => [f.key, f.kind === 'years' ? 3 : f.kind === 'list' ? ['x'] : f.kind === 'yesno' ? false : 'x']));
  const dancer = { avatar_url: 'https://x/a.jpg', based_city_id: 'c1' };
  describe.each(['teacher', 'dj'] as const)('%s', (role) => {
    it.each([true, false])('style picker %s: nothing, some, all', (picker) => {
      const total = totals[role][picker ? 'picker' : 'old'];
      expect(homeMeasure(role, picker, {}, {}).line).toBe('No details added yet');
      expect(homeMeasure(role, picker, undefined, undefined).filled).toBe(0);
      expect(homeMeasure(role, picker, {}, dancer)).toMatchObject({ filled: 2, total, line: `2 of ${total} details added` });
      expect(homeMeasure(role, picker, full(role), {}).filled).toBe(total - 2);
      expect(homeMeasure(role, picker, full(role), dancer)).toMatchObject({ filled: total, line: `All ${total} details added`, next: null, liveMissing: [] });
    });
  });
  it('an area the server calls Complete never reads "No details"', () => {
    expect(homeMeasure('dj', true, {}, {}, true).line).toBe('0 of 7 details added');
    expect(homeMeasure('dj', true, {}, dancer, true).line).toBe('2 of 7 details added');
  });
  it('names what go-live still needs', () => {
    expect(homeMeasure('teacher', true, {}, dancer).liveMissing).toHaveLength(1);
    expect(homeMeasure('dj', true, { dj_name: 'DJ Luna' }, dancer).liveMissing).toHaveLength(1);
    expect(homeMeasure('dj', true, {}, dancer).liveMissing).toHaveLength(2);
  });
});

describe('homeName', () => {
  it.each([
    ['dj', { dj_name: ' DJ Luna ' }, { profile_id: 'p', display_name: 'Ana' }, 'DJ Luna'],
    ['dj', { dj_name: null }, { profile_id: 'p', display_name: 'Ana' }, 'Ana'],
    ['dj', { dj_name: 'DJ Luna' }, undefined, 'DJ Luna'],
    ['teacher', { dj_name: 'DJ Luna' }, { profile_id: 'p', display_name: 'Ana' }, 'Ana'],
    ['teacher', {}, undefined, null],
  ] as const)('%s %j %j -> %s', (role, details, dancer, want) => expect(homeName(role, details, dancer)).toBe(want));
  it('a hidden surname is never in the name that gets shared', () => {
    const hidden = { profile_id: 'p', first_name: 'Ana', surname: 'Lopez', display_name: 'Ana Lopez', hide_surname_publicly: true };
    expect(homeName('teacher', {}, hidden)).toBe('Ana');
    expect(homeName('dj', {}, hidden)).toBe('Ana');
    expect(homeName('teacher', {}, { ...hidden, first_name: null })).toBeNull();
    expect(homeName('teacher', {}, { ...hidden, hide_surname_publicly: false })).toBe('Ana Lopez');
  });
  it('no name known: the page is named, no person is made up', () => {
    expect([noName('teacher'), noName('dj')]).toEqual(['Your teacher page', 'Your DJ page']);
  });
});

describe('toGigs and countDates', () => {
  it.each([0, 1, 10, 11, 100, 130])('%i events: one row each, in the order the server sent', (n) => {
    const gigs = gigsOf(many(n));
    expect(gigs.map((g) => g.id)).toEqual(many(n).map((r) => r.seriesId));
    expect(countDates(gigs)).toBe(n);
  });
  it('a weekly class with 13 dates is one row and 13 dates', () => {
    const gigs = gigsOf(Array.from({ length: 13 }, (_, i) => row('w', `2026-12-${String(i + 1).padStart(2, '0')}`)));
    expect(gigs).toHaveLength(1);
    expect(gigs[0]).toMatchObject({ day: '1', month: 'Dec', dow: 'Tue', more: 12 });
    expect(countDates(gigs)).toBe(13);
  });
  it('null slug and null session title', () => {
    const [a, b] = gigsOf([row('a', '2026-12-06', { slug: null }), row('b', '2026-12-07', { sessionTitle: 'Improvers' })]);
    expect(a).toMatchObject({ hasPage: false, session: undefined, more: 0, dow: 'Sun', day: '6' });
    expect(b).toMatchObject({ hasPage: true, session: 'Improvers' });
  });
  // The server leaves out past and cancelled dates (my_lineup_appearances_v1). The app must not hide a row again on the phone's own clock.
  it('a date the phone thinks is past is kept: the server decides', () => {
    expect(gigsOf([row('old', '2020-01-01'), row('new', '2026-12-06')]).map((g) => g.id)).toEqual(['old', 'new']);
  });
  it('the day never shifts with the clock change', () => {
    expect(gigsOf([row('x', '2027-03-28'), row('y', '2026-10-25')]).map((g) => `${g.dow} ${g.day} ${g.month}`)).toEqual(['Sun 28 Mar', 'Sun 25 Oct']);
  });
});

describe('homeMain: the one button', () => {
  const page = gigsOf([row('a')]);
  const noPage = gigsOf([row('a', '2026-12-06', { slug: null })]);
  const none: ReturnType<typeof gigsOf> = [];
  it.each([
    ['hidden page', { pageLive: false, gigs: page }, 'finish'],
    ['hidden page, line-ups on their way: no need to wait', { pageLive: false, gigs: none, gigsState: 'loading' }, 'finish'],
    ['line-ups on their way: not chosen yet', { gigs: none, gigsState: 'loading' }, 'wait'],
    ['line-ups on their way, a detail missing', { gigs: none, gigsState: 'loading', liveMissing: ['x'] }, 'wait'],
    ['line-ups on their way, page not known', { pageLive: null, gigs: none, gigsState: 'loading' }, 'wait'],
    ['line-ups failed: that is an answer', { gigs: none, gigsState: 'error' }, 'page'],
    ['hidden page, nothing else', { pageLive: false, gigs: none, liveMissing: ['x'] }, 'finish'],
    ['live, an event to share', { gigs: page }, 'tell'],
    ['live, an event to share, a detail missing', { gigs: page, liveMissing: ['x'] }, 'tell'],
    ['page not known, an event to share', { pageLive: null, gigs: page }, 'tell'],
    ['live, events without a page, a detail missing', { gigs: noPage, liveMissing: ['x'] }, 'needed'],
    ['live, no events, a detail missing', { gigs: none, liveMissing: ['x'] }, 'needed'],
    ['details failed: nothing is called missing', { gigs: none, detailsLoaded: false, liveMissing: ['x'] }, 'page'],
    ['live, no events, all there', { gigs: none }, 'page'],
    ['live, events without a page, all there', { gigs: noPage }, 'page'],
  ] as const)('%s', (_n, over, want) => {
    expect(homeMain({ pageLive: true, gigsState: 'ready', detailsLoaded: true, liveMissing: [], ...over })).toBe(want);
  });
});

