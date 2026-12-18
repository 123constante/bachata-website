/**
 * The event page "Who's going" box (owner mockup v11): every state the brief
 * names, as a table over the pure mapping whosGoingBox, fed by the shared
 * goingStateFor (unchanged for the festival hub). Plus the "You" face, the
 * names line and the grid merge.
 */
import { describe, expect, it } from 'vitest';
import { BOX_COPY, facesWithYou, namesLine, whosGoingBox, type WhosGoingFacts } from '../RsvpBlock';
import { mergeGridPeople } from '../EveryoneGrid';
import { GOING_COPY, goingStateFor, type GoingErrorCode, type GoingNightStatus, type GoingViewer } from '@/modules/going';
import type { ProfileField } from '@/lib/profileCompletion';

type Case = {
  name: string;
  viewer?: GoingViewer;
  night?: GoingNightStatus;
  going?: boolean | null;
  pending?: boolean;
  error?: GoingErrorCode | null;
  count?: number;
  more?: Partial<WhosGoingFacts>;
  expect: { num?: string | null; sub?: string | null; faces?: boolean; action?: string | null; enabled?: boolean; flat?: string | null; line?: string | null; bad?: boolean; top?: string | null; skeleton?: boolean; past?: boolean; popup?: string; words?: string };
};

const facts = (c: Case): WhosGoingFacts => {
  const viewer = c.viewer ?? { kind: 'finished' };
  const night = c.night ?? 'live';
  const count = c.count ?? 7;
  const view = goingStateFor({ viewer, night, going: c.going === undefined ? false : c.going, pending: c.pending, error: c.error ?? null, count, returnTo: '/event/x' });
  return { view, night, viewer, count, countKnown: true, peopleLoading: false, peopleError: false, mineError: false, returnTo: '/event/x', ...c.more };
};

const CASES: Case[] = [
  { name: 'signed in', expect: { num: '7', sub: 'going', faces: true, action: GOING_COPY.go, enabled: true, flat: null, line: null } },
  { name: 'going', going: true, count: 8, expect: { num: '8', faces: true, action: null, flat: BOX_COPY.youreGoing, line: null } },
  { name: 'signed out', viewer: { kind: 'signed_out' }, expect: { action: GOING_COPY.go, line: null, popup: 'auth' } },
  { name: 'guest', viewer: { kind: 'anonymous' }, expect: { action: GOING_COPY.go, line: null, popup: 'auth' } },
  { name: 'unfinished profile', viewer: { kind: 'unfinished', missing: ['based_city_id', 'avatar_url'] }, expect: { action: GOING_COPY.go, line: null, popup: 'profile', words: 'Add your city and photo to say you\u2019re going.' } },
  { name: 'no dancer profile', viewer: { kind: 'no_profile' }, expect: { action: GOING_COPY.go, line: null, popup: 'profile', words: BOX_COPY.noProfile } },
  { name: 'saving', going: true, pending: true, expect: { action: null, flat: BOX_COPY.saving } },
  { name: 'save failed (network)', error: 'network', expect: { action: GOING_COPY.go, enabled: true, line: GOING_COPY.network, bad: true } },
  { name: 'rate limited', error: 'rate_limited', expect: { action: GOING_COPY.go, enabled: true, line: GOING_COPY.rateLimited, bad: true } },
  { name: 'night not found', error: 'not_found', expect: { action: GOING_COPY.go, line: GOING_COPY.notFound, bad: true } },
  { name: 'unknown error', error: 'unknown', expect: { action: GOING_COPY.go, line: GOING_COPY.error, bad: true } },
  { name: 'couldn\u2019t check own list', going: null, more: { mineError: true }, expect: { action: GOING_COPY.go, enabled: false, line: GOING_COPY.mineLoadFailed, bad: true } },
  { name: 'loading (people)', more: { peopleLoading: true }, expect: { skeleton: true, action: null } },
  { name: 'loading (viewer)', viewer: { kind: 'loading' }, expect: { skeleton: true } },
  { name: 'list load failed: I\u2019m going stays usable', more: { peopleError: true, countKnown: false }, expect: { top: GOING_COPY.peopleLoadFailed, num: null, faces: false, action: GOING_COPY.go, enabled: true, line: null } },
  { name: 'ended', night: 'ended', expect: { past: true, num: '7', sub: 'went', faces: true, action: null, line: GOING_COPY.ended, bad: false } },
  { name: 'ended, nobody', night: 'ended', count: 0, expect: { past: true, num: null, sub: BOX_COPY.nobodyWent, line: GOING_COPY.ended } },
  { name: 'ended and went', night: 'ended', going: true, expect: { past: true, action: null, flat: BOX_COPY.youWent, line: null } },
  { name: 'cancelled', night: 'cancelled', expect: { num: '7', sub: BOX_COPY.hadSaid, faces: false, action: null, line: GOING_COPY.cancelled, bad: true } },
  { name: 'cancelled, nobody', night: 'cancelled', count: 0, expect: { num: null, sub: null, line: GOING_COPY.cancelled } },
  { name: 'cancelled and going: flat label', night: 'cancelled', going: true, expect: { action: null, flat: BOX_COPY.youreGoing } },
  { name: 'paused (no names now)', night: 'not_live', expect: { action: null, line: GOING_COPY.notLive, bad: false } },
  { name: 'paused and going: flat label', night: 'not_live', going: true, expect: { action: null, flat: BOX_COPY.youreGoing } },
  { name: 'nobody yet', count: 0, expect: { num: '1st', sub: BOX_COPY.willItBeYou, faces: false, action: GOING_COPY.go, line: null } },
  { name: 'refused as ended folds to "Who went"', error: 'night_ended', expect: { past: true, action: null, line: GOING_COPY.ended } },
];

describe('whosGoingBox x every state', () => {
  it.each(CASES)('$name', (c) => {
    const b = whosGoingBox(facts(c));
    const e = c.expect;
    if ('num' in e) expect(b.num).toBe(e.num);
    if ('sub' in e) expect(b.sub).toBe(e.sub);
    if ('faces' in e) expect(b.faces).toBe(e.faces);
    if ('action' in e) expect(b.action?.label ?? null).toBe(e.action);
    if ('enabled' in e) expect(b.action?.kind === 'go' && b.action.enabled).toBe(e.enabled);
    if ('flat' in e) expect(b.flat).toBe(e.flat);
    if ('line' in e) expect(b.line?.text ?? null).toBe(e.line);
    if ('bad' in e) expect(b.line?.bad).toBe(e.bad);
    if ('top' in e) expect(b.topLine?.text ?? null).toBe(e.top);
    if ('popup' in e) expect(b.action?.kind === 'ask' && b.action.popup).toBe(e.popup);
    if ('words' in e) expect(b.action?.kind === 'ask' && b.action.popup === 'profile' && b.action.words).toBe(e.words);
    if ('skeleton' in e) expect(b.skeleton).toBe(e.skeleton);
    if ('past' in e) expect(b.past).toBe(e.past);
  });

  it('never offers an untick: no state where going=true has a button', () => {
    for (const c of CASES) {
      const f = facts(c);
      if (!f.view.going) continue;
      expect(whosGoingBox(f).action, c.name).toBeNull();
    }
  });

  // Review blocker (PR #3486): a FINISHED (or not-yet-known) viewer refused by the server as
  // profile_incomplete has a profile, so never the no-profile words; the general finish words instead.
  it.each([{ kind: 'finished' }, { kind: 'unknown' }] as GoingViewer[])('$kind viewer + profile_incomplete refusal: finish words, not no-profile', (viewer) => {
    const b = whosGoingBox(facts({ name: '', viewer, error: 'profile_incomplete', expect: {} }));
    expect(b.action?.kind === 'ask' && b.action.popup).toBe('profile');
    const a = b.action?.kind === 'ask' && b.action.popup === 'profile' ? b.action : null;
    expect(a?.words).toBe(GOING_COPY.unfinishedGeneral);
    expect(a?.words).not.toBe(BOX_COPY.noProfile);
    expect(a?.button).toBe(GOING_COPY.finishLink);
  });

  // Every one- and two-field gap: the pop-up names exactly the missing fields, never a fixed "city and photo".
  const LABEL: Record<ProfileField, string> = { first_name: 'first name', based_city_id: 'city', dance_role: 'dance role', avatar_url: 'photo' };
  const FIELDS = Object.keys(LABEL) as ProfileField[];
  const GAPS: ProfileField[][] = [...FIELDS.map((a) => [a]), ...FIELDS.flatMap((a, i) => FIELDS.slice(i + 1).map((b) => [a, b]))];
  it.each(GAPS.map((missing) => ({ missing, name: missing.join(' + ') })))('unfinished profile, missing $name: words name exactly those fields', ({ missing }) => {
    const b = whosGoingBox(facts({ name: '', viewer: { kind: 'unfinished', missing }, expect: {} }));
    const words = b.action?.kind === 'ask' && b.action.popup === 'profile' ? b.action.words : '';
    const m = /^Add your (.+) to say you\u2019re going\.$/.exec(words);
    expect(m, words).not.toBeNull();
    expect(m![1].split(/, | and /).sort()).toEqual(missing.map((f) => LABEL[f]).sort());
  });

  it('"Set up my profile" goes where the setup card goes (finish-profile with the way back)', () => {
    const b = whosGoingBox(facts({ name: '', viewer: { kind: 'no_profile' }, expect: {} }));
    expect(b.action).toMatchObject({ kind: 'ask', popup: 'profile', button: 'Set up my profile' });
    expect(b.action && 'to' in b.action && b.action.to).toContain(encodeURIComponent('/event/x'));
  });
});

const P = (id: string | null, name: string, photo: string | null = null) => ({ dancer_profile_id: id, first_name: name, photo_url: photo });

describe('faces and names', () => {
  it('own face first as "You", own row removed by profile id, own photo kept', () => {
    const f = facesWithYou([P('a', 'Ana'), P('me', 'Rick', 'p.jpg'), P('b', 'Leo')], { id: 'me', firstName: 'Rick' }, true);
    expect(f.map((p) => (p.you ? 'You' : p.first_name))).toEqual(['You', 'Ana', 'Leo']);
    expect(f[0].photo_url).toBe('p.jpg');
  });
  it('hidden page (no id): own row removed by first name', () => {
    const f = facesWithYou([P(null, 'Rick'), P('a', 'Ana')], { id: 'me', firstName: 'Rick' }, true);
    expect(f.map((p) => (p.you ? 'You' : p.first_name))).toEqual(['You', 'Ana']);
  });
  it('not counted (no You face) leaves the list as it is', () => {
    expect(facesWithYou([P('a', 'Ana')], null, false).some((p) => p.you)).toBe(false);
  });
  it.each([
    [['Ana'], 1, 'Ana'],
    [['Ana', 'Leo'], 2, 'Ana and Leo'],
    [['Ana', 'Leo', 'Mia'], 3, 'Ana, Leo and 1 other'],
    [['Ana', 'Leo', 'Mia'], 23, 'Ana, Leo and 21 others'],
  ])('%j of %i -> %s', (names, total, line) => {
    expect(namesLine(names.map((n) => P(n, n)), total)).toBe(line);
  });
  it('You leads the names line', () => {
    expect(namesLine(facesWithYou([P('a', 'Ana'), P('b', 'Leo')], { id: 'me', firstName: 'R' }, true), 3)).toBe('You, Ana and 1 other');
  });
});

describe('everyone grid merge', () => {
  const shown = facesWithYou([P('a', 'Ana')], { id: 'me', firstName: 'Rick' }, true);
  it('names already loaded first, the 200-row read appended without repeats or the own row', () => {
    const m = mergeGridPeople(shown, [P('a', 'Ana'), P('me', 'Rick'), P('b', 'Leo'), P(null, 'Kai')], { id: 'me', firstName: 'Rick' });
    expect(m.map((p) => (p.you ? 'You' : p.first_name))).toEqual(['You', 'Ana', 'Leo', 'Kai']);
  });
  it('a failed read keeps the names it has', () => {
    expect(mergeGridPeople(shown, undefined, null)).toEqual(shown);
  });
});
