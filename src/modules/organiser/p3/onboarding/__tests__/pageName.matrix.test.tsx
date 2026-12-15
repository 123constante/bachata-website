// @vitest-environment jsdom
/**
 * S1-W2: the Review row org_name (switch organiser_new_rules ON) and its Page name step; the manager reason on
 * Review; "No page yet" when the status has no row for the page; pageApi's status read never guesses the switch.
 * Shapes from prod (2026-12-10, counts only): 48 manager seats / 28 owner seats, 2 member rows with no page row,
 * every page live, longest name 34 letters, the switch OFF.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
vi.mock('@/modules/organiser/wizard/wizardCountries', () => ({ wizardCountries: () => Promise.resolve([]) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'sam@example.com' } }) }));
vi.mock('@/components/account/profiles/signOutToHome', () => ({ SIGN_OUT_FAILED: 'failed', useSignOutToHome: () => ({ signOutToHome: vi.fn(async () => 'ok'), busy: false }) }));
const home = vi.hoisted(() => ({ data: undefined as undefined | { organisers: { id: string; role?: string }[] }, isPending: false }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: home.data, isPending: home.isPending, isError: false, refetch: vi.fn() }) }));

import OnboardingFlow from '../OnboardingFlow';
import { REAL_PAGE_READS, type GoLiveApi, type PageReads, type PageWrites } from '../pageApi';
import type { PersonReads, PersonWrites } from '../personApi';
import { NAME_MAX, NOT_OWNER_LIVE, REVIEW_ROWS, pageRowExit, pageRowPath, reviewRow, reviewStatusFrom } from '../pageModel';

const ELLIPSIS = String.fromCharCode(0x2026);
const PAGE = { name: 'Leeds Nights', city: 'Leeds', socials: null, instagram: 'leedsnights', website: '', organisation_category: 'Promoter', avatar_url: 'https://img/l.png' };
const PERSON_READS: PersonReads = {
  dancer: async () => ({ first_name: 'Sam', avatar_url: 'https://img/a.jpg', dance_role: 'Follower', nationality: 'GB', languages: ['English'] }),
  intent: async () => ({ roles: [], declined: ['teacher'] }) as never,
  teacher: async () => ({ teaching_styles: [], years_teaching: null }) as never,
  organiser: async () => ({ id: 'o1', name: 'Leeds Nights', bio: '', category: 'Promoter', city: 'Leeds' }),
};
function Where() {
  const l = useLocation();
  return <span data-testid="where">{l.pathname}</span>;
}

type Mount = {
  missing?: string[];
  lifecycle?: string;
  admin?: boolean;
  /** 'none' = the status answers with no row for this page. */
  row?: 'none';
  status?: 'pending' | 'error';
  rename?: (id: string, name: string) => Promise<void>;
  goLive?: GoLiveApi;
  /** S1-W3: a cached status answer with no row for this page, already in the cache at mount. */
  cachedNoRow?: boolean;
};
function mount(o: Mount = {}) {
  const state = { missing: o.missing ?? ['org_name', 'contact_confirm'] };
  const statusRead = vi.fn(async (id: string) => {
    if (o.status === 'pending') return new Promise(() => undefined);
    if (o.status === 'error') throw new Error('boom');
    return {
      v: 1, is_admin: o.admin === true, new_rules: true, person: { complete: true, missing: [] },
      organisers: o.row === 'none' ? [] : [{ id, name: PAGE.name, role: 'owner', lifecycle: o.lifecycle ?? 'draft', complete: state.missing.length === 0, missing: state.missing, about: { done: false, skipped: false } }],
    };
  });
  const reads: PageReads = { page: async () => PAGE, phone: async () => '+447700900123', status: statusRead, findPages: async () => [], cities: async () => [] };
  const rename = vi.fn(o.rename ?? (async () => {
    state.missing = state.missing.filter((c) => c !== 'org_name');
  }));
  const writes: PageWrites = { run: vi.fn(async () => undefined), create: vi.fn(async () => 'o1'), claim: vi.fn(async () => undefined), ask: vi.fn(async () => undefined), rename };
  const goLive: GoLiveApi = o.goLive ?? { deployed: true, complete: vi.fn(async () => 'live' as const) };
  const pw: PersonWrites = { run: async () => undefined, skipAbout: async () => undefined };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (o.cachedNoRow) qc.setQueryData(['p3-ob-status', 'o1'], { v: 1, is_admin: false, new_rules: true, person: { complete: true, missing: [] }, organisers: [] });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/account/p3/start?o=o1&at=review']}>
        <Routes>
          <Route path="/account/p3/start" element={<OnboardingFlow reads={reads} writes={writes} personReads={PERSON_READS} personWrites={pw} goLive={goLive} organiserDetail upload={async () => 'x'} />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { rename, goLive, statusRead, state };
}
const shownStep = () => screen.getByTestId('p3-ob-shell').getAttribute('data-screen');
const onStep = (s: string) => waitFor(() => expect(shownStep()).toBe(s));
const btn = () => screen.getByTestId('p3-ob-page-row-return');
const box = () => screen.getByTestId('p3-ob-rename') as HTMLInputElement;
async function openNameStep(o: Mount = {}) {
  const m = mount(o);
  await onStep('review');
  fireEvent.click(await screen.findByTestId('p3-ob-review-org_name'));
  await onStep('name-page');
  return m;
}

beforeEach(() => {
  window.localStorage.clear();
  home.data = { organisers: [{ id: 'o1', role: 'owner' }] };
  home.isPending = false;
  rpc.mockReset();
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('the org_name row', () => {
  it('reads "Page name" and opens the name-page step (never the dead-end "org name")', () => {
    expect(reviewRow('org_name')).toEqual({ code: 'org_name', label: 'Page name', step: 'name-page', elsewhere: null });
    expect(REVIEW_ROWS.org_name.label).not.toBe('org name');
    expect(pageRowPath('name-page')).toEqual(['name-page']);
    expect(pageRowExit('name-page', 'cat')).toBe('review');
  });
  it('switch OFF: the list never holds org_name unless the server sends it (the server sends it only ON)', () => {
    const raw = { is_admin: false, new_rules: false, person: { missing: ['photo'] }, organisers: [{ id: 'o1', lifecycle: 'live', missing: ['contact_confirm'] }] };
    expect(reviewStatusFrom(raw, 'o1')?.missing).toEqual(['photo', 'contact_confirm']);
  });
});

describe('the Page name step', () => {
  it('opens prefilled with the held name; the row sub-text is "To do"', async () => {
    mount();
    await onStep('review');
    expect((await screen.findByTestId('p3-ob-review-org_name')).textContent).toContain('To do');
    fireEvent.click(screen.getByTestId('p3-ob-review-org_name'));
    await onStep('name-page');
    expect(screen.getByTestId('p3-ob-title').textContent).toBe('Name your page');
    expect(box().value).toBe('Leeds Nights');
    expect(box().placeholder).toBe('Page name');
    expect(box().maxLength).toBe(NAME_MAX + 20);
    expect(btn().textContent).toBe('Save');
  });

  it.each([
    ['empty', '   ', 'Type a name to save.'],
    ['unchanged', 'Leeds Nights', 'Change the name to save it.'],
    ['unchanged with spaces', '  Leeds Nights ', 'Change the name to save it.'],
  ])('%s: button off with the reason, a tap sends nothing', async (_n, value, why) => {
    const { rename } = await openNameStep();
    fireEvent.change(box(), { target: { value } });
    expect(btn().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByTestId('p3-ob-why').textContent).toBe(why);
    fireEvent.click(btn());
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(rename).not.toHaveBeenCalled();
    expect(shownStep()).toBe('name-page');
  });

  it('81 letters: the error under the box, button off, nothing sent, text kept', async () => {
    const { rename } = await openNameStep();
    const long = 'a'.repeat(NAME_MAX + 1);
    fireEvent.change(box(), { target: { value: long } });
    const err = screen.getByTestId('p3-ob-rename-err');
    expect(err.textContent).toBe('That name is too long. Use 80 letters or fewer.');
    expect(err.getAttribute('role')).toBe('alert');
    expect(err.className).toBe('p3-ob-err');
    expect(btn().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(btn());
    expect(rename).not.toHaveBeenCalled();
    expect(box().value).toBe(long);
  });

  it('valid: one write (the Settings rename), then Review with the row gone', async () => {
    const { rename } = await openNameStep();
    fireEvent.change(box(), { target: { value: '  Leeds Nights Social ' } });
    expect(btn().getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(btn());
    await onStep('review');
    expect(rename).toHaveBeenCalledTimes(1);
    expect(rename).toHaveBeenCalledWith('o1', 'Leeds Nights Social');
    await waitFor(() => expect(screen.queryByTestId('p3-ob-review-org_name')).toBeNull());
    expect(screen.getByTestId('p3-ob-review-contact_confirm')).toBeTruthy();
  });

  it.each([
    ['taken', 'organiser_name_taken', 'Another organiser page already has that name. Try another.'],
    ['too long (server)', 'name_too_long', 'That name is too long. Use 80 letters or fewer.'],
    ['other name problem', 'name_required', 'That name did not work. Try another.'],
    ['no permission', 'permission_denied: editing an organiser profile needs its owner, a manager or an admin', 'Only the owner or a manager can rename this page.'],
    ['signed out (raise)', 'authentication_required', 'Please sign in first.'],
    ['signed out (expired token)', 'JWT expired', 'Please sign in first.'],
    ['signed out (PGRST301)', 'PGRST301 JWT invalid', 'Please sign in first.'],
    ['offline', 'Failed to fetch', 'No signal. Your text is kept. Try again.'],
    ['anything else', 'boom', 'No signal. Your text is kept. Try again.'],
  ])('%s: stays, text under the box, typed name kept', async (n, message, text) => {
    const { rename } = await openNameStep({ rename: async () => { throw new Error(message); } });
    fireEvent.change(box(), { target: { value: 'Leeds Nights Two' } });
    fireEvent.click(btn());
    const err = await screen.findByTestId('p3-ob-rename-err');
    expect(err.textContent?.startsWith(text)).toBe(true);
    expect(err.getAttribute('role')).toBe('alert');
    expect(box().value).toBe('Leeds Nights Two');
    expect(shownStep()).toBe('name-page');
    expect(rename).toHaveBeenCalledTimes(1);
    expect(btn().textContent).toBe('Save');
    if (n.startsWith('signed out')) expect(screen.getByTestId('p3-ob-rename-signin').getAttribute('href')).toContain(encodeURIComponent('/account/p3/start?o=o1&at=review'));
    else expect(screen.queryByTestId('p3-ob-rename-signin')).toBeNull();
    expect(btn().getAttribute('aria-describedby')).toBe('p3-ob-rename-err');
    // Typing again clears the refusal.
    fireEvent.change(box(), { target: { value: 'Leeds Nights Three' } });
    expect(screen.queryByTestId('p3-ob-rename-err')).toBeNull();
  });

  it('double tap and a slow answer: one write, "Saving..." and off while it runs', async () => {
    let finish: () => void = () => undefined;
    const { rename } = await openNameStep({ rename: () => new Promise<void>((r) => { finish = r; }) });
    fireEvent.change(box(), { target: { value: 'Leeds Nights Two' } });
    fireEvent.click(btn());
    fireEvent.click(btn());
    fireEvent.keyDown(box(), { key: 'Enter' });
    await waitFor(() => expect(btn().textContent).toBe(`Saving${ELLIPSIS}`));
    expect(btn().getAttribute('aria-disabled')).toBe('true');
    expect(rename).toHaveBeenCalledTimes(1);
    await act(async () => { finish(); });
    await onStep('review');
    expect(rename).toHaveBeenCalledTimes(1);
  });

  it('Back returns to Review', async () => {
    await openNameStep();
    fireEvent.click(screen.getByTestId('p3-ob-back'));
    await onStep('review');
  });
});

describe('Review: Go live by seat', () => {
  const cont = () => screen.getByTestId('p3-ob-continue');
  type Cell = { seat: 'owner' | 'manager' | 'unknown'; lifecycle: 'draft' | 'live'; admin?: boolean; missing?: string[]; off: boolean; label: string; reason: string | null };
  const CELLS: Cell[] = [
    { seat: 'owner', lifecycle: 'draft', off: false, label: 'Go live', reason: null },
    { seat: 'owner', lifecycle: 'live', off: false, label: 'Go to Home', reason: null },
    { seat: 'manager', lifecycle: 'draft', off: true, label: 'Go live', reason: NOT_OWNER_LIVE },
    { seat: 'manager', lifecycle: 'draft', missing: ['contact_confirm'], off: true, label: 'Go live', reason: NOT_OWNER_LIVE },
    { seat: 'manager', lifecycle: 'live', off: false, label: 'Go to Home', reason: null },
    { seat: 'manager', lifecycle: 'draft', admin: true, off: false, label: 'Go live', reason: null },
    { seat: 'unknown', lifecycle: 'draft', off: false, label: 'Go live', reason: null },
    { seat: 'unknown', lifecycle: 'draft', missing: ['contact_confirm'], off: true, label: 'Go live', reason: 'Finish the 1 thing left to go live.' },
  ];
  it.each(CELLS.map((c) => [`${c.seat} x ${c.lifecycle}${c.admin ? ' x admin' : ''} x ${c.missing?.length ?? 0} left`, c] as const))('%s', async (_n, c) => {
    if (c.seat === 'unknown') { home.data = undefined; home.isPending = true; } else home.data = { organisers: [{ id: 'o1', role: c.seat }] };
    const { goLive } = mount({ missing: c.missing ?? [], lifecycle: c.lifecycle, admin: c.admin });
    await onStep('review');
    await waitFor(() => expect(cont().textContent).toBe(c.label));
    expect(cont().getAttribute('aria-disabled')).toBe(c.off ? 'true' : null);
    if (c.reason) expect(screen.getByTestId('p3-ob-why').textContent).toBe(c.reason);
    else expect(screen.queryByTestId('p3-ob-why')).toBeNull();
    if (c.seat === 'manager' && c.reason) {
      fireEvent.click(cont());
      await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
      expect(goLive.complete).not.toHaveBeenCalled();
    }
  });
});

describe('No page row in the status answer', () => {
  it('status without this page -> "No page yet" with Home', async () => {
    mount({ row: 'none' });
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('No page yet'));
    expect(screen.getByTestId('p3-ob-readfail').textContent).toMatch(/have a page yet\. Find or create one first\./);
    const home = screen.getByTestId('p3-ob-retry');
    expect(home.textContent).toBe('Go to Home');
    fireEvent.click(home);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/account/p3'));
  });
  it('status pending -> loading', async () => {
    mount({ status: 'pending' });
    await screen.findByTestId('p3-ob-loading');
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(screen.getByTestId('p3-ob-loading')).toBeTruthy();
  });
  it('S1-W3: a cached answer without the page while the refetch runs -> loading, never a "No page yet" flash', async () => {
    const m = mount({ cachedNoRow: true, status: 'pending' });
    await waitFor(() => expect(m.statusRead).toHaveBeenCalled());
    expect(screen.getByTestId('p3-ob-loading')).toBeTruthy();
    expect(screen.queryByText('No page yet')).toBeNull();
  });
  it('S1-W3: settled without the page (cached, then the refetch agrees) -> "No page yet"', async () => {
    const m = mount({ cachedNoRow: true, row: 'none' });
    await waitFor(() => expect(m.statusRead).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('No page yet'));
  });
  it('status error -> the existing "That didn\'t load"', async () => {
    mount({ status: 'error' });
    await waitFor(() => expect(screen.getByRole('heading').textContent).toMatch(/^That didn.t load$/));
    expect(screen.getByTestId('p3-ob-retry').textContent).toBe('Try again');
  });
});

describe('F3: pageApi status asks the switch and never guesses it', () => {
  const STATUS = { v: 1, is_admin: false, person: { missing: [] }, organisers: [{ id: 'o1', missing: ['org_name'] }] };
  it('calls organiser_new_rules_on_v1 next to the status read, the answer rides as new_rules', async () => {
    rpc.mockImplementation(async (fn: string) => (fn === 'organiser_new_rules_on_v1' ? { data: true, error: null } : { data: STATUS, error: null }));
    const raw = await REAL_PAGE_READS.status('o1');
    expect(rpc.mock.calls.map((c) => c[0]).sort()).toEqual(['organiser_new_rules_on_v1', 'organiser_onboarding_status_v1']);
    expect(rpc).toHaveBeenCalledWith('organiser_onboarding_status_v1', { p_organiser_id: 'o1' });
    expect((raw as { new_rules: boolean }).new_rules).toBe(true);
  });
  it.each([
    ['the switch call errors', { data: null, error: { message: 'boom' } }],
    ['the switch answers no boolean', { data: null, error: null }],
  ])('rejects when %s (never OFF by default)', async (_n, sw) => {
    rpc.mockImplementation(async (fn: string) => (fn === 'organiser_new_rules_on_v1' ? sw : { data: STATUS, error: null }));
    await expect(REAL_PAGE_READS.status('o1')).rejects.toThrow();
  });
});
