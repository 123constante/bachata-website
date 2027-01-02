// @vitest-environment jsdom
/**
 * P975: an emailed sign-in link works only in the browser that asked for it. The REAL Supabase client and the real
 * callback page run here; only the network is faked. A "foreign browser" is one with empty storage.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

const KEY = 'sb-stub-auth-token';
const WORDS = /only works in the browser that asked for it\. Type the code from the same email/i;
const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const exp = () => Math.floor(Date.now() / 1000) + 3600;
const token = (sub: string) => `${b64({ alg: 'HS256' })}.${b64({ sub, exp: exp(), session_id: `s-${sub}` })}.c2ln`;
const session = (sub: string) => ({ access_token: token(sub), refresh_token: `r-${sub}`, token_type: 'bearer', expires_in: 3600, expires_at: exp(), user: { id: sub, user_metadata: {} } });
const hash = (sub: string) => `#access_token=${token(sub)}&expires_at=${exp()}&expires_in=3600&refresh_token=r-${sub}&token_type=bearer&type=magiclink`;

let sentTo = '';
let offline = false;
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const network = async (input: RequestInfo | URL, init?: RequestInit) => {
  if (offline) throw new TypeError('Failed to fetch');
  const url = new URL(String(input instanceof Request ? input.url : input));
  if (url.pathname.endsWith('/otp')) { sentTo = url.searchParams.get('redirect_to') ?? ''; return answer({}); }
  if (url.pathname.endsWith('/verify')) return answer(session('me'));
  if (url.pathname.endsWith('/user')) {
    const sub = JSON.parse(atob(new Headers(init?.headers).get('authorization')!.split('.')[1])).sub;
    return answer({ id: sub, user_metadata: {} });
  }
  return answer(null);
};

/** A fresh page load at `href`, on the real client. */
const load = async (href = '/') => {
  cleanup();
  vi.resetModules();
  window.history.replaceState(null, '', href);
  const { supabase } = await import('@/integrations/supabase/client');
  const { data } = await supabase.auth.getSession();
  return { supabase, who: data.session?.user.id ?? null };
};
const ask = async (data?: Record<string, unknown>, origin = window.location.origin) => {
  const { supabase } = await load('/auth');
  await supabase.auth.signInWithOtp({ email: 'a@b.example', options: { data, emailRedirectTo: `${origin}/auth/callback?mode=signin&returnTo=%2Ffestivals%3Fa%3D1` } });
  const url = new URL(sentTo);
  return `${url.pathname}${url.search}`;
};
const showCallback = async () => {
  const { default: AuthCallback } = await import('../AuthCallback');
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/auth/callback?mode=signin']}>
        <Routes><Route path="/auth/callback" element={<AuthCallback />} /><Route path="*" element={<p>left the page</p>} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const otherBrowser = () => localStorage.clear();

beforeEach(() => {
  localStorage.clear();
  offline = false;
  vi.stubEnv('VITE_SUPABASE_URL', 'https://stub.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'k');
  vi.stubEnv('VITE_ENABLE_SAME_BROWSER_LINK', 'true');
  vi.stubGlobal('fetch', vi.fn(network));
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('sameBrowserLink on', () => {
  it.each([['dancer', undefined], ['organiser', { user_type: 'organiser' }]])('%s: signs in where it was asked for, and keeps the return path', async (_who, data) => {
    const link = await ask(data);
    expect(new URLSearchParams(link.split('?')[1]).get('returnTo')).toBe('/festivals?a=1');
    expect((await load(link + hash('me'))).who).toBe('me');
  });

  it('an earlier link still works after a resend', async () => {
    const first = await ask();
    await ask();
    expect((await load(first + hash('me'))).who).toBe('me');
  });

  it('another browser: no session, no tokens left in the address, plain words, and the same after a reload', async () => {
    const link = await ask();
    otherBrowser();
    expect((await load(link + hash('sender'))).who).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(window.location.href).not.toContain('access_token');
    await showCallback();
    expect(await screen.findByText(WORDS)).toBeTruthy();
    expect((await load(window.location.pathname + window.location.search + window.location.hash)).who).toBeNull();
    await showCallback();
    expect(await screen.findByText(WORDS)).toBeTruthy();
  });

  it.each([
    ['the id taken off', '/auth/callback?mode=signin'],
    ['a made-up id', '/auth/callback?bc_ask=0123456789abcdef'],
    ['another page', '/'],
  ])('a hand-made address with %s makes no session', async (_n, href) => {
    await ask();
    expect((await load(href + hash('sender'))).who).toBeNull();
  });

  it.each([['magiclink', 1], ['email_change', 0]])('refused on another page (%s): goes to the page that says why %i time(s)', async (type, times) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}); // jsdom reports a page move here
    await load('/' + hash('sender').replace('type=magiclink', `type=${type}`));
    expect(log.mock.calls.filter((c) => /navigation/.test(String(c[0]?.message ?? c[0])))).toHaveLength(times);
    log.mockRestore();
  });

  it('asked for on an event subdomain, opened on www: the shared cookie carries the id', async () => {
    let jar = '';
    const cookie = vi.spyOn(document, 'cookie', 'set').mockImplementation((c) => { if (c.startsWith('bc_ask=')) jar = c; });
    vi.doMock('@/lib/signedInHint', async (real) => ({ ...(await real<object>()), currentHost: () => 'party.bachatacalendar.co.uk' }));
    const link = await ask(undefined, 'https://party.bachatacalendar.co.uk');
    // Auth drops an event-subdomain return address whole, so the link is asked for on www.
    expect(new URL(sentTo).origin).toBe('https://www.bachatacalendar.co.uk');
    expect(jar).toContain('Domain=.bachatacalendar.co.uk');
    cookie.mockRestore();
    vi.doUnmock('@/lib/signedInHint');
    otherBrowser(); // www has its own localStorage
    document.cookie = jar.split(';')[0];
    expect((await load(link + hash('me'))).who).toBe('me');
    document.cookie = 'bc_ask=; Max-Age=0';
  });

  it('an id asked for more than a day ago is no longer taken', async () => {
    const link = await ask();
    const old = Math.floor(Date.now() / 1000) - 25 * 3600;
    localStorage.setItem('bc_ask', localStorage.getItem('bc_ask')!.replace(/\.\d+$/, `.${old}`));
    expect((await load(link + hash('me'))).who).toBeNull();
  });

  it('somebody signed in stays signed in to their own account and is told', async () => {
    localStorage.setItem(KEY, JSON.stringify(session('me')));
    expect((await load('/auth/callback?mode=signin' + hash('sender'))).who).toBe('me');
    await showCallback();
    expect(await screen.findByText(WORDS)).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(KEY)!).user.id).toBe('me');
  });

  it('a link for the account already signed in here (email change) is taken', async () => {
    localStorage.setItem(KEY, JSON.stringify(session('me')));
    await load('/' + hash('me'));
    expect(window.location.hash).toBe('');
  });

  it('a used link keeps the session that is here', async () => {
    const link = await ask();
    localStorage.setItem(KEY, JSON.stringify(session('me')));
    expect((await load(`${link}#error=access_denied&error_code=otp_expired`)).who).toBe('me');
  });

  it('no signal: no session and no crash; the same address works once the signal is back', async () => {
    const link = (await ask()) + hash('me');
    offline = true;
    expect((await load(link)).who).toBeNull();
    offline = false;
    expect((await load(link)).who).toBe('me');
  });

  it('the emailed code signs in in any browser', async () => {
    const { supabase } = await load('/auth');
    const { data } = await supabase.auth.verifyOtp({ email: 'a@b.example', token: '12345678', type: 'email' });
    expect(data.session?.user.id).toBe('me');
  });
});

describe('sameBrowserLink off: as before', () => {
  beforeEach(() => { vi.stubEnv('VITE_ENABLE_SAME_BROWSER_LINK', ''); });
  it('the link carries no id, nothing is kept, and it signs in anywhere', async () => {
    const link = await ask();
    expect(link).toBe('/auth/callback?mode=signin&returnTo=%2Ffestivals%3Fa%3D1');
    expect(localStorage.length).toBe(0);
    expect((await load(link + hash('sender'))).who).toBe('sender');
    await showCallback();
    await waitFor(() => expect(screen.queryByText(WORDS)).toBeNull());
  });
});
