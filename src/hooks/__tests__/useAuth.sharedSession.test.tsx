// @vitest-environment jsdom
/**
 * Shared session slice 2b (flag `sharedSession`, default OFF): the real AuthProvider signOut
 * ends the session on every subdomain (review B2 of #3326), a dead session reached by a later
 * read is cleaned (S1), and a stale tab cannot wipe a newer shared session (S13).
 *
 * One fake Domain cookie jar plays the browser's .bachatacalendar.co.uk cookies, shared by
 * tab A (www, its own in-memory localStorage) and tab B (an event subdomain, jsdom's
 * localStorage, which clearPersonScopedStorage clears). markSignedOut is the real function,
 * called by useAuth with no arguments; the mock only injects B's host, jar and switch.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { SharedSessionDeps } from '@/lib/sharedSessionStorage';

const KEY = 'sb-testref-auth-token';
const sessionValue = (refresh: string) =>
  JSON.stringify({ access_token: `at-${refresh}`, refresh_token: refresh, user: { id: 'u1' } });

/** Domain cookies as the browser keeps them: name -> value, Max-Age=0 deletes. */
function makeJar() {
  const cookies = new Map<string, string>();
  const writes: string[] = [];
  return {
    cookies,
    writes,
    get: () => [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
    set: (c: string) => {
      writes.push(c);
      const first = c.split(';')[0];
      const i = first.indexOf('=');
      const name = first.slice(0, i).trim();
      if (/Max-Age=0(;|$)/.test(c)) cookies.delete(name);
      else cookies.set(name, first.slice(i + 1));
    },
  };
}

function memoryStore() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

const env = vi.hoisted(() => ({
  bDeps: {} as Record<string, unknown>,
  /** What the server revoke does: resolve, or never answer (the cap runs out). */
  revoke: (() => Promise.resolve({ error: null })) as () => Promise<{ error: unknown }>,
  localSignOutError: null as unknown,
  getSupabaseFails: false,
  /** supabase-js removes its stored session on a local sign-out; tab B's adapter plays that. */
  onLocalSignOut: () => {},
  calls: [] as string[],
}));

vi.mock('@/lib/sharedSessionStorage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/sharedSessionStorage')>();
  return {
    ...actual,
    markSignedOut: (deps?: Partial<SharedSessionDeps>) => {
      env.calls.push('markSignedOut');
      actual.markSignedOut({ ...(env.bDeps as Partial<SharedSessionDeps>), ...(deps ?? {}) });
    },
  };
});

vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: () =>
    env.getSupabaseFails
      ? Promise.reject(new Error('chunk failed'))
      : Promise.resolve({
          auth: {
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
            getSession: () =>
              Promise.resolve({ data: { session: { access_token: 'at-r1', user: { id: 'u1', email: 'a@example.com' } } } }),
            admin: { signOut: () => env.revoke() },
            signOut: async () => {
              env.calls.push('auth.signOut');
              env.onLocalSignOut();
              return { error: env.localSignOutError };
            },
          },
        }),
}));

import { createSharedSessionStorage, markSignedOut } from '@/lib/sharedSessionStorage';
import { AuthProvider, useAuth, type SignOutOutcome } from '@/hooks/useAuth';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const WWW = 'www.bachatacalendar.co.uk';
const SUB = 'lounge.bachatacalendar.co.uk';

let jar: ReturnType<typeof makeJar>;
let root: Root | undefined;
let api: ReturnType<typeof useAuth> | null = null;

function Capture({ onAuth }: { onAuth: (v: ReturnType<typeof useAuth>) => void }) {
  onAuth(useAuth());
  return null;
}

async function mountProvider() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      <AuthProvider>
        <Capture onAuth={(v) => { api = v; }} />
      </AuthProvider>,
    );
  });
  for (let i = 0; i < 20 && api?.authStatus === 'resolving'; i++) {
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  }
  expect(api?.session?.access_token).toBe('at-r1');
}

const sessionCookieNames = () => [...jar.cookies.keys()].filter((n) => n.startsWith('bc_sess'));
const sbLocalKeys = () => Object.keys(localStorage).filter((k) => k.startsWith('sb-'));

/** A signs in on www, B (event subdomain) reads the same shared session and holds it. */
function signInOnAAndReadOnB(enabled = true) {
  const aLocal = memoryStore();
  const a = createSharedSessionStorage({ host: WWW, isSecure: true, cookieJar: jar, local: aLocal, enabled });
  a.getItem(KEY); // client init: no session yet
  a.setItem(KEY, sessionValue('r1'));
  env.bDeps = { host: SUB, isSecure: true, cookieJar: jar, local: localStorage, enabled };
  const b = createSharedSessionStorage(env.bDeps as Partial<SharedSessionDeps>);
  const onB = b.getItem(KEY);
  // supabase-js on B keeps its own copy and companions in localStorage.
  if (onB) localStorage.setItem(KEY, onB);
  localStorage.setItem(`${KEY}-user`, '{"id":"u1"}');
  env.onLocalSignOut = () => b.removeItem(KEY);
  return { a, aLocal, b };
}

beforeEach(() => {
  jar = makeJar();
  localStorage.clear();
  env.bDeps = {};
  env.revoke = () => Promise.resolve({ error: null });
  env.localSignOutError = null;
  env.getSupabaseFails = false;
  env.onLocalSignOut = () => {};
  env.calls = [];
  api = null;
});

afterEach(() => {
  vi.useRealTimers();
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

describe('B2 journey', () => {
  it('sign-in on A, sign-out on B: A\'s next read is signed out, bc_out=1, bc_sess* and sb-* gone', async () => {
    const { a, aLocal } = signInOnAAndReadOnB();
    expect(sessionCookieNames().length).toBeGreaterThan(0);
    expect(localStorage.getItem(KEY)).toBe(sessionValue('r1'));

    await mountProvider();
    let outcome: SignOutOutcome | undefined;
    await act(async () => { outcome = await api!.signOut(); });

    expect(outcome).toBe('signed-out');
    expect(env.calls).toEqual(['markSignedOut', 'auth.signOut']);
    expect(jar.cookies.get('bc_out')).toBe('1');
    expect(sessionCookieNames()).toEqual([]);
    expect(sbLocalKeys()).toEqual([]);

    // www still has its permanent localStorage copy; it must NOT sign back in from it (B2),
    // and the read cleans that dead copy (S1).
    expect(aLocal.getItem(KEY)).toBe(sessionValue('r1'));
    expect(a.getItem(KEY)).toBeNull();
    expect(aLocal.getItem(KEY)).toBeNull();
    expect(sessionCookieNames()).toEqual([]);
  });

  it('the session is ended everywhere BEFORE the leave (a navigation can unload the page before step 4)', async () => {
    signInOnAAndReadOnB();
    await mountProvider();
    let atLeave: { out?: string; sess: string[] } | null = null;
    await act(async () => {
      await api!.signOut({
        leave: async () => {
          atLeave = { out: jar.cookies.get('bc_out'), sess: sessionCookieNames() };
        },
      });
    });
    expect(atLeave).toEqual({ out: '1', sess: [] });
  });

  it('S1: a fresh www tab (new page load) with only the old local copy stays signed out after B signed out', async () => {
    const { aLocal } = signInOnAAndReadOnB();
    await mountProvider();
    await act(async () => { await api!.signOut(); });

    const aReload = createSharedSessionStorage({ host: WWW, isSecure: true, cookieJar: jar, local: aLocal, enabled: true });
    expect(aReload.getItem(KEY)).toBeNull();
    expect(aLocal.getItem(KEY)).toBeNull();
    expect(sessionCookieNames()).toEqual([]); // no migration of the dead copy back into the cookie
  });

  it('the server revoke timing out (the cap) still marks signed out everywhere', async () => {
    signInOnAAndReadOnB();
    await mountProvider();
    env.revoke = () => new Promise(() => {}); // never answers
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    let outcome: SignOutOutcome | undefined;
    await act(async () => {
      const p = api!.signOut().then((o) => { outcome = o; });
      await vi.advanceTimersByTimeAsync(3000);
      await p;
    });
    expect(outcome).toBe('signed-out');
    expect(jar.cookies.get('bc_out')).toBe('1');
    expect(sessionCookieNames()).toEqual([]);
    expect(sbLocalKeys()).toEqual([]);
  });

  it('switch off: signOut writes no cookie at all, and the device is still cleared as before', async () => {
    signInOnAAndReadOnB(false);
    expect(jar.writes).toEqual([]);
    await mountProvider();
    let outcome: SignOutOutcome | undefined;
    await act(async () => { outcome = await api!.signOut(); });
    expect(outcome).toBe('signed-out');
    expect(env.calls[0]).toBe('markSignedOut');
    expect(jar.writes).toEqual([]);
    expect(sbLocalKeys()).toEqual([]);
  });

  it('failure paths return "failed" as before (the caller keeps typed input)', async () => {
    signInOnAAndReadOnB();
    await mountProvider();
    env.localSignOutError = { message: 'storage blocked' };
    let outcome: SignOutOutcome | undefined;
    await act(async () => { outcome = await api!.signOut(); });
    expect(outcome).toBe('failed');
    // Sign-out was still the person's intent: the shared marker is set.
    expect(jar.cookies.get('bc_out')).toBe('1');
  });

  it('client fetch failing: "failed", nothing local changed, no cookie written', async () => {
    signInOnAAndReadOnB();
    await mountProvider();
    const before = new Map(jar.cookies);
    env.getSupabaseFails = true;
    let outcome: SignOutOutcome | undefined;
    await act(async () => { outcome = await api!.signOut(); });
    expect(outcome).toBe('failed');
    expect(env.calls).toEqual([]);
    expect(jar.cookies).toEqual(before);
    expect(localStorage.getItem(KEY)).toBe(sessionValue('r1'));
  });
});

describe('S13: a stale tab does not wipe a newer shared session', () => {
  it('a tab still holding r1 removing its session leaves the newer r2 cookie and sets no bc_out', () => {
    const deps = { host: SUB, isSecure: true, cookieJar: jar, enabled: true };
    const a = createSharedSessionStorage({ ...deps, host: WWW, local: memoryStore() });
    a.getItem(KEY);
    a.setItem(KEY, sessionValue('r1'));
    const stale = createSharedSessionStorage({ ...deps, local: memoryStore() });
    expect(stale.getItem(KEY)).toBe(sessionValue('r1'));
    a.setItem(KEY, sessionValue('r2')); // A refreshes / signs in again
    stale.removeItem(KEY);
    const fresh = createSharedSessionStorage({ ...deps, local: memoryStore() });
    expect(fresh.getItem(KEY)).toBe(sessionValue('r2'));
    expect(jar.cookies.has('bc_out')).toBe(false);
  });

  it('a new sign-in after a sign-out elsewhere clears bc_out and shares again', () => {
    const deps = { host: WWW, isSecure: true, cookieJar: jar, enabled: true };
    markSignedOut({ ...deps, local: memoryStore() });
    expect(jar.cookies.get('bc_out')).toBe('1');
    const t = createSharedSessionStorage({ ...deps, local: memoryStore() });
    expect(t.getItem(KEY)).toBeNull();
    t.setItem(KEY, sessionValue('r3')); // verifyOtp / OAuth callback / magic link all save via setItem
    expect(jar.cookies.has('bc_out')).toBe(false);
    const other = createSharedSessionStorage({ ...deps, host: SUB, local: memoryStore() });
    expect(other.getItem(KEY)).toBe(sessionValue('r3'));
  });
});
