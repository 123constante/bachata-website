// @vitest-environment jsdom
/**
 * "Sign out of all devices" never claims a false success: a 401/403/404 revoke is not proof (an expired
 * token gets the same answer). Real supabase-js, fake network: storage, events and guards are the library's.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const h = vi.hoisted(() => ({ getClient: null as unknown as () => Promise<unknown> }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: () => h.getClient() }));
import { AuthProvider, useAuth, type SignOutOptions, type SignOutOutcome } from '@/hooks/useAuth';

type Reply = number | 'throw' | Promise<number>;
const HANG = new Promise<number>(() => {});
const KEY = 'sb-testref-auth-token';
const part = (v: unknown) => btoa(JSON.stringify(v)).replace(/=+$/, '');
const sessionOf = (name: string, userId = 'u-a', ttl = 3600) => {
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const user = { id: userId, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  return { access_token: `${part({ alg: 'HS256' })}.${part({ exp, name })}.c2ln`, refresh_token: name, token_type: 'bearer', expires_in: ttl, expires_at: exp, user };
};

/** One scripted answer per request, in order; running out is a 500, never a success. */
let revokes: Reply[], refreshes: Reply[], calls: string[], refreshedUser: string;
let client: SupabaseClient;
let auth: ReturnType<typeof useAuth>;
const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  const isRevoke = url.pathname.endsWith('/logout');
  const token = new Headers(init?.headers).get('authorization') ?? '';
  calls.push(isRevoke ? `${url.searchParams.get('scope')} ${JSON.parse(atob(token.split('.')[1])).name}` : 'refresh');
  const reply = (isRevoke ? revokes : refreshes).shift();
  if (reply === 'throw') throw new TypeError('Failed to fetch');
  const status = (await reply) ?? 500;
  const body = status === 200 ? sessionOf('fresh', refreshedUser) : { code: status, msg: 'refused' };
  return new Response(status === 204 ? null : JSON.stringify(body), { status });
};
const grab = (value: typeof auth) => { auth = value; };
const Capture = () => { grab(useAuth()); return null; };
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

async function mount(stored: object | null = sessionOf('old')) {
  if (stored) localStorage.setItem(KEY, JSON.stringify(stored));
  client = createClient('https://testref.supabase.co', 'anon', {
    auth: { storage: localStorage, storageKey: KEY, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: fakeFetch as typeof fetch },
  });
  h.getClient = async () => client;
  render(<AuthProvider><Capture /></AuthProvider>);
  await tick(10);
  expect(auth.user?.id).toBe(stored ? 'u-a' : undefined);
}
/** Taps sign out (`taps` times at once) and runs past the 3 s cap. */
async function run(opts?: SignOutOptions, taps = 1) {
  const outs: SignOutOutcome[] = [];
  await act(async () => { for (let i = 0; i < taps; i++) void auth.signOut(opts).then((o) => outs.push(o)); });
  await tick(3100);
  return outs.join();
}
const expectDeviceClean = async () => {
  expect(Object.keys(localStorage)).toEqual([]);
  expect((await client.auth.getSession()).data.session).toBeNull();
  expect(auth.user).toBeNull();
};
const ALL = { everywhere: true };

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  [revokes, refreshes, calls, refreshedUser] = [[], [], [], 'u-a'];
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const ONCE = ['global old'], REFRESHED = [...ONCE, 'refresh'], TWICE = [...REFRESHED, 'global fresh'];
it.each<[string, Reply[], Reply[], SignOutOutcome, string[], string?]>([
  ['revoked first time', [204], [], 'signed-out', ONCE],
  ...[401, 403, 404].map((s): [string, Reply[], Reply[], SignOutOutcome, string[]] => [`${s}, refresh, revoked`, [s, 204], [200], 'signed-out', TWICE]),
  ['refresh refused', [401], [400], 'signed-out-locally', REFRESHED],
  ['refresh never answers', [401], [HANG], 'signed-out-locally', REFRESHED],
  ['refreshed as another person: theirs is not revoked', [401, 204], [200], 'signed-out-locally', REFRESHED, 'u-b'],
  ...([401, 403, 404, 500, 'throw', HANG] as Reply[]).map((s): [string, Reply[], Reply[], SignOutOutcome, string[]] => [`retry: ${String(s)}`, [401, s], [200], 'signed-out-locally', TWICE]),
  ...([500, 'throw', HANG] as Reply[]).map((s): [string, Reply[], Reply[], SignOutOutcome, string[]] => [`no refresh on ${String(s)}`, [s], [], 'signed-out-locally', ONCE]),
])('all devices, %s', async (_name, revoke, refresh, want, requests, who = 'u-a') => {
  await mount();
  [revokes, refreshes, refreshedUser] = [revoke, refresh, who];
  expect(await run(ALL)).toBe(want);
  expect(calls).toEqual(requests);
  await expectDeviceClean();
});

it.each<Reply>([204, 401, 403, 404, 500, 'throw', HANG])('ordinary sign-out, revoke %s: signed-out, no refresh', async (reply) => {
  await mount();
  revokes = [reply];
  expect(await run()).toBe('signed-out');
  expect(calls).toEqual(['local old']);
  await expectDeviceClean();
});

it.each([[undefined, 'signed-out'], [ALL, 'signed-out-locally']] as const)('no session, %o: %s, nothing sent', async (opts, want) => {
  await mount(null);
  expect(await run(opts)).toBe(want);
  expect(calls).toEqual([]);
});

it('the client never loads: failed, and nothing changes', async () => {
  await mount();
  const before = { ...localStorage };
  expect(Object.keys(before).some((k) => k.endsWith('-auth-token'))).toBe(true);
  h.getClient = () => Promise.reject(new Error('chunk failed'));
  expect(await run(ALL)).toBe('failed');
  expect([calls, auth.user?.id, { ...localStorage }]).toEqual([[], 'u-a', before]);
});

// A refused refresh of an EXPIRED session makes supabase-js emit SIGNED_OUT during step 1 (audit H10).
it.each<Reply>([200, 400])('refresh %s: at the leave step storage is clean and the person still in memory', async (reply) => {
  await mount();
  localStorage.setItem(KEY, JSON.stringify(sessionOf('old', 'u-a', 30)));
  await tick(31_000);
  [revokes, refreshes] = [[401, 204], [reply]];
  let atLeave: unknown;
  const out = await run({ ...ALL, leave: async () => { await new Promise((r) => setTimeout(r, 50)); atLeave = [localStorage.length, auth.user?.id]; } });
  expect(atLeave).toEqual([0, 'u-a']);
  // One refresh, not two: a second one failing would throw the good token away.
  if (reply === 200) expect([out, calls]).toEqual(['signed-out', TWICE]);
  else expect(out).toBe('signed-out-locally');
  await expectDeviceClean();
});

it('a refresh answering after the cap: no retry, and a reload stays signed out', async () => {
  await mount();
  let late: (status: number) => void = () => {};
  [revokes, refreshes] = [[401, 204], [new Promise<number>((r) => { late = r; })]];
  expect(await run(ALL)).toBe('signed-out-locally');
  late(200);
  await tick(100);
  expect(calls).toEqual(REFRESHED);
  await expectDeviceClean();
  cleanup();
  await mount(null);
});

it('a 401 arriving after the cap never touches the session of whoever signed in since', async () => {
  await mount();
  let late: (status: number) => void = () => {};
  [revokes, refreshes] = [[new Promise<number>((r) => { late = r; }), 204], [200]];
  expect(await run(ALL)).toBe('signed-out-locally');
  localStorage.setItem(KEY, JSON.stringify(sessionOf('back-again')));
  late(401);
  await tick(100);
  expect(calls).toEqual(ONCE);
});

it('a second tap while the first runs never shows success for a refused revoke', async () => {
  await mount();
  [revokes, refreshes] = [[401, 401, 401, 401], [400, 400]];
  expect(await run(ALL, 2)).toBe('signed-out-locally,signed-out-locally');
  await expectDeviceClean();
});
