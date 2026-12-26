// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';

const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  emit: (_: unknown) => {},
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: () =>
    Promise.resolve({
      rpc: (...a: unknown[]) => h.rpc(...a),
      auth: {
        onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
          h.emit = (session) => cb('SIGNED_IN', session);
          return { data: { subscription: { unsubscribe() {} } } };
        },
        getSession: () => Promise.resolve({ data: { session: null } }),
      },
    }),
}));

const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 30)));
const session = (id: string, ageHours: number, extra: object = {}) => ({
  user: { id, created_at: new Date(Date.now() - ageHours * 3600_000).toISOString(), ...extra },
});

const mount = async () => {
  const { AuthProvider } = await import('@/hooks/useAuth');
  render(<AuthProvider>x</AuthProvider>);
  await settle();
};
const emit = async (s: unknown) => {
  act(() => h.emit(s));
  await settle();
};

beforeEach(() => {
  vi.resetModules();
  h.rpc.mockReset();
  h.rpc.mockResolvedValue({ error: null });
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '/auth?mode=signup&from=classes&fp=%2Fclasses&ref=google.com&utm_source=ig');
});
afterEach(cleanup);

describe('saving where a new account came from', () => {
  it('waits for a session, then saves the join link source once', async () => {
    await mount();
    expect(h.rpc).not.toHaveBeenCalled();
    await emit(session('a', 1));
    await emit(session('a', 1));
    expect(h.rpc.mock.calls).toEqual([
      ['record_signup_source_v1', { p_entry_type: 'classes', p_entry_path: '/classes', p_referrer_host: 'google.com', p_utm_source: 'ig' }],
    ]);
  });

  it.each([
    ['an account over 24 h old', session('old', 25)],
    ['an anonymous session', session('anon', 0, { is_anonymous: true })],
  ])('sends nothing for %s', async (_, s) => {
    await mount();
    await emit(s);
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it.each([
    ['rejects', () => h.rpc.mockRejectedValue(new Error('offline'))],
    ['has no such function', () => h.rpc.mockResolvedValue({ error: { code: 'PGRST202' } })],
  ])('stays quiet when the call %s, and tries again at the next app open', async (_, arrange) => {
    arrange();
    await mount();
    await emit(session('a', 1));
    cleanup();
    vi.resetModules();
    await mount();
    await emit(session('a', 2));
    expect(h.rpc).toHaveBeenCalledTimes(2);
  });

  it('keeps the emailed link source after the callback has moved on to the list', async () => {
    window.history.replaceState(null, '', '/auth/callback?mode=signup&from=parties&fp=%2Fparties');
    await mount();
    window.history.replaceState(null, '', '/parties');
    await emit(session('a', 0));
    expect(h.rpc.mock.calls[0][1]).toMatchObject({ p_entry_type: 'parties', p_entry_path: '/parties' });
  });

  it('after a sign-out the join card carries only the current page, for the next person', async () => {
    window.history.replaceState(null, '', '/event/abc?utm_source=ig');
    window.sessionStorage.setItem('bc_entry_referrer', 'instagram.com');
    await mount();
    const { joinHref } = await import('@/lib/joinAsk');
    await emit(session('a', 400));
    await emit(null);
    expect(window.sessionStorage.getItem('bc_entry_referrer')).toBe('internal');
    window.history.replaceState(null, '', '/classes');
    const href = joinHref('/classes');
    expect(Object.fromEntries(new URL(href, 'https://x.test').searchParams)).toEqual({
      mode: 'signup',
      userType: 'dancer',
      returnTo: '/classes',
      from: 'classes',
      fp: '/classes',
    });
    window.history.replaceState(null, '', href);
    await emit(session('b', 0));
    expect(h.rpc.mock.calls).toEqual([
      ['record_signup_source_v1', { p_entry_type: 'classes', p_entry_path: '/classes', p_referrer_host: null, p_utm_source: null }],
    ]);
  });

  it('carries an event subdomain arrival across the hop to www /auth', async () => {
    const { pageLoad } = await import('@/lib/entryReferrer');
    const { eventHostForwardUrl } = await import('../../../app/lib/eventHostForward');
    Object.assign(pageLoad, {
      host: 'elgrande.bachatacalendar.co.uk',
      path: '/19-dec',
      search: '?utm_source=IG',
      referrer: 'https://l.instagram.com/x',
    });
    const to = new URL(eventHostForwardUrl('elgrande.bachatacalendar.co.uk', '/auth', '?mode=signup')!);
    expect(to.origin).toBe('https://www.bachatacalendar.co.uk');
    // The www document: a new page load whose referrer is the subdomain.
    Object.assign(pageLoad, {
      host: to.hostname,
      path: to.pathname,
      search: to.search,
      referrer: 'https://elgrande.bachatacalendar.co.uk/',
    });
    window.history.replaceState(null, '', `${to.pathname}${to.search}`);
    await mount();
    await emit(session('a', 0));
    expect(h.rpc.mock.calls[0][1]).toEqual({
      p_entry_type: 'event',
      p_entry_path: '/19-dec',
      p_referrer_host: 'l.instagram.com',
      p_utm_source: 'ig',
    });
  });

  it('never gives a second person on the same phone the first one’s source', async () => {
    await mount();
    await emit(session('first', 400));
    await emit(null);
    window.history.replaceState(null, '', '/auth?mode=signup');
    await emit(session('second', 0));
    expect(h.rpc.mock.calls).toEqual([
      ['record_signup_source_v1', { p_entry_type: 'other', p_entry_path: null, p_referrer_host: null, p_utm_source: null }],
    ]);
  });
});
