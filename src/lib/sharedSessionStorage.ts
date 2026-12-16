// Shared session storage (shared-session arc, slice 1; flag `sharedSession`, default OFF).
//
// The Supabase session lives in localStorage, which is per origin, so a person
// signed in on www is signed out on <label>.bachatacalendar.co.uk. This module is
// a supabase-js `storage` adapter that ALSO keeps the sb-*-auth-token value in a
// Domain=.bachatacalendar.co.uk cookie (chunked: bc_sess.0, bc_sess.1, ... plus a
// count cookie bc_sess.n) so every subdomain reads the same session.
//
// Slice 1: NOT imported by client.ts or anything else yet (slice 2 wires it).
// Slice 2a: client.ts now uses it as the Supabase auth.storage (switch still off).
// Switch off, a non-site host (preview, localhost, vercel.app) or blocked
// cookies = plain localStorage exactly as today; no Domain cookie is written.
// No method ever throws: every failure falls back to localStorage behaviour.

import { flags } from '@/lib/featureFlags';
import { isEventSubdomain, isSiteHost } from '@/lib/signedInHint';

const SITE_DOMAIN = 'bachatacalendar.co.uk';
const SESSION_COOKIE = 'bc_sess';
const COUNT_COOKIE = `${SESSION_COOKIE}.n`;
const PROBE_COOKIE = `${SESSION_COOKIE}.t`;
const SIGNED_OUT_COOKIE = 'bc_out';
/** 90 days, in seconds. */
const SHARED_SESSION_MAX_AGE_S = 7776000;
/** Longest value of one chunk cookie, in characters (base64url is cookie-safe). */
export const SHARED_SESSION_CHUNK_CHARS = 3000;
/**
 * A session larger than this many chunks (~6 KB of Cookie header on every request to every host) is refused
 * (kept in localStorage only). The measured real-shape maximum is 3824 bytes, 2 chunks.
 */
const MAX_CHUNKS = 2;
/** Only the Supabase session key is shared; every other key is plain localStorage. */
const AUTH_KEY = /^sb-.+-auth-token$/;
/** Every key of this host's Supabase auth state (session, code verifier, user). */
const SB_KEY = /^sb-/;

interface CookieJar {
  /** The document.cookie string ("a=1; b=2"). */
  get(): string;
  /** One Set-Cookie style assignment, as `document.cookie = value`. */
  set(cookie: string): void;
}

type LocalStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & Partial<Pick<Storage, 'key' | 'length'>>;

export interface SharedSessionDeps {
  host: string;
  isSecure: boolean;
  cookieJar: CookieJar;
  local: LocalStore | null;
  /** The switch. Defaults to flags.sharedSession. */
  enabled: boolean;
}

export interface SharedSessionStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const noJar: CookieJar = { get: () => '', set: () => undefined };

function defaultDeps(): SharedSessionDeps {
  let host = '';
  let isSecure = false;
  let local: LocalStore | null = null;
  try {
    if (typeof location !== 'undefined') {
      host = location.hostname.toLowerCase();
      isSecure = location.protocol === 'https:';
    }
  } catch {
    /* no location: host stays '' (not a site host) */
  }
  try {
    local = typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    local = null;
  }
  const cookieJar: CookieJar =
    typeof document === 'undefined'
      ? noJar
      : { get: () => document.cookie, set: (c: string) => { document.cookie = c; } };
  return { host, isSecure, cookieJar, local, enabled: flags.sharedSession };
}

function resolveDeps(deps?: Partial<SharedSessionDeps>): SharedSessionDeps {
  return { ...defaultDeps(), ...(deps ?? {}) };
}

// ---------- small safe helpers ----------

const lsGet = (d: SharedSessionDeps, k: string): string | null => {
  try { return d.local ? d.local.getItem(k) : null; } catch { return null; }
};
const lsSet = (d: SharedSessionDeps, k: string, v: string): void => {
  try { d.local?.setItem(k, v); } catch { /* quota / blocked: nothing more to do */ }
};
const lsRemove = (d: SharedSessionDeps, k: string): void => {
  try { d.local?.removeItem(k); } catch { /* blocked */ }
};

function readJar(d: SharedSessionDeps): Map<string, string> {
  const out = new Map<string, string>();
  let raw = '';
  try { raw = d.cookieJar.get() ?? ''; } catch { return out; }
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const name = part.slice(0, i).trim();
    if (name && !out.has(name)) out.set(name, part.slice(i + 1).trim());
  }
  return out;
}

/** The Set-Cookie style string for a Domain-wide cookie. Module-private, covered through the adapter. */
function buildSharedCookie(name: string, value: string, maxAge: number, secure: boolean): string {
  const parts = [`${name}=${value}`, `Domain=.${SITE_DOMAIN}`, 'Path=/', `Max-Age=${maxAge}`, 'SameSite=Lax'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function writeCookie(d: SharedSessionDeps, name: string, value: string, maxAge: number): void {
  // Guard: a Domain cookie is only ever written for one of our hosts.
  if (!isSiteHost(d.host)) return;
  try { d.cookieJar.set(buildSharedCookie(name, value, maxAge, d.isSecure)); } catch { /* blocked */ }
}

const deleteCookie = (d: SharedSessionDeps, name: string) => writeCookie(d, name, '', 0);

function deleteSessionCookies(d: SharedSessionDeps, jar = readJar(d)): void {
  for (const name of jar.keys()) {
    if (name === SESSION_COOKIE || name.startsWith(`${SESSION_COOKIE}.`)) deleteCookie(d, name);
  }
}

// ---------- encoding ----------

/** base64url of the UTF-8 bytes of s (no padding). Exported for tests. */
export function encodeSessionValue(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeSessionValue(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** The cookie chunks for a session value. Exported so the handover size test measures the real thing. */
export function splitSessionValue(value: string): string[] {
  const enc = encodeSessionValue(value);
  const chunks: string[] = [];
  for (let i = 0; i < enc.length; i += SHARED_SESSION_CHUNK_CHARS) chunks.push(enc.slice(i, i + SHARED_SESSION_CHUNK_CHARS));
  return chunks.length ? chunks : [''];
}

function refreshTokenOf(value: string | null): string | null {
  if (!value) return null;
  try {
    const o = JSON.parse(value) as { refresh_token?: unknown; currentSession?: { refresh_token?: unknown } } | null;
    const t = o?.refresh_token ?? o?.currentSession?.refresh_token;
    return typeof t === 'string' ? t : null;
  } catch {
    return null;
  }
}

/**
 * The `session_id` claim of the access token JWT in a session value, or null when absent or unreadable.
 * A refresh keeps the id; a new sign-in gets a new one. Never throws.
 */
function sessionIdOf(value: string | null): string | null {
  if (!value) return null;
  try {
    const o = JSON.parse(value) as { access_token?: unknown; currentSession?: { access_token?: unknown } } | null;
    const at = o?.access_token ?? o?.currentSession?.access_token;
    if (typeof at !== 'string') return null;
    const part = at.split('.')[1];
    if (!part) return null;
    const payload = JSON.parse(decodeSessionValue(part)) as { session_id?: unknown } | null;
    const id = payload?.session_id;
    return typeof id === 'string' && id !== '' ? id : null;
  } catch {
    return null;
  }
}

// ---------- cookie session read / write ----------

/** TORN = another tab is mid-write (chunk generations differ): not a sign-out, nothing is deleted. */
const TORN = Symbol('torn');

/**
 * The shared session value, or null. The count cookie is `<n>.<gen>` and every chunk is `<gen>.<data>`,
 * so a reader between another tab's chunk writes sees mixed generations (TORN) instead of corruption.
 * A missing chunk or an unreadable set is deleted (signed out), never thrown.
 */
function readSharedSession(d: SharedSessionDeps, jar = readJar(d)): string | null | typeof TORN {
  const countRaw = jar.get(COUNT_COOKIE);
  if (countRaw === undefined) {
    if (jar.has(`${SESSION_COOKIE}.0`)) deleteSessionCookies(d, jar); // chunks without a count = partial
    return null;
  }
  const [nRaw, gen] = countRaw.split('.');
  const n = Number(nRaw);
  if (!gen || !Number.isInteger(n) || n < 1 || n > MAX_CHUNKS) {
    deleteSessionCookies(d, jar);
    return null;
  }
  let enc = '';
  for (let i = 0; i < n; i++) {
    const c = jar.get(`${SESSION_COOKIE}.${i}`);
    const dot = c ? c.indexOf('.') : -1;
    if (!c || dot < 1) {
      deleteSessionCookies(d, jar);
      return null;
    }
    if (c.slice(0, dot) !== gen) return TORN;
    enc += c.slice(dot + 1);
  }
  try {
    const value = decodeSessionValue(enc);
    const parsed = JSON.parse(value) as { refresh_token?: unknown } | null;
    // Valid JSON that is not a session (planted junk) is garbage too, so www migrates its own copy back.
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)
      || typeof parsed.refresh_token !== 'string' || parsed.refresh_token === '') {
      deleteSessionCookies(d, jar);
      return null;
    }
    return value;
  } catch {
    deleteSessionCookies(d, jar);
    return null;
  }
}

const newGen = (): string => Math.random().toString(36).slice(2, 8) || 'g';

let refusedWarned = false;
/** N4: one console.warn per page when a session is too big to share. Sizes only, never a cookie or token value. */
function warnRefusedOnce(chunkCount: number): void {
  if (refusedWarned) return;
  refusedWarned = true;
  try {
    console.warn(`[shared-session] session too large to share (${chunkCount} chunks > ${MAX_CHUNKS}); kept in localStorage only`);
  } catch {
    /* no console: nothing to do */
  }
}

/** Writes the chunks + count, deletes surplus old chunks, reads back. false = refused (cleaned up). */
function writeSharedSession(d: SharedSessionDeps, value: string): boolean {
  const chunks = splitSessionValue(value);
  if (chunks.length > MAX_CHUNKS) {
    warnRefusedOnce(chunks.length);
    deleteSessionCookies(d);
    return false;
  }
  const before = readJar(d);
  const gen = newGen();
  chunks.forEach((c, i) => writeCookie(d, `${SESSION_COOKIE}.${i}`, `${gen}.${c}`, SHARED_SESSION_MAX_AGE_S));
  writeCookie(d, COUNT_COOKIE, `${chunks.length}.${gen}`, SHARED_SESSION_MAX_AGE_S);
  for (const name of before.keys()) {
    const m = new RegExp(`^${SESSION_COOKIE}\\.(\\d+)$`).exec(name);
    if (m && Number(m[1]) >= chunks.length) deleteCookie(d, name);
  }
  const back = readSharedSession(d);
  if (back === value) return true;
  if (back === TORN) return false; // another writer is mid-write: its cookies are not ours to delete
  deleteSessionCookies(d);
  return false;
}

/** Can this host set and read back a Domain cookie? Probed once per adapter. */
function cookiesWork(d: SharedSessionDeps): boolean {
  try {
    writeCookie(d, PROBE_COOKIE, '1', 60);
    const ok = readJar(d).get(PROBE_COOKIE) === '1';
    deleteCookie(d, PROBE_COOKIE);
    return ok;
  } catch {
    return false;
  }
}

function isShared(d: SharedSessionDeps): boolean {
  return d.enabled === true && isSiteHost(d.host);
}

// ---------- the adapter ----------

export function createSharedSessionStorage(deps?: Partial<SharedSessionDeps>): SharedSessionStorage {
  const d = resolveDeps(deps);
  let probed: boolean | null = null;
  /**
   * The refresh token this tab's client holds: set by setItem and by the FIRST getItem (client init), and
   * cleared by removeItem. Later reads do not move it, so a stale tab cannot adopt a newer token and then
   * wipe it (removeItem), and a held token tells a background refresh apart from a new sign-in (setItem).
   */
  let heldRefreshToken: string | null = null;
  /** The access token session_id of the held session: set and cleared exactly with heldRefreshToken. */
  let heldSessionId: string | null = null;
  let initialised = false;
  /**
   * Every session_id this adapter has read or saved; never cleared. A held id goes stale when the tab adopts
   * another host's session, so "new sign-in" means an id never seen here (review 3333-r1).
   */
  const seenSessionIds = new Set<string>();
  const see = (id: string | null) => {
    if (id !== null) seenSessionIds.add(id);
  };
  const hold = (value: string | null) => {
    see(sessionIdOf(value));
    if (!initialised) {
      heldRefreshToken = refreshTokenOf(value);
      heldSessionId = sessionIdOf(value);
    }
    initialised = true;
    return value;
  };

  const shared = (key: string): boolean => {
    if (!AUTH_KEY.test(key) || !isShared(d)) return false;
    if (probed === null) probed = cookiesWork(d);
    return probed;
  };

  return {
    getItem(key) {
      try {
        if (!shared(key)) return lsGet(d, key);
        const jar = readJar(d);
        if (jar.get(SIGNED_OUT_COOKIE) === '1') {
          // Signed out elsewhere: this tab no longer holds a session, so its next setItem is a new
          // sign-in (writes the cookie, clears bc_out), not a background refresh.
          lsRemove(d, key);
          heldRefreshToken = null;
          heldSessionId = null;
          initialised = true;
          return null;
        }
        const fromCookie = readSharedSession(d, jar);
        const fromLocal = lsGet(d, key);
        if (fromCookie === TORN) return hold(fromLocal); // another tab is mid-write: no migration, no delete
        if (fromCookie !== null) {
          // Cookie wins over an old subdomain copy (www keeps its copy as rollback safety).
          if (fromLocal !== null && fromLocal !== fromCookie && isEventSubdomain(d.host)) lsRemove(d, key);
          return hold(fromCookie);
        }
        if (fromLocal === null) return hold(null);
        // www / apex own the session: one-time migration into the shared cookie.
        // An event subdomain with no cookie keeps its own (checkout) session as today.
        if (!isEventSubdomain(d.host)) writeSharedSession(d, fromLocal);
        return hold(fromLocal);
      } catch {
        return lsGet(d, key);
      }
    },

    setItem(key, value) {
      try {
        lsSet(d, key, value); // dual write: rollback safety, permanent on www
        if (!shared(key)) return;
        const signedOut = readJar(d).get(SIGNED_OUT_COOKIE) === '1';
        const refresh = initialised && heldRefreshToken !== null;
        const prevSessionId = heldSessionId;
        initialised = true;
        heldRefreshToken = refreshTokenOf(value);
        heldSessionId = sessionIdOf(value);
        const seen = heldSessionId !== null && seenSessionIds.has(heldSessionId);
        see(heldSessionId);
        // Signed out elsewhere: only a new sign-in clears the marker. A session_id seen before never is one
        // (a late save of the signed-out session). A tab still holding a session also needs both ids, else
        // this is a refresh: fail closed, the marker stays.
        if (signedOut && (seen || (refresh && (prevSessionId === null || heldSessionId === null)))) return;
        writeSharedSession(d, value); // refused (size / blocked) = localStorage only
        if (signedOut) deleteCookie(d, SIGNED_OUT_COOKIE);
      } catch {
        /* localStorage already written */
      }
    },

    removeItem(key) {
      try {
        lsRemove(d, key);
        if (!shared(key)) return;
        const held = heldRefreshToken;
        heldRefreshToken = null;
        heldSessionId = null;
        initialised = true;
        const current = readSharedSession(d);
        if (current === null || current === TORN) return;
        // Only remove the cookie this tab holds: a stale tab must not wipe a newer shared session.
        // Removing it also leaves the signed-out marker, so www does not migrate its local copy back.
        if (held !== null && refreshTokenOf(current) === held) markSignedOut(d);
      } catch {
        /* localStorage already removed */
      }
    },
  };
}

/** Sign-out everywhere (slice 2 calls it): bc_out=1 Domain-wide, all bc_sess* cookies and this host's sb-* keys gone. */
export function markSignedOut(deps?: Partial<SharedSessionDeps>): void {
  try {
    const d = resolveDeps(deps);
    if (!isShared(d)) return;
    writeCookie(d, SIGNED_OUT_COOKIE, '1', SHARED_SESSION_MAX_AGE_S);
    deleteSessionCookies(d);
    const local = d.local;
    if (local && typeof local.key === 'function' && typeof local.length === 'number') {
      const keys: string[] = [];
      for (let i = 0; i < local.length; i++) {
        const k = local.key(i);
        if (k && SB_KEY.test(k)) keys.push(k);
      }
      keys.forEach((k) => lsRemove(d, k));
    }
  } catch {
    /* never throws */
  }
}

/** Removes the signed-out marker (a new sign-in). */
export function clearSignedOutMarker(deps?: Partial<SharedSessionDeps>): void {
  try {
    const d = resolveDeps(deps);
    if (!isShared(d)) return;
    deleteCookie(d, SIGNED_OUT_COOKIE);
  } catch {
    /* never throws */
  }
}
