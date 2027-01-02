// @vitest-environment jsdom
/**
 * The new-account lock (the server's must_finish) in the real /app routes and shell: what it closes, what stays open,
 * and every answer that must never lock anybody (an existing member above all).
 */
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ poster: true, answer: null as unknown, mode: 'ok' as 'ok' | 'fail' | 'hang' }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('../../screens/home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));
vi.mock('../bellFlag', () => ({ get DANCER_BELL_ENABLED() { return false; } }));
vi.mock('@/lib/featureFlags', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  flags: { publicTicketing: true, resumeOnSignIn: true, get dancerSignupPoster() { return h.poster; } },
}));
const stub = vi.hoisted(() => (id: string) => ({ default: () => <div data-testid={`screen-${id}`} /> }));
vi.mock('../../screens/tickets/TicketsScreen', () => stub('tickets'));
vi.mock('../../screens/home/HomeScreen', () => stub('home'));
vi.mock('../../screens/nights/NightsScreen', () => stub('nights'));
vi.mock('../../screens/me/MeScreen', () => ({ ...stub('me'), MeSettings: () => null }));
vi.mock('../../screens/photo/PhotoScreen', () => stub('photo'));
vi.mock('../../screens/onboarding/OnboardingScreen', async () => {
  const { useNavigate, useSearchParams } = await import('react-router-dom');
  const { saveProfileFinish } = await import('@/modules/setup-profile/profileFinishApi');
  const Questions = () => {
    const go = useNavigate();
    const to = useSearchParams()[0].get('returnTo') ?? '/app/home';
    return (
      <div data-testid="screen-welcome">
        <button onClick={() => go(to, { replace: true })}>Not now</button>
        <button onClick={() => void saveProfileFinish({ partner_search_role: 'no' }).then(() => go(to, { replace: true }))}>Save the last one</button>
      </div>
    );
  };
  return { default: Questions };
});

import { renderInShell, resetShell } from '../renderInShell';
import { lockedPageTo } from '../focusChrome';

const said = (missing: string[], must?: unknown, id: string | null = 'p1') => ({ profile_id: id, missing, values: {}, not_saved: [], ...(must === undefined ? {} : { must_finish: must }) });
const ask = (to: string) => `/app/welcome?returnTo=${encodeURIComponent(to)}&ask=1`;
const reads = () => rpc.mock.calls.filter(([fn]) => fn === 'my_profile_missing_v2').length;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

beforeEach(() => {
  h.poster = true; h.mode = 'ok'; h.answer = said(['partner'], true);
  rpc.mockReset().mockImplementation(async (fn: string) => {
    if (fn === 'my_profile_finish_save_v2') return { data: said([], false), error: null };
    if (fn !== 'my_profile_missing_v2') return { data: null, error: { message: 'not in this test' } };
    if (h.mode === 'hang') return new Promise(() => {});
    return h.mode === 'fail' ? { data: null, error: { message: 'offline' } } : { data: h.answer, error: null };
  });
});
afterEach(() => { cleanup(); resetShell(); });

describe('never locked on doubt', () => {
  it.each([
    ['an existing member with every blank: the server says false', () => { h.answer = said(['start_year', 'partner', 'whatsapp'], false); }],
    ['an older server: no must_finish at all', () => { h.answer = said(['start_year', 'partner']); }],
    ['must_finish is not a plain true', () => { h.answer = said(['partner'], 'true'); }],
    ['must_finish is null', () => { h.answer = said(['partner'], null); }],
    ['no profile row', () => { h.answer = said(['partner'], true, null); }],
    ['true, but nothing the questions can ask', () => { h.answer = said(['nationality'], true); }],
    ['the read failed', () => { h.mode = 'fail'; }],
    ['the read never answers', () => { h.mode = 'hang'; }],
    ['an answer of the wrong shape', () => { h.answer = { must_finish: true }; }],
    ['the poster questions switched off', () => { h.poster = false; }],
  ])('%s: Home opens, no tab is locked', async (_name, set) => {
    set();
    const r = renderInShell({ path: '/app/home' });
    await screen.findByTestId('screen-home');
    await settle();
    expect(r.location()).toBe('/app/home');
    expect(document.querySelector('[data-locked="true"]')).toBeNull();
  });
  it('signed out: the sign-in page, nothing is read', async () => {
    renderInShell({ path: '/app/home', auth: 'signed-out' });
    await screen.findByTestId('today-auth');
    expect(reads()).toBe(0);
  });
  it('a slow read: 6 seconds later a late "true" still moves nobody', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let late: (v: unknown) => void = () => {};
      rpc.mockImplementation(() => new Promise((res) => { late = res; }));
      const r = renderInShell({ path: '/app/home' });
      await screen.findByTestId('screen-home');
      await act(async () => { await vi.advanceTimersByTimeAsync(6100); });
      await act(async () => { late({ data: said(['partner'], true), error: null }); await vi.advanceTimersByTimeAsync(50); });
      expect(r.location()).toBe('/app/home');
    } finally { vi.useRealTimers(); }
  });
  it('the person before had to finish: a cached "true" from an earlier visit does not lock until it is read again', async () => {
    h.mode = 'hang';
    const r = renderInShell({ path: '/app/tickets' });
    act(() => { r.queryClient.setQueryData(['profile-must-finish', 'somebody-else'], { profileId: 'p0', more: ['partner'], mustFinish: true }); });
    await screen.findByTestId('screen-tickets');
    expect(screen.queryByTestId('dancer-app-tab-home')?.getAttribute('data-locked') ?? null).toBeNull();
  });
});

describe('locked: a new account with a must left', () => {
  it.each(['/app/home', '/app/nights', '/app/me', '/app/me/edit', '/app/page', '/app/party-chat/c1'])('%s opens the questions, and keeps the way back', async (path) => {
    const r = renderInShell({ path });
    await screen.findByTestId('screen-welcome');
    await settle();
    expect(r.location()).toBe(ask(path));
  });
  it.each([['/app/welcome', 'welcome'], ['/app/me/photo', 'photo'], ['/app/tickets', 'tickets'], ['/app/tickets?o=ord1', 'tickets']])('%s stays open', async (path, id) => {
    const r = renderInShell({ path });
    await screen.findByTestId(`screen-${id}`);
    await settle();
    expect(reads()).toBe(1);
    expect(r.location()).toBe(path);
  });
  it('back from paying (Home with the order): the ticket, before any question', async () => {
    const r = renderInShell({ path: '/app/home?o=ord1' });
    await screen.findByTestId('screen-tickets');
    expect(r.location()).toBe('/app/tickets?o=ord1');
  });
  it('the Options address opens the account settings (sign out)', async () => {
    const r = renderInShell({ path: '/app/options' });
    await waitFor(() => expect(r.location()).toBe('/account/settings'));
  });
  it('on Tickets the other tabs are locked, and a tap opens the first question', async () => {
    const r = renderInShell({ path: '/app/tickets' });
    await waitFor(() => expect(screen.getByTestId('dancer-app-tab-nights').getAttribute('data-locked')).toBe('true'));
    fireEvent.click(screen.getByTestId('dancer-app-tab-nights'));
    await screen.findByTestId('screen-welcome');
    expect(r.location()).toBe(ask('/app/nights'));
  });
  it('a later check that fails keeps the lock the server already gave', async () => {
    const r = renderInShell({ path: '/app/tickets' });
    const tab = () => screen.getByTestId('dancer-app-tab-nights').getAttribute('data-locked');
    await waitFor(() => expect(tab()).toBe('true'));
    h.mode = 'fail';
    await act(async () => { await r.queryClient.refetchQueries({ queryKey: ['profile-must-finish'] }); });
    await settle();
    expect(tab()).toBe('true');
  });
  it('a basic left as well: the same questions', async () => {
    h.answer = said([], true);
    const r = renderInShell({ path: '/app/home', backend: { shape: 'nameCityOnly' } });
    await screen.findByTestId('screen-welcome');
    expect(r.location()).toBe(ask('/app/home'));
  });
  it('"Not now" leaves for the site\'s home, never round again; the next visit is locked again', async () => {
    const r = renderInShell({ path: '/app/home' });
    await screen.findByTestId('screen-welcome');
    fireEvent.click(screen.getByText('Not now'));
    await screen.findByTestId('today-elsewhere');
    expect(r.location()).toBe('/');
    cleanup(); resetShell();
    renderInShell({ path: '/app/home' });
    await screen.findByTestId('screen-welcome');
  });
  it('the last answer saved opens Home at once: no reload, no second read', async () => {
    const r = renderInShell({ path: '/app/home' });
    fireEvent.click(await screen.findByText('Save the last one'));
    await screen.findByTestId('screen-home');
    await settle();
    expect(r.location()).toBe('/app/home');
    expect(reads()).toBe(1);
  });
  it('only the WhatsApp left (asked of a teacher, DJ or organiser): the same lock', async () => {
    h.answer = said(['whatsapp'], true);
    const r = renderInShell({ path: '/app/me' });
    await screen.findByTestId('screen-welcome');
    expect(r.location()).toBe(ask('/app/me'));
  });
});

describe('lockedPageTo', () => {
  it('reads an address as the router does: any case, a slash at the end', () => {
    for (const p of ['/APP/Tickets', '/app/welcome/', '/app/me/photo/']) expect(lockedPageTo(p, '', null, true)).toBeNull();
    expect(lockedPageTo('/app/home', '', '/App/Welcome/', true)).toBe('/');
  });
  it('tickets switched off: an order in the address is no way out to a page that does not exist', () => {
    expect(lockedPageTo('/app/home', '?o=1', null, false)).toBe(ask('/app/home?o=1'));
  });
});
