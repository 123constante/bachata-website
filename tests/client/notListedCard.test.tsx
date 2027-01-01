// @vitest-environment jsdom
/** Dancers page: who sees the "not on this page yet" card, the one-time "Saved" line, and the short way through /app/welcome. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
type Row = Record<string, unknown> | null;
const db = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null, rowFails: false, persona: 'me' as string | null, complete: false as boolean | 'fail' | 'pending',
  held: ['dancer'] as string[], picked: [] as string[], pages: 0, listed: [] as unknown[], listReads: 0, musts: [] as string[], listFails: false,
}));

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (orig) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(orig));
vi.mock('@/lib/analytics', async (orig) => ({ ...(await orig<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/contexts/CityContext', async (orig) => ({ ...(await orig<object>()), useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => {
    if (fn === 'get_dancers_directory_v1') { db.listReads += 1; return { data: { dancers: db.listed, plans: { tonight: { count: 0, ids: null }, festival: null } }, error: null }; }
    if (fn === '_my_dancer_profile_id_v1') return { data: db.persona, error: null };
    if (fn === 'profile_complete_v1') {
      if (db.complete === 'pending') return new Promise(() => {});
      return db.complete === 'fail' ? { data: null, error: { message: 'Failed to fetch' } } : { data: db.complete, error: null };
    }
    if (fn === 'get_public_person_roles_v1') return { data: db.held, error: null };
    if (fn === 'my_role_intent_v1') return { data: { roles: db.picked }, error: null };
    if (fn === 'my_profile_missing_v2') return db.listFails ? { data: null, error: { message: 'Failed to fetch' } } : { data: { missing: db.musts, values: {} }, error: null };
    if (fn === 'my_profile_finish_save_v2') { db.musts = []; return { data: { missing: [], values: {} }, error: null }; }
    if (fn === 'organiser_home_v1') return { data: { organisers: Array.from({ length: db.pages }, (_, i) => ({ id: `o${i}` })) }, error: null };
    return { data: null, error: null };
  },
}));
vi.mock('@/integrations/supabase/client', () => {
  const from = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'or', 'order', 'limit', 'in']) q[m] = () => q;
    q.maybeSingle = async () => (db.rowFails ? { data: null, error: { message: 'Failed to fetch' } } : { data: db.row, error: null });
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: table === 'cities' ? [{ id: 'c1', name: 'London', slug: 'london-gb' }] : [], error: null }).then(ok);
    return q;
  };
  const rpc = async () => ({ data: [], error: null });
  return { supabase: { from, rpc } };
});
vi.mock('@/integrations/supabase/getSupabase', async () => ({ getSupabase: async () => (await import('@/integrations/supabase/client')).supabase }));

import Dancers from '@/pages/Dancers';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { asksRequiredOnly, bannerModel, markFixingFromCard } from '@/lib/profileCompletion';
import { resolvePublicName } from '@/lib/publicName';

const FULL = { first_name: 'Dana', based_city_id: 'c1', dance_role: 'Follower', avatar_url: 'a.jpg', is_active: true, archived_at: null };
const LISTED = { id: 'me', first_name: 'Dana', avatar_url: 'a.jpg', nationality: null, city_id: 'c1', city_name: 'London', city_active: true, dance_role: 'Follower', favorite_styles: [], languages: [], joined_at: '2026-01-01T00:00:00Z' };
const SIGN_UP = 'Create your free profile';

const open = async (over: Partial<typeof db> & { row?: Row } = {}, user: { id: string; is_anonymous?: boolean } | null = { id: 'u1' }) => {
  Object.assign(db, over);
  setTestUser(user);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dancers']}><Routes><Route path="/dancers" element={<Dancers />} /><Route path="*" element={<p>left</p>} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.queryByLabelText('Loading the dancers')).toBeNull());
  await new Promise((r) => setTimeout(r, 40));
};

beforeEach(() => {
  Object.assign(db, { row: { ...FULL }, rowFails: false, persona: 'me', complete: false, held: ['dancer'], picked: [], pages: 0, listed: [{ ...LISTED, id: 'other', first_name: 'Other' }], listReads: 0 });
});
afterEach(async () => {
  cleanup();
  resetShell();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe('the card', () => {
  it('names what is missing, with a count and one button back here', async () => {
    await open({ row: { ...FULL, based_city_id: null, avatar_url: '' } });
    const card = screen.getByTestId('not-listed-card');
    expect(card.textContent).toContain('You are not on this page yet');
    expect(card.textContent).toContain('2/4');
    expect([...card.querySelectorAll('li')].map((li) => li.dataset.todo)).toEqual(['false', 'true', 'false', 'true']);
    const go = screen.getByTestId('not-listed-finish');
    expect(go.textContent).toBe('Finish my profile');
    expect(go.getAttribute('href')).toBe('/finish-profile?returnTo=%2Fdancers');
    expect(screen.queryByText(SIGN_UP)).toBeNull();
  });
  it('only a short name: says so, and the button fixes it', async () => {
    await open({ row: { ...FULL, first_name: 'D' } });
    expect(screen.getByTestId('not-listed-card').textContent).toContain('Your first name is too short');
    expect(screen.getByTestId('not-listed-finish').textContent).toBe('Fix my name');
  });
});

// The page asks for a sign-up lower down (the You? tile), so nothing stands here for these.
describe('no card and no line', () => {
  const unfinished = { row: { ...FULL, avatar_url: null } };
  it.each<[string, Parameters<typeof open>]>([
    ['signed out', [unfinished, null]],
    ['anonymous session', [unfinished, { id: 'u1', is_anonymous: true }]],
    ['no dancer profile row', [{ persona: null, row: null }]],
    ['teacher', [{ ...unfinished, held: ['teacher', 'dancer'] }]],
    ['DJ', [{ ...unfinished, held: ['dj'] }]],
    ['picked organiser at sign-up', [{ ...unfinished, picked: ['dancer', 'organiser'] }]],
    ['runs an organiser page', [{ ...unfinished, pages: 1 }]],
    ['still loading', [{ ...unfinished, complete: 'pending' }]],
    ['no signal', [{ ...unfinished, complete: 'fail' }]],
    ['profile read failed', [{ ...unfinished, rowFails: true }]],
    ['hidden by the person', [{ row: { ...FULL, avatar_url: null, is_active: false } }]],
    ['finished, but the server does not list them', [{ complete: true }]],
  ])('%s', async (_l, args) => {
    await open(...args);
    expect(screen.queryByTestId('not-listed-card')).toBeNull();
    expect(screen.queryByTestId('listed-line')).toBeNull();
    expect(screen.getByText('Other', { selector: '.cm-nm' })).toBeTruthy();
  });
  it('on the page: the quiet line, even with an answer still missing', async () => {
    for (const complete of [true, false]) {
      await open({ complete, listed: [LISTED], row: { ...FULL, dance_role: null } });
      expect((await screen.findByTestId('listed-line')).textContent).toContain('You are on this page, Dana.');
      expect(screen.queryByTestId('not-listed-card')).toBeNull();
      cleanup();
    }
  });
  it('archived own profile: Message us, no card and no sign-up link', async () => {
    await open({ persona: null, row: { ...FULL, archived_at: '2026-12-01' } });
    expect(screen.queryByTestId('not-listed-card')).toBeNull();
    expect(screen.queryByText(SIGN_UP)).toBeNull();
    expect(screen.getByText('Message us on WhatsApp').getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
  });
});

describe('after a save from the card', () => {
  it('tap, save, back: the list is read again and "Saved" shows once', async () => {
    await open({ row: { ...FULL, first_name: 'D' } });
    fireEvent.click(screen.getByTestId('not-listed-finish'));
    cleanup();
    await open({ row: { ...FULL }, complete: true, listed: [LISTED] });
    expect((await screen.findByTestId('listed-line')).textContent).toContain('Saved. You are on this page now, Dana.');
    expect(screen.queryByTestId('not-listed-card')).toBeNull();
    cleanup();
    await open({ row: { ...FULL }, complete: true, listed: [LISTED] });
    expect((await screen.findByTestId('listed-line')).textContent).toContain('You are on this page, Dana.');
  });
  it('a cached list is refetched, not trusted', async () => {
    markFixingFromCard('u1');
    db.listed = [];
    setTestUser({ id: 'u1' });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['dancers-directory-cities'], [{ id: 'c1', name: 'London', slug: 'london-gb' }]);
    client.setQueryData(['dancers-directory', 'c1', 'u1'], { dancers: [{ id: 'me', firstName: 'Dana', photo: null, cityId: 'c1', cityName: 'London', cityActive: true, role: null, styles: [], languages: [], joinedAt: null }], tonight: { count: 0, ids: [] }, festival: null });
    db.complete = true;
    render(<QueryClientProvider client={client}><MemoryRouter><Dancers /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(db.listReads).toBe(1));
    await new Promise((r) => setTimeout(r, 40));
    expect(screen.queryByTestId('listed-line')).toBeNull();
  });
  it('another account\u2019s tap never says Saved', async () => {
    markFixingFromCard('someone-else');
    await open({ complete: true, listed: [LISTED] });
    expect(screen.getByTestId('listed-line').textContent).not.toContain('Saved');
  });
});

it('the reminder banner is off on /dancers only', () => {
  const c = { status: 'incomplete' as const, missing: ['avatar_url' as const], profileId: 'me' };
  expect(bannerModel(c, { dismissed: false, pathname: '/dancers' })).toBeNull();
  expect(bannerModel(c, { dismissed: false, pathname: '/dancers/ana' })).not.toBeNull();
});

describe('finishing for the Dancers page', () => {
  const WELCOME = '/app/welcome?returnTo=%2Fdancers';
  const start = (profile: Parameters<typeof makeProfile>[0], path = WELCOME) =>
    renderInShell({ path, auth: { id: 'u1' }, backend: { profile: makeProfile({ buyer_roles: [], favorite_styles: [], dance_started_year: null, ...profile }) } });
  beforeEach(() => { db.musts = []; db.listFails = false; });
  const DONE = { first_name: 'Dana', based_city_id: CITY_LONDON.id, dance_role: 'Follower' as const, avatar_url: 'https://x.test/a.jpg' };

  it('a short name with no roles picked: asks the name only, then /dancers', async () => {
    const r = start({ ...DONE, first_name: 'D' });
    await screen.findByTestId('onboarding-name');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Dana' } });
    fireEvent.click(document.querySelector('[data-testid="onboarding-continue"]') as HTMLElement);
    await waitFor(() => expect(r.location()).toBe('/dancers'), { timeout: 3000 });
  });
  it('two missing: one after the other, then /dancers', async () => {
    const r = start({ ...DONE, first_name: null, dance_role: null });
    await screen.findByTestId('onboarding-name');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Dana' } });
    fireEvent.click(document.querySelector('[data-testid="onboarding-continue"]') as HTMLElement);
    await screen.findByTestId('onboarding-lead');
    fireEvent.click(document.querySelector('[data-testid^="poster-lead-"]') as HTMLElement);
    fireEvent.click(document.querySelector('[data-testid="onboarding-continue"]') as HTMLElement);
    await waitFor(() => expect(r.location()).toBe('/dancers'), { timeout: 3000 });
  });
  it('nothing missing: straight back', async () => {
    const r = start(DONE);
    await waitFor(() => expect(r.location()).toBe('/dancers'), { timeout: 3000 });
  });
  it('any other way in is the whole join, with its counter', async () => {
    start({ ...DONE, first_name: null }, '/app/welcome');
    await screen.findByTestId('onboarding-name', undefined, { timeout: 3000 });
    expect(screen.getByTestId('poster-step').textContent).toBe('1 of 4');
  });
  it('a must-answer question left: asked too, never one to skip, then /dancers', async () => {
    db.musts = ['partner'];
    const r = start(DONE);
    fireEvent.click(await screen.findByTestId('poster-partner-no', undefined, { timeout: 3000 }));
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await waitFor(() => expect(r.location()).toBe('/dancers'), { timeout: 3000 });
  });
  it('the list could not be read: says so, and Try again asks it', async () => {
    db.listFails = true;
    db.musts = ['partner'];
    const r = start(DONE);
    await screen.findByTestId('onboarding-questions-error', undefined, { timeout: 3000 });
    expect(r.location()).toBe(WELCOME);
    db.listFails = false;
    fireEvent.click(screen.getByTestId('onboarding-questions-retry'));
    expect(await screen.findByTestId('poster-partner-no', undefined, { timeout: 3000 })).toBeTruthy();
  });
  it('a brand-new sign-up from /dancers keeps every question, unless they tapped the card', () => {
    const user = { id: 'u1', created_at: new Date().toISOString() };
    expect(asksRequiredOnly('/dancers', user)).toBe(false);
    markFixingFromCard('u1');
    expect(asksRequiredOnly('/dancers', user)).toBe(true);
    expect(asksRequiredOnly('/dancers', { id: 'u2', created_at: '2026-01-01T00:00:00Z' })).toBe(true);
    expect(asksRequiredOnly('/dancers/ana', { id: 'u2' })).toBe(false);
  });
});

describe('/finish-profile?returnTo=/dancers, for a dancer the dancer area is closed to', () => {
  const finish = async () => {
    setTestUser({ id: 'u1' });
    const { FinishProfileScreen } = await import('@/pages/FinishProfile');
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/finish-profile?returnTo=%2Fdancers']}><Routes><Route path="/finish-profile" element={<FinishProfileScreen />} /><Route path="/dancers" element={<p>the dancers page</p>} /></Routes></MemoryRouter>
      </QueryClientProvider>,
    );
  };
  it('asks only what is missing', async () => {
    db.row = { ...FULL, first_name: 'D' };
    await finish();
    expect(await screen.findByText('Type your full first name')).toBeTruthy();
    expect(screen.queryByText('Your city')).toBeNull();
    expect(screen.queryByText('Photo')).toBeNull();
  });
  it('nothing missing: straight back, no more questions', async () => {
    db.complete = true;
    await finish();
    expect(await screen.findByText('the dancers page')).toBeTruthy();
  });
});

describe('blank first name, hidden surname', () => {
  it.each(['display_name', 'public_name', 'name', 'surname'])('never the surname from %s', (field) => {
    expect(resolvePublicName({ id: 'x', first_name: ' ', [field]: 'Lopez', hide_surname_publicly: true })).toBeNull();
  });
  it('a stage name and a real first name still show', () => {
    expect(resolvePublicName({ first_name: '', dj_name: 'DJ Sol', display_name: 'Lopez', hide_surname_publicly: true })).toBe('DJ Sol');
    expect(resolvePublicName({ first_name: 'Ana', display_name: 'Ana', hide_surname_publicly: true })).toBe('Ana');
  });
  it('the home strip shows no letter of it', async () => {
    vi.resetModules();
    vi.doMock('@/lib/publicDancerNames', () => ({ withPublicNames: async () => [{ id: 'x', first_name: '', surname: 'Lopez', avatar_url: null }] }));
    const { CommunitySpotlight } = await import('@/components/CommunitySpotlight');
    const { container } = render(<CommunitySpotlight />);
    await waitFor(() => expect(container.querySelector('.bg-green-100')).toBeTruthy());
    expect(container.querySelector('.bg-green-100')?.textContent).toBe('?');
    expect(container.innerHTML).not.toContain('Lopez');
  });
});
