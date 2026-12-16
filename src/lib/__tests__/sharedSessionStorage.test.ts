import { describe, expect, it, vi } from 'vitest';
import {
  createSharedSessionStorage, markSignedOut, clearSignedOutMarker, splitSessionValue,
  SHARED_SESSION_CHUNK_CHARS, encodeSessionValue, type SharedSessionDeps,
} from '@/lib/sharedSessionStorage';

const KEY = 'sb-stsdtacfauprzrdebmzg-auth-token';

/** A fake cookie jar: name=value store; Max-Age=0 deletes; records every raw set. */
function fakeJar(opts: { blocked?: boolean; maxCookie?: number } = {}) {
  const store = new Map<string, string>();
  const sets: string[] = [];
  return {
    store, sets,
    get: () => [...store].map(([k, v]) => `${k}=${v}`).join('; '),
    set: (c: string) => {
      sets.push(c);
      if (opts.blocked) return;
      if (opts.maxCookie && c.length > opts.maxCookie) return;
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

function setup(host: string, over: Partial<SharedSessionDeps> & { jar?: ReturnType<typeof fakeJar> } = {}) {
  const jar = over.jar ?? fakeJar();
  const local = fakeLocal();
  const deps = { host, isSecure: true, cookieJar: jar, local, enabled: true, ...over };
  return { jar, local, deps, s: createSharedSessionStorage(deps) };
}

const session = (rt: string, pad = 0) =>
  JSON.stringify({ access_token: 'fake.' + 'a'.repeat(pad), refresh_token: rt, expires_at: 1, expires_in: 3600, token_type: 'bearer', user: { id: 'u1' } });

const b64url = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** A session whose access token is a JWT carrying session_id (signature is fake). */
const withSessionId = (rt: string, sid: string) =>
  JSON.stringify({ access_token: `${b64url({ alg: 'HS256' })}.${b64url({ sub: 'u1', session_id: sid })}.sig`, refresh_token: rt, expires_at: 1, user: { id: 'u1' } });

// Real shape (survey 2026-12-16, 172 users): user_metadata up to 338 chars, app_metadata 45,
// one identity with identity_data up to 338. The access token JWT also carries user_metadata.
const meta = { email: 'x'.repeat(30) + '@example.com', email_verified: true, full_name: 'F'.repeat(40), first_name: 'F'.repeat(20), last_name: 'L'.repeat(20), phone_verified: false, sub: '00000000-0000-0000-0000-000000000000', avatar_url: 'https://example.com/' + 'p'.repeat(32) };
const jwtPayload = btoa(JSON.stringify({ aud: 'authenticated', exp: 1, iat: 1, iss: 'https://example.supabase.co/auth/v1', sub: meta.sub, email: meta.email, phone: '', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: meta, role: 'authenticated', aal: 'aal1', amr: [{ method: 'password', timestamp: 1 }], session_id: meta.sub, is_anonymous: false }));
const REAL_SHAPE = JSON.stringify({
  access_token: 'eyJhbGciOiJIUzI1NiIsImtpZCI6ImZha2UiLCJ0eXAiOiJKV1QifQ.' + jwtPayload + '.' + 's'.repeat(43),
  token_type: 'bearer', expires_in: 3600, expires_at: 1765850000, refresh_token: 'fakerefresh12',
  user: {
    id: meta.sub, aud: 'authenticated', role: 'authenticated', email: meta.email, email_confirmed_at: '2026-01-01T00:00:00.000000Z', phone: '',
    confirmation_sent_at: '2026-01-01T00:00:00.000000Z', confirmed_at: '2026-01-01T00:00:00.000000Z', last_sign_in_at: '2026-01-01T00:00:00.000000Z',
    app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: meta,
    identities: [{ identity_id: meta.sub, id: meta.sub, user_id: meta.sub, identity_data: meta, provider: 'email', last_sign_in_at: '2026-01-01T00:00:00.000000Z', created_at: '2026-01-01T00:00:00.000000Z', updated_at: '2026-01-01T00:00:00.000000Z', email: meta.email }],
    created_at: '2026-01-01T00:00:00.000000Z', updated_at: '2026-01-01T00:00:00.000000Z', is_anonymous: false,
  },
});

describe('sharedSessionStorage', () => {
  it('switch off = plain localStorage, no cookie written', () => {
    const { s, jar, local } = setup('www.bachatacalendar.co.uk', { enabled: false });
    s.setItem(KEY, session('r1'));
    expect(s.getItem(KEY)).toBe(session('r1'));
    s.removeItem(KEY);
    expect(local.m.size).toBe(0);
    expect(jar.sets).toEqual([]);
  });

  it.each(['localhost', 'bachata-website-git-x.vercel.app', 'bachatacalendar.co.uk.evil.com'])('non-site host %s never writes a Domain cookie', (host) => {
    const { s, jar } = setup(host);
    s.setItem(KEY, session('r1'));
    expect(s.getItem(KEY)).toBe(session('r1'));
    markSignedOut(setup(host, { jar }).deps);
    expect(jar.sets.filter((c) => c.includes('Domain='))).toEqual([]);
  });

  it('non-auth keys pass straight to localStorage', () => {
    const { s, jar } = setup('www.bachatacalendar.co.uk');
    s.setItem('other', 'v');
    expect(s.getItem('other')).toBe('v');
    expect(jar.sets).toEqual([]);
  });

  it('chunk roundtrip with a 3 KB value, attributes as briefed, readable from a subdomain', () => {
    const { s, jar } = setup('www.bachatacalendar.co.uk');
    const v = session('r1', 3000);
    s.setItem(KEY, v);
    expect(Number(jar.store.get('bc_sess.n')!.split('.')[0])).toBe(2);
    for (const [k, val] of jar.store) if (k.startsWith('bc_sess.') && k !== 'bc_sess.n') expect(val.length).toBeLessThanOrEqual(SHARED_SESSION_CHUNK_CHARS + 8);
    const set0 = jar.sets.find((c) => c.startsWith('bc_sess.0='))!;
    expect(set0).toContain('Domain=.bachatacalendar.co.uk; Path=/; Max-Age=7776000; SameSite=Lax; Secure');
    expect(set0).not.toMatch(/HttpOnly/i);
    expect(setup('night.bachatacalendar.co.uk', { jar }).s.getItem(KEY)).toBe(v);
    // shrinking deletes surplus chunks
    s.setItem(KEY, session('r2'));
    expect([...jar.store.keys()].filter((k) => /^bc_sess\.\d+$/.test(k))).toEqual(['bc_sess.0']);
  });

  it('a missing chunk = signed out, all chunks cleaned, no throw', () => {
    const { s, jar } = setup('night.bachatacalendar.co.uk');
    s.setItem(KEY, session('r1', 3000));
    jar.store.delete('bc_sess.1');
    const other = setup('night.bachatacalendar.co.uk', { jar });
    expect(other.s.getItem(KEY)).toBeNull();
    expect([...jar.store.keys()].filter((k) => k.startsWith('bc_sess'))).toEqual([]);
  });

  it('www migrates its localStorage session into the cookie and keeps the local copy', () => {
    const { s, jar, local } = setup('www.bachatacalendar.co.uk');
    local.setItem(KEY, session('r1'));
    expect(s.getItem(KEY)).toBe(session('r1'));
    expect(jar.store.get('bc_sess.n')).toMatch(/^1\./);
    expect(local.getItem(KEY)).toBe(session('r1'));
  });

  it('subdomain: the cookie wins over an old local copy, which is removed', () => {
    const jar = fakeJar();
    setup('www.bachatacalendar.co.uk', { jar }).s.setItem(KEY, session('new'));
    const sub = setup('night.bachatacalendar.co.uk', { jar });
    sub.local.setItem(KEY, session('old'));
    expect(sub.s.getItem(KEY)).toBe(session('new'));
    expect(sub.local.getItem(KEY)).toBeNull();
  });

  it('subdomain with no cookie keeps its checkout session and does not migrate it', () => {
    const { s, jar, local } = setup('night.bachatacalendar.co.uk');
    local.setItem(KEY, session('checkout'));
    expect(s.getItem(KEY)).toBe(session('checkout'));
    expect(jar.store.has('bc_sess.n')).toBe(false);
  });

  it('bc_out blocks a www localStorage copy from signing back in', () => {
    const jar = fakeJar();
    const www = setup('www.bachatacalendar.co.uk', { jar });
    www.local.setItem(KEY, session('r1'));
    markSignedOut(setup('night.bachatacalendar.co.uk', { jar }).deps);
    expect(jar.store.get('bc_out')).toBe('1');
    expect(www.s.getItem(KEY)).toBeNull();
    expect(www.local.getItem(KEY)).toBeNull();
    expect(jar.store.has('bc_sess.n')).toBe(false);
  });

  it('markSignedOut removes only the sb-* keys of this host', () => {
    const { deps, local } = setup('www.bachatacalendar.co.uk');
    local.setItem(KEY, 'x'); local.setItem(`${KEY}-code-verifier`, 'y'); local.setItem('keep', 'z');
    markSignedOut(deps);
    expect([...local.m.keys()]).toEqual(['keep']);
  });

  it('setItem clears bc_out; clearSignedOutMarker clears it too', () => {
    const { s, jar, deps } = setup('www.bachatacalendar.co.uk');
    markSignedOut(deps);
    s.setItem(KEY, session('r1'));
    expect(jar.store.has('bc_out')).toBe(false);
    expect(s.getItem(KEY)).toBe(session('r1'));
    markSignedOut(deps);
    clearSignedOutMarker(deps);
    expect(jar.store.has('bc_out')).toBe(false);
  });

  it('a stale tab removeItem does not delete a newer shared cookie; the current tab does', () => {
    const jar = fakeJar();
    const stale = setup('www.bachatacalendar.co.uk', { jar });
    stale.s.setItem(KEY, session('r1'));
    const fresh = setup('night.bachatacalendar.co.uk', { jar });
    fresh.s.setItem(KEY, session('r2'));
    expect(stale.s.getItem(KEY)).toBe(session('r2')); // a later read does not move what the stale tab holds
    stale.s.removeItem(KEY);
    expect(fresh.s.getItem(KEY)).toBe(session('r2'));
    fresh.s.removeItem(KEY);
    expect(jar.store.has('bc_sess.n')).toBe(false);
    expect(jar.store.get('bc_out')).toBe('1'); // so www cannot migrate its local copy back
    expect(stale.s.getItem(KEY)).toBeNull();
  });

  it('signed out elsewhere: a background refresh in an old tab does not sign everyone back in', () => {
    const jar = fakeJar();
    const old = setup('night.bachatacalendar.co.uk', { jar });
    old.s.setItem(KEY, session('r1'));
    markSignedOut(setup('www.bachatacalendar.co.uk', { jar }).deps);
    old.s.setItem(KEY, session('r1b')); // token refresh
    expect(jar.store.get('bc_out')).toBe('1');
    expect(jar.store.has('bc_sess.n')).toBe(false);
  });

  it('a read between another tab\'s chunk writes (mixed generations) is not a sign-out', () => {
    const jar = fakeJar();
    const writer = setup('www.bachatacalendar.co.uk', { jar });
    writer.s.setItem(KEY, session('r1', 3000));
    jar.store.set('bc_sess.0', 'zzzzzz.' + jar.store.get('bc_sess.0')!.split('.')[1]);
    const reader = setup('night.bachatacalendar.co.uk', { jar });
    reader.local.setItem(KEY, session('own'));
    expect(reader.s.getItem(KEY)).toBe(session('own'));
    expect(jar.store.has('bc_sess.n')).toBe(true);
  });

  // Slice 3: a new sign-in in a tab that still holds an old session is told apart from a refresh by the
  // access token session_id (a refresh keeps it, a sign-in gets a new one).
  it('stale tab holding s1, signed out elsewhere, signs in again with no read between: s2 is shared', () => {
    const jar = fakeJar();
    const tab = setup('night.bachatacalendar.co.uk', { jar });
    tab.s.setItem(KEY, withSessionId('r1', 's1'));
    markSignedOut(setup('www.bachatacalendar.co.uk', { jar }).deps);
    tab.s.setItem(KEY, withSessionId('r2', 's2'));
    expect(jar.store.has('bc_out')).toBe(false);
    expect(setup('www.bachatacalendar.co.uk', { jar }).s.getItem(KEY)).toBe(withSessionId('r2', 's2'));
  });

  // Review 3333-r1: ids already seen are never a "new sign-in", however late the save lands.
  it.each([
    ['sign-out lands, then the old save', false],
    ['sign-out lands, a read, then the old save', true],
  ])('a session adopted from another host stays signed out (updateUser in flight): %s', (_n, readFirst) => {
    const jar = fakeJar();
    const tab = setup('night.bachatacalendar.co.uk', { jar });
    tab.s.setItem(KEY, withSessionId('r1', 's1'));
    setup('www.bachatacalendar.co.uk', { jar }).s.setItem(KEY, withSessionId('r2', 's2'));
    expect(tab.s.getItem(KEY)).toBe(withSessionId('r2', 's2'));
    markSignedOut(setup('www.bachatacalendar.co.uk', { jar }).deps);
    if (readFirst) expect(tab.s.getItem(KEY)).toBeNull();
    tab.s.setItem(KEY, withSessionId('r2', 's2'));
    expect(jar.store.get('bc_out')).toBe('1');
    expect(jar.store.has('bc_sess.n')).toBe(false);
  });

  it('same session_id refresh after a sign-out elsewhere: marker stays, no cookie', () => {
    const jar = fakeJar();
    const tab = setup('night.bachatacalendar.co.uk', { jar });
    tab.s.setItem(KEY, withSessionId('r1', 's1'));
    markSignedOut(setup('www.bachatacalendar.co.uk', { jar }).deps);
    tab.s.setItem(KEY, withSessionId('r1b', 's1'));
    expect(jar.store.get('bc_out')).toBe('1');
    expect(jar.store.has('bc_sess.n')).toBe(false);
  });

  it.each([
    ['new value has no access_token', withSessionId('r1', 's1'), JSON.stringify({ refresh_token: 'r2' })],
    ['new value has a garbage access_token', withSessionId('r1', 's1'), JSON.stringify({ access_token: 'x.!!!.y', refresh_token: 'r2' })],
    ['new token payload has no session_id', withSessionId('r1', 's1'), session('r2')],
    ['held value has no session_id', session('r1'), withSessionId('r2', 's2')],
    ['new value is not JSON', withSessionId('r1', 's1'), 'not json'],
  ])('%s after a sign-out elsewhere: marker stays, no throw', (_name, held, next) => {
    const jar = fakeJar();
    const tab = setup('night.bachatacalendar.co.uk', { jar });
    tab.s.setItem(KEY, held);
    markSignedOut(setup('www.bachatacalendar.co.uk', { jar }).deps);
    expect(() => tab.s.setItem(KEY, next)).not.toThrow();
    expect(jar.store.get('bc_out')).toBe('1');
    expect(jar.store.has('bc_sess.n')).toBe(false);
  });

  it('a 3-chunk session (over the 2-chunk ceiling) stays in localStorage only', () => {
    const { s, jar, local } = setup('www.bachatacalendar.co.uk');
    const v = session('r1', 5000);
    expect(splitSessionValue(v).length).toBe(3);
    s.setItem(KEY, v);
    expect(local.getItem(KEY)).toBe(v);
    expect([...jar.store.keys()].filter((k) => k.startsWith('bc_sess'))).toEqual([]);
  });

  // B1 (review 3326-r1): a tab left open across a sign-out elsewhere can sign in again.
  it('signed out in tab A, tab B reads signed out, then a sign-in in tab B sticks', () => {
    const jar = fakeJar();
    const a = setup('www.bachatacalendar.co.uk', { jar });
    const b = setup('www.bachatacalendar.co.uk', { jar });
    a.s.setItem(KEY, session('r1'));
    expect(b.s.getItem(KEY)).toBe(session('r1'));
    a.s.removeItem(KEY);
    expect(jar.store.get('bc_out')).toBe('1');
    expect(b.s.getItem(KEY)).toBeNull();
    b.s.setItem(KEY, session('r2'));
    expect(b.s.getItem(KEY)).toBe(session('r2'));
    expect(jar.store.has('bc_out')).toBe(false);
    expect(jar.store.get('bc_sess.n')).toMatch(/^1\./);
  });

  // S2 (review 3326-r1): valid JSON that is not a session is garbage, never a reason to drop www's copy.
  it.each(['123', '{}'])('a planted cookie %s is deleted and www migrates its own session back', (junk) => {
    const jar = fakeJar();
    jar.store.set('bc_sess.n', '1.gg');
    jar.store.set('bc_sess.0', 'gg.' + encodeSessionValue(junk));
    const www = setup('www.bachatacalendar.co.uk', { jar });
    www.local.setItem(KEY, session('good'));
    expect(setup('night.bachatacalendar.co.uk', { jar }).s.getItem(KEY)).toBeNull();
    jar.store.set('bc_sess.n', '1.gg');
    jar.store.set('bc_sess.0', 'gg.' + encodeSessionValue(junk));
    expect(www.s.getItem(KEY)).toBe(session('good'));
    expect(www.local.getItem(KEY)).toBe(session('good'));
    expect(setup('night.bachatacalendar.co.uk', { jar }).s.getItem(KEY)).toBe(session('good'));
  });

  // S3 (review 3326-r1): a write whose read-back is torn by another writer deletes nothing.
  it('a torn read-back after a write returns without deleting the other writer\'s cookies', () => {
    const jar = fakeJar();
    const set = jar.set;
    const other = splitSessionValue(session('theirs', 3000));
    jar.set = (c: string) => {
      set(c);
      // Another origin writes its chunk 0 just after this tab writes its count cookie.
      if (c.startsWith('bc_sess.n=') && !/Max-Age=0(;|$)/.test(c)) set(`bc_sess.0=other.${other[0]}; Max-Age=60`);
    };
    const { s, local } = setup('www.bachatacalendar.co.uk', { jar });
    s.setItem(KEY, session('mine', 3000));
    expect(local.getItem(KEY)).toBe(session('mine', 3000));
    expect(jar.store.get('bc_sess.0')).toBe(`other.${other[0]}`);
    expect(jar.store.has('bc_sess.n')).toBe(true);
    expect(jar.store.has('bc_sess.1')).toBe(true);
    expect(jar.sets.filter((c) => /^bc_sess\.(n|\d+)=/.test(c) && /Max-Age=0(;|$)/.test(c))).toEqual([]);
  });

  it('cookies blocked: localStorage behaviour, no throw', () => {
    const { s, local } = setup('www.bachatacalendar.co.uk', { jar: fakeJar({ blocked: true }) });
    s.setItem(KEY, session('r1'));
    expect(s.getItem(KEY)).toBe(session('r1'));
    s.removeItem(KEY);
    expect(local.m.size).toBe(0);
  });

  it('a throwing cookie jar never throws out of a method', () => {
    const bad = { get: () => { throw new Error('x'); }, set: () => { throw new Error('x'); } };
    const { s } = setup('www.bachatacalendar.co.uk', { cookieJar: bad });
    expect(() => { s.setItem(KEY, session('r1')); s.getItem(KEY); s.removeItem(KEY); }).not.toThrow();
  });

  it('a refused chunk (size) keeps localStorage and does not throw', () => {
    const { s, jar, local } = setup('www.bachatacalendar.co.uk', { jar: fakeJar({ maxCookie: 200 }) });
    s.setItem(KEY, session('r1', 2000));
    expect(local.getItem(KEY)).toBe(session('r1', 2000));
    expect(jar.store.has('bc_sess.n')).toBe(false);
  });

  // MEASURED (handover): the largest prod shape is 3824 cookie bytes in total (2829-char JSON), just OVER the brief's
  // 3800 line; it spans 2 chunks. Each chunk stays well under the 4096-byte per-cookie browser limit.
  it('real-shape session: measured cookie bytes, every chunk under 4096', () => {
    expect(JSON.stringify(meta).length).toBeLessThanOrEqual(338);
    const chunks = splitSessionValue(REAL_SHAPE);
    const bytes = chunks.reduce((n, c, i) => n + `bc_sess.${i}=abcdef.`.length + c.length, 0) + `bc_sess.n=${chunks.length}.abcdef`.length;
    console.log(`[shared-session] real-shape JSON ${REAL_SHAPE.length} chars -> ${chunks.length} chunks, ${bytes} cookie bytes`);
    for (const c of chunks) expect(c.length + 19).toBeLessThan(4096);
    expect(bytes).toBeLessThan(4500);
    const { s, jar } = setup('www.bachatacalendar.co.uk');
    s.setItem(KEY, REAL_SHAPE);
    expect(setup('night.bachatacalendar.co.uk', { jar }).s.getItem(KEY)).toBe(REAL_SHAPE);
  });

  // N4: a size refusal logs ONE warning per page (fresh module = fresh page), sizes only, never a value.
  it('warns once per page when a session is refused for size, without printing any value', async () => {
    vi.resetModules();
    const fresh = await import('@/lib/sharedSessionStorage');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const deps = { host: 'www.bachatacalendar.co.uk', isSecure: true, cookieJar: fakeJar(), local: fakeLocal(), enabled: true };
      const s = fresh.createSharedSessionStorage(deps);
      const big = session('secret-refresh-xyz', 5000);
      s.setItem(KEY, big);
      s.setItem(KEY, session('secret-refresh-xyz', 6000));
      fresh.createSharedSessionStorage(deps).setItem(KEY, big);
      expect(warn).toHaveBeenCalledTimes(1);
      const msg = warn.mock.calls.flat().map(String).join(' ');
      expect(msg).toMatch(/too large/);
      expect(msg).not.toMatch(/secret-refresh|fake\.|bc_sess\.\d=|aaaa/);
      expect(deps.local.getItem(KEY)).toBe(big);
    } finally {
      warn.mockRestore();
    }
  });
});
