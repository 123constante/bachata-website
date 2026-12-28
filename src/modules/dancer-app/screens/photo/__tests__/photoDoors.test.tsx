// @vitest-environment jsdom
/**
 * Every door to finishing a profile, journeys J1 to J6 (docs/briefs/FEATURE-photo-nudge.md, decision 1). A dancer missing ONLY
 * the photo gets the photo screen from each of them, never the questions; a dancer missing more gets today's page.
 * A new door belongs in DOORS.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('../../../shell/gigPosterFlag', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), GIG_POSTER_ENABLED: true }));
vi.mock('../../home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));
// Nothing but the basics is missing: the ticket box's own read says no musts.
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async () => ({ data: { profile_id: 'p1', missing: [], values: {}, not_saved: [] }, error: null }) }));
vi.mock('../../../shell/bellFlag', () => ({ DANCER_BELL_ENABLED: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  const on = ['publicTicketing', 'dancerSignupPoster', 'eventSignupQuestions', 'signinHint'];
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (on.includes(k as string) ? true : t[k as string]) }) };
});
vi.mock('../../tickets/useTicketCard', () => ({ useTicketCard: () => ({ view: { kind: 'none' }, retry: () => undefined }) }));
vi.mock('@/hooks/useSeriesLevelRating', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useSeriesLevelRating: () => ({ summary: { my_level: null }, canRate: true, rate: async () => undefined, isRating: false, profileIncomplete: true }),
}));

import { oldDancerHomeRedirect, profileSides, sendsUnfinishedBack, signInLanding, switcherItems, type OldDancerHomeFacts, type SidesFacts } from '@/lib/accountRouting';
import { AREA_PATHS } from '@/lib/areaPaths';
import { photoDoorHref, publicPhotoDoor } from '@/lib/authRouting';
import { finishProfileHref, ratingGate, type ProfileField } from '@/lib/profileCompletion';
import { goingStateFor } from '@/modules/going/goingState';
import { clearPersonScopedStorage } from '@/lib/personScopedStorage';
import { sheetCards } from '@/components/account/profiles/switchR4Model';
import { DANCER_SHAPES } from '../../../api/fixtures';
import { createFakeBackend } from '../../../api/fakeBackend';
import { renderInShell, resetShell, type RenderInShellOptions } from '../../../shell/renderInShell';
import { ProfileSheetProvider } from '../../../shell/profileSheet';
import { LevelVote } from '../../nights/LevelVote';
import { RatePanel } from '../../nights/RatePanel';

// The first mount imports the lazy screens cold.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 20_000 });

type Lacks = 'photo' | 'more';
const SHAPE = { photo: 'noPhoto', more: 'nameCityOnly' } as const;
const FIELDS: Record<Lacks, ProfileField[]> = { photo: ['avatar_url'], more: ['dance_role', 'avatar_url'] };

const mount = (lacks: Lacks, path: string, o: Partial<RenderInShellOptions> = {}) =>
  renderInShell({ path, backend: createFakeBackend({ shape: SHAPE[lacks] } as never), ...o });
/** An old-site page: where the redirect on top of it lands. */
const lands = async (lacks: Lacks, path: string, o: Partial<RenderInShellOptions> = {}) => {
  const r = mount(lacks, path, o);
  await waitFor(() => expect(r.location()).not.toBe(path));
  return r.location();
};
const hrefOf = (el: Element | null) => el?.getAttribute('href') ?? null;
const inSheet = (lacks: Lacks, node: JSX.Element) =>
  render(
    <MemoryRouter initialEntries={['/app/nights']}>
      <ProfileSheetProvider incomplete viewOnly={false} person={DANCER_SHAPES[SHAPE[lacks]].profile}>{node}</ProfileSheetProvider>
    </MemoryRouter>,
  );
const sides = (over: Partial<SidesFacts> = {}): SidesFacts => ({ organisers: [], dancer: 'incomplete', areaAllowed: true, photoOnly: true, ...over });
const sideList = (f: SidesFacts) => { const s = profileSides(f); return s.status === 'ready' ? s.sides : []; };

const DOORS: ReadonlyArray<[string, (lacks: Lacks) => Promise<string | null>]> = [
  ['J1 Home', async (l) => {
    mount(l, '/app/home');
    await screen.findByTestId('poster-home-plain');
    return hrefOf(screen.queryByTestId('photo-nudge-add')) ?? 'no card';
  }],
  ['J2 and J3 event pop-up and card', async (l) => (l === 'photo' ? photoDoorHref('https://salsa.bachatacalendar.co.uk/') : finishProfileHref('/'))],
  ['J4 Tickets', async (l) => {
    const r = mount(l, '/app/tickets');
    if (l === 'photo') return hrefOf(await screen.findByTestId('photo-nudge-add'));
    fireEvent.click(await screen.findByTestId('tickets-profile-start'));
    return r.location();
  }],
  ['J5 a locked tab', async (l) => {
    mount(l, '/app/home');
    await waitFor(() => expect(screen.getByTestId('dancer-app-tab-nights').getAttribute('data-locked')).toBe('true'));
    fireEvent.click(screen.getByTestId('dancer-app-tab-nights'));
    return hrefOf(screen.queryByTestId('photo-sheet')?.querySelector('a') ?? null) ?? 'the "What are you?" sheet';
  }],
  ['J6 site Profile link', (l) => lands(l, '/account')],
  ['J6 old account home', (l) => lands(l, '/account/dancer')],
  ['J6 finish-profile link', (l) => lands(l, '/finish-profile')],
  ['J6 finish-profile from an organiser page', (l) => lands(l, `/finish-profile?returnTo=${encodeURIComponent('/account/o')}`, { organisers: 1 })],
  ['J6 festival tiles', async (l) => goingStateFor({ viewer: { kind: 'unfinished', missing: FIELDS[l], areaAllowed: true }, night: 'live', going: false, returnTo: '/festival/x' }).link?.to ?? null],
  ['J6 rating card on an event page', async (l) => ratingGate({ status: 'incomplete', missing: FIELDS[l], profileId: 'p1' }, '/event/x#rate', true).href],
  ['J6 Switch sheet', async (l) => switcherItems(sideList(sides({ photoOnly: l === 'photo' })), { area: 'teacher' })[0].to],
  ['J6 Switch sheet, second look', async (l) => sheetCards(sideList(sides({ photoOnly: l === 'photo' })), undefined, { area: 'teacher' })[0].to],
  ['J6 rating link on a past night', async (l) => { inSheet(l, <LevelVote seriesId="s1" profileComplete={false} />); return hrefOf(screen.getByText('Finish my profile')); }],
  ['J6 rating link in the one-question panel', async (l) => {
    const none = async () => undefined;
    inSheet(l, <RatePanel rows={[{ id: 'a', name: 'Alpha' }]} mine={{}} rowState={{ a: { saving: false, msg: 'held' } }} tap={none} weeks={4} showMore={none} more="idle" />);
    return hrefOf(screen.getByText('Finish my profile'));
  }],
  // The third rating link (RateList) is walked in screens/__tests__/dancerRateList.test.tsx.
];

beforeEach(() => clearPersonScopedStorage());
afterEach(() => { cleanup(); resetShell(); });

describe('every door, J1 to J6', () => {
  it.each(DOORS)('%s: only the photo missing = the photo screen', async (_n, href) => {
    expect(await href('photo')).toMatch(/^\/app\/me\/photo\?return=/);
  });
  it.each(DOORS)('%s: more missing = today', async (_n, href) => {
    expect(await href('more')).not.toContain('/app/me/photo');
  });
});

describe('where the old-site doors lead back to', () => {
  const facts = (over: Partial<OldDancerHomeFacts>): OldDancerHomeFacts =>
    ({ view: 'finish', allowed: true, legacyParams: false, organiserCount: 0, openRequestCount: 0, profile: 'incomplete', photoOnly: true, ...over });
  const parts = (href: string | null) => { const q = new URLSearchParams((href ?? '').split('?')[1]); return [q.get('return'), q.get('back') ?? q.get('return')]; };
  it.each([
    [null, '/app/home', '/app/home'],
    ['/privacy', '/privacy', '/privacy'],
    ['/account/my-tickets', '/account/my-tickets', '/account/my-tickets'],
    ['/account/o', '/account/o', '/app/home'],
    ['/account/dancer', '/account/dancer', '/app/home'],
    ['/app/nights', '/app/nights', '/app/home'],
    ['/app/welcome', '/app/home', '/app/home'],
    ['//evil.example', '/app/home', '/app/home'],
  ])('/finish-profile naming %s: saved goes to %s, Back to %s', (returnTo, after, back) => {
    for (const poster of [true, false]) expect(parts(oldDancerHomeRedirect(facts({ returnTo, poster })))).toEqual([after, back]);
  });
  it.each([
    ['an organiser', { view: 'resolve', organiserCount: 1 }],
    ['an open organiser request', { view: 'resolve', openRequestCount: 1 }],
    ['the organiser read still loading', { view: 'resolve', organiserCount: undefined }],
    ['the profile still loading', { profile: 'loading' }],
    ['no profile, or an archived one', { profile: 'no_profile' }],
    ['dancer area closed', { allowed: false }],
  ] as const)('%s: stays on today\u2019s page', (_n, over) => {
    expect(oldDancerHomeRedirect(facts(over as Partial<OldDancerHomeFacts>))).toBeNull();
  });
  it('the profile check still loading: today\u2019s page, no hop', async () => {
    const r = mount('photo', '/account', { profileGate: 'loading' });
    await new Promise((done) => setTimeout(done, 50));
    expect(r.location()).toBe('/account');
  });
  it('signed out: today\u2019s page', async () => {
    const r = mount('photo', '/finish-profile', { auth: 'signed-out' });
    await new Promise((done) => setTimeout(done, 50));
    expect(r.location()).toBe('/finish-profile');
  });
});

describe('Switch sheet: its own link only', () => {
  it('signing in keeps today\u2019s rule', () => {
    expect(signInLanding(sides(), null)).toEqual({ kind: 'go', to: '/app/welcome' });
  });
  it('Back returns to the page the sheet was open on', () => {
    expect(switcherItems(sideList(sides({ here: '/account/t' })), { area: 'teacher' })[0].to).toBe('/app/me/photo?return=%2Fapp%2Fhome&back=%2Faccount%2Ft');
    expect(switcherItems(sideList(sides({ here: '/account/o' })), { area: 'teacher' })[0].to).toBe('/app/me/photo?return=%2Fapp%2Fhome');
  });
  it('dancer area closed: today\u2019s dancer home', () => {
    expect(switcherItems(sideList(sides({ areaAllowed: false })), { area: 'teacher' })[0].to).toBe('/account/dancer');
  });
});

describe('public pages', () => {
  const at = (origin: string) => vi.stubGlobal('location', { ...window.location, origin });
  afterEach(() => { vi.unstubAllGlobals(); });
  it('on an event\u2019s own address: back over the bridge to that event', () => {
    at('https://salsa.bachatacalendar.co.uk');
    expect(new URLSearchParams(publicPhotoDoor('/?d=1#rate', true)!.split('?')[1]).get('return')).toBe(`/event-return?to=${encodeURIComponent('https://salsa.bachatacalendar.co.uk/?d=1')}`);
  });
  it('on www: the plain path; an unsafe one is Home', () => {
    at('https://www.bachatacalendar.co.uk');
    expect(publicPhotoDoor('/festival/x', false)).toBeNull(); // dancer area closed
    expect(publicPhotoDoor('/festival/x', true)).toBe('/app/me/photo?return=%2Ffestival%2Fx');
    expect(publicPhotoDoor('//evil.example', true)).toBe('/app/me/photo?return=%2Fapp%2Fhome');
  });
});

it('pages that send an unfinished dancer straight back', () => {
  for (const p of ['/account', '/account/', '/Account/Dancer', '/account/continue', '/account/o?o=1', '/app/welcome', '/finish-profile', '/%61ccount', '/%zz']) expect(sendsUnfinishedBack(p), p).toBe(true);
  for (const p of ['/', '/app/home', '/app/tickets', '/account/my-tickets', '/event-return?to=x', ...Object.values(AREA_PATHS), `${AREA_PATHS.dj}/gigs`]) expect(sendsUnfinishedBack(p), p).toBe(false);
});
