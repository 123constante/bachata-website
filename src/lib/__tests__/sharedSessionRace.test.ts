// Shared session slice 3: the two-tab refresh race, proven with two REAL supabase-js clients.
//
// One client per host (www and an event subdomain), each with its own createSharedSessionStorage and its
// own localStorage, both on ONE fake cookie jar (the Domain=.bachatacalendar.co.uk cookies every host
// sees). fetch is mocked: every /token request waits until the test answers it, so the order is ours.
// Same auth options as client.ts (implicit flow, persistSession, no lock option) except autoRefreshToken
// is off: the test calls refreshSession / getSession itself. No navigator.locks lock is ever taken.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createSharedSessionStorage, markSignedOut, type SharedSessionDeps } from '@/lib/sharedSessionStorage';

const URL_ = 'https://stsdtacfauprzrdebmzg.supabase.co';
const KEY = 'sb-stsdtacfauprzrdebmzg-auth-token';
const WWW = 'www.bachatacalendar.co.uk';
const SUB = 'night.bachatacalendar.co.uk';
const USER = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'u1@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };

function fakeJar() {
  const store = new Map<string, string>();
  return {
    store,
    get: () => [...store].map(([k, v]) => `${k}=${v}`).join('; '),
    set: (c: string) => {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      const name = pair.slice(0, i);
      if (/Max-Age=0(;|$)/.test(c)) store.delete(name); else store.set(name, pair.slice(i + 1));
    },
  };
}

function fakeLocal() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}

const b64url = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const nowS = () => Math.floor(Date.now() / 1000);
const jwt = (tag: string, exp: number) => `${b64url({ alg: 'HS256' })}.${b64url({ sub: 'u1', session_id: 'sess-1', exp, tag })}.sig`;

/** The session body /token returns (also the stored shape once auth-js adds expires_at). */
const tokenBody = (tag: string, expiresIn = 3600) => ({
  access_token: jwt(tag, nowS() + expiresIn), token_type: 'bearer', expires_in: expiresIn,
  expires_at: nowS() + expiresIn, refresh_token: `rt-${tag}`, user: USER,
});

interface Pending { refreshToken: string; answer: (status: number, body: unknown) => void }

/** A fetch whose /token answers are released by the test. */
function controlledFetch() {
  const pending: Pending[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/token')) {
      const { refresh_token: refreshToken } = JSON.parse(String(init?.body ?? '{}')) as { refresh_token: string };
      return new Promise<Response>((resolve) => {
        pending.push({
          refreshToken,
          answer: (status, body) => resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })),
        });
      });
    }
    if (url.includes('/logout')) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(USER), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
  return { pending, fetchImpl };
}

interface Tab { client: SupabaseClient; deps: SharedSessionDeps; local: ReturnType<typeof fakeLocal> }

const clients: SupabaseClient[] = [];

function makeTab(host: string, jar: ReturnType<typeof fakeJar>, fetchImpl: typeof fetch, seed?: string): Tab {
  const local = fakeLocal();
  if (seed) local.setItem(KEY, seed);
  const deps: SharedSessionDeps = { host, isSecure: true, cookieJar: jar, local, enabled: true };
  const client = createClient(URL_, 'anon-key', {
    auth: {
      storage: createSharedSessionStorage(deps),
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: 'implicit',
    },
    global: { fetch: fetchImpl },
  });
  clients.push(client);
  return { client, deps, local };
}

/** The session currently in the shared cookie, read through a fresh adapter on a third host. */
function cookieSession(jar: ReturnType<typeof fakeJar>): { refresh_token: string } | null {
  const raw = createSharedSessionStorage({ host: 'other.bachatacalendar.co.uk', isSecure: true, cookieJar: jar, local: fakeLocal(), enabled: true }).getItem(KEY);
  return raw ? (JSON.parse(raw) as { refresh_token: string }) : null;
}

/** www signed in with S0 (migrated into the cookie), the subdomain picks it up from the cookie. */
async function twoTabs(s0: ReturnType<typeof tokenBody>) {
  const jar = fakeJar();
  const { pending, fetchImpl } = controlledFetch();
  const a = makeTab(WWW, jar, fetchImpl as unknown as typeof fetch, JSON.stringify(s0));
  // initialize() reads storage (www migrates S0 into the cookie) and, with autoRefreshToken off, never
  // refreshes, so an already-expired S0 is still stored when the test starts.
  await a.client.auth.initialize();
  const b = makeTab(SUB, jar, fetchImpl as unknown as typeof fetch);
  await b.client.auth.initialize();
  expect(cookieSession(jar)?.refresh_token).toBe(s0.refresh_token);
  return { jar, pending, a, b };
}

const waitForPending = (pending: Pending[], n: number) => vi.waitFor(() => expect(pending.length).toBe(n));

afterEach(() => {
  for (const c of clients.splice(0)) void c.auth.stopAutoRefresh();
});

describe('sharedSessionRace: two real clients, one cookie jar', () => {
  it.each([['A answered first', 0], ['B answered first', 1]] as const)(
    '1. both refresh the same token at once, server answers both (%s): one token set survives, no bc_out',
    async (_n, first) => {
      const { jar, pending, a, b } = await twoTabs(tokenBody('s0'));
      const ra = a.client.auth.refreshSession();
      const rb = b.client.auth.refreshSession();
      await waitForPending(pending, 2);
      expect(pending.map((p) => p.refreshToken)).toEqual(['rt-s0', 'rt-s0']);
      const order = first === 0 ? [0, 1] : [1, 0];
      const tags = ['a1', 'b1'];
      pending[order[0]].answer(200, tokenBody(tags[order[0]]));
      await (order[0] === 0 ? ra : rb);
      pending[order[1]].answer(200, tokenBody(tags[order[1]]));
      await Promise.all([ra, rb]);
      const winner = `rt-${tags[order[0]]}`;
      expect(cookieSession(jar)?.refresh_token).toBe(winner);
      expect((await a.client.auth.getSession()).data.session?.refresh_token).toBe(winner);
      expect((await b.client.auth.getSession()).data.session?.refresh_token).toBe(winner);
      expect(jar.store.has('bc_out')).toBe(false);
    },
  );

  it.each([['A answered first', 0], ['B rejected first', 1]] as const)(
    '2. A refreshes, B gets refresh_token_already_used while the access token is valid (%s): nobody signed out',
    async (_n, first) => {
      const { jar, pending, a, b } = await twoTabs(tokenBody('s0'));
      const ra = a.client.auth.refreshSession();
      const rb = b.client.auth.refreshSession();
      await waitForPending(pending, 2);
      const answerA = () => pending[0].answer(200, tokenBody('a1'));
      const rejectB = () => pending[1].answer(400, { code: 400, error_code: 'refresh_token_already_used', msg: 'Invalid Refresh Token: Already Used' });
      if (first === 0) { answerA(); await ra; rejectB(); } else { rejectB(); await rb; answerA(); }
      await Promise.all([ra, rb]);
      expect(cookieSession(jar)?.refresh_token).toBe('rt-a1');
      expect(jar.store.has('bc_out')).toBe(false);
      expect((await a.client.auth.getSession()).data.session?.refresh_token).toBe('rt-a1');
      expect((await b.client.auth.getSession()).data.session?.refresh_token).toBe('rt-a1');
    },
  );

  it('3. stored access token already expired, A saved first, B gets refresh_token_already_used: B does not sign A out', async () => {
    const { jar, pending, a, b } = await twoTabs(tokenBody('s0', -60));
    const ga = a.client.auth.getSession(); // expired: getSession refreshes
    const gb = b.client.auth.getSession();
    await waitForPending(pending, 2);
    pending[0].answer(200, tokenBody('a1'));
    expect((await ga).data.session?.refresh_token).toBe('rt-a1');
    pending[1].answer(400, { code: 400, error_code: 'refresh_token_already_used', msg: 'Invalid Refresh Token: Already Used' });
    const rb = await gb;
    expect(rb.data.session?.refresh_token).toBe('rt-a1');
    expect(cookieSession(jar)?.refresh_token).toBe('rt-a1');
    expect(jar.store.has('bc_out')).toBe(false);
    expect((await a.client.auth.getSession()).data.session?.refresh_token).toBe('rt-a1');
  });

  it('4. sign-out on B while A\'s refresh is in flight: no cookie session after it resolves, bc_out stays', async () => {
    const { jar, pending, a, b } = await twoTabs(tokenBody('s0'));
    const ra = a.client.auth.refreshSession();
    await waitForPending(pending, 1);
    // useAuth's sign-out order: markSignedOut, then the local signOut.
    markSignedOut(b.deps);
    await b.client.auth.signOut({ scope: 'local' });
    expect(jar.store.get('bc_out')).toBe('1');
    pending[0].answer(200, tokenBody('a1'));
    await ra;
    expect(cookieSession(jar)).toBeNull();
    expect(jar.store.get('bc_out')).toBe('1');
    expect([...jar.store.keys()].filter((k) => k.startsWith('bc_sess'))).toEqual([]);
    expect((await a.client.auth.getSession()).data.session).toBeNull();
    expect((await b.client.auth.getSession()).data.session).toBeNull();
  });
});
