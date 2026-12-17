// Several emails C1a: sign-in swap. A sign-in made with a person's second
// email is moved onto their main account by the `account-signin-swap` edge
// function. Behind flags.severalEmails (the gate is only mounted when ON).
// Never log an email, token or token_hash here.
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

/** The app's one sign-out (useAuth): it also clears the person's data from this browser. */
export type SwapSignOut = () => Promise<unknown>;
export type SwapResult = 'none' | 'swapped' | 'failed';
export type SwapPhase = 'idle' | 'opening' | 'failed';
export interface SwapState { phase: SwapPhase; maskedEmail: string }

const FRESH_SECONDS = 600;
/** verifyOtp gets this long before the swap counts as failed (screen 15 has no button). */
export const VERIFY_LIMIT_MS = 15_000;
/** Each ask to account-signin-swap is aborted after this long (functions-js `timeout`). */
export const ASK_LIMIT_MS = 10_000;

let state: SwapState = { phase: 'idle', maskedEmail: '' };
const listeners = new Set<(s: SwapState) => void>();
const inFlight = new Map<string, Promise<SwapResult>>();
const settled = new Set<string>();
/** Bumped by every forgetSettledSwaps: an ask that outlives a sign-out must not settle its id. */
let signOuts = 0;
/** Address of the last session swapped away (memory only, never stored or logged). */
let swappedFrom = '';

export function getSwapState(): SwapState {
  return state;
}

export function subscribeSwapState(fn: (s: SwapState) => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function setSwapPhase(phase: SwapPhase, maskedEmail = ''): void {
  state = { phase, maskedEmail };
  listeners.forEach((fn) => fn(state));
}

/** First 2 characters + bullets + @domain. */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '';
  const at = email.lastIndexOf('@');
  if (at < 0) return `${email.slice(0, 2)}••••`;
  return `${email.slice(0, 2)}••••${email.slice(at)}`;
}

/** Fresh = the access token's amr has an otp or magiclink entry under 600 s old. */
export function isFreshSignIn(session: Session, nowMs: number = Date.now()): boolean {
  try {
    const part = session.access_token.split('.')[1];
    if (!part) return false;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))) as {
      amr?: Array<{ method?: string; timestamp?: number }>;
    };
    const nowS = nowMs / 1000;
    return (payload.amr ?? []).some(
      (e) => (e.method === 'otp' || e.method === 'magiclink')
        && typeof e.timestamp === 'number'
        && nowS - e.timestamp < FRESH_SECONDS,
    );
  } catch {
    return false;
  }
}

type Answer =
  | { kind: 'answer'; data: { ok?: boolean; joined?: boolean; token_hash?: string; type?: string } | null }
  | { kind: 'http-error'; status: number | undefined }
  | { kind: 'no-answer' };

async function askOnce(): Promise<Answer> {
  try {
    // An ask that never answers must not hold the screen: the abort lands in no-answer below.
    const { data, error } = await supabase.functions.invoke('account-signin-swap', { method: 'POST', timeout: ASK_LIMIT_MS });
    if (!error) return { kind: 'answer', data: (data ?? null) as never };
    const ctx = (error as { context?: unknown }).context;
    const status = ctx instanceof Response ? ctx.status : undefined;
    // A 404 means the function is not deployed: treat as no answer.
    if ((error as { name?: string }).name === 'FunctionsHttpError' && status !== 404) return { kind: 'http-error', status };
    return { kind: 'no-answer' };
  } catch {
    return { kind: 'no-answer' };
  }
}

async function fail(signOut: SwapSignOut): Promise<SwapResult> {
  try { await signOut(); } catch { /* the failed screen shows either way */ }
  setSwapPhase('failed');
  return 'failed';
}

function withLimit<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('verify_timeout')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/** One ask per browser, not per page: tabs share the session, so they share this lock. */
function withBrowserLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? (navigator as Partial<Navigator>).locks : undefined;
  if (!locks || typeof locks.request !== 'function') return fn(); // no Web Locks: today's behaviour
  return locks.request('account-swap', fn) as Promise<T>;
}

/** The user id of the session stored now (another tab may have swapped or signed out). */
async function storedUserId(): Promise<string | null | undefined> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return undefined; // unknown: carry on as before
  }
}

async function run(session: Session, signOut: SwapSignOut): Promise<SwapResult> {
  const userId = session.user.id;
  const current = await storedUserId();
  // Another tab already swapped (or signed out): never touch the session it stored.
  if (current !== undefined && current !== userId) return 'none';
  if (settled.has(userId)) return 'none';
  const signOutsAtAsk = signOuts;
  let answer = await askOnce();
  if (answer.kind === 'no-answer') answer = await askOnce();

  if (answer.kind === 'no-answer') {
    // Page reload of an existing session: keep it, ask again next time.
    return isFreshSignIn(session) ? fail(signOut) : 'none';
  }
  // Old session + server error keeps the session (the server never swaps an old
  // session anyway); only a fresh sign-in or a 403 refusal signs out.
  if (answer.kind === 'http-error') {
    return (answer.status === 403 || isFreshSignIn(session)) ? fail(signOut) : 'none';
  }

  const data = answer.data;
  if (!data || data.ok !== true) return fail(signOut);
  if (!data.joined) {
    // A sign-out while the ask was out: the next sign-in must be asked again.
    if (signOuts === signOutsAtAsk) settled.add(userId);
    return 'none';
  }
  if (!data.token_hash) return fail(signOut);

  setSwapPhase('opening', maskEmail(session.user.email));
  try {
    const { data: verified, error } = await withLimit(supabase.auth.verifyOtp({
      token_hash: data.token_hash,
      type: (data.type ?? 'email') as 'email',
    }), VERIFY_LIMIT_MS);
    if (error) return fail(signOut);
    // Never cache the doorway (second-email) id: a later sign-in with it must be asked and swapped again.
    const newId = verified?.user?.id ?? verified?.session?.user?.id;
    if (newId) settled.add(newId);
    swappedFrom = (session.user.email ?? '').trim().toLowerCase();
    setSwapPhase('idle');
    return 'swapped';
  } catch {
    return fail(signOut);
  }
}

/** SIGNED_OUT: forget every settled id, so the next sign-in is asked again (no supabase call: safe in the auth callback). */
export function forgetSettledSwaps(): void {
  signOuts += 1;
  settled.clear();
  swappedFrom = '';
}

/** C1c: true when the session swapped away last was this address (a lost-reply check). Memory only. */
export function wasSwappedFrom(email: string): boolean {
  const e = (email ?? '').trim().toLowerCase();
  return e !== '' && e === swappedFrom;
}

/** One flight per user id; a user id that answered joined:false (or was swapped into) is not asked again until a sign-out. */
export function settleAccountSwap(session: Session | null | undefined, signOut: SwapSignOut): Promise<SwapResult> {
  if (!session?.user?.id) return Promise.resolve('none');
  const userId = session.user.id;
  if (settled.has(userId)) return Promise.resolve('none');
  const existing = inFlight.get(userId);
  if (existing) return existing;
  const p = withBrowserLock(() => run(session, signOut)).finally(() => { inFlight.delete(userId); });
  inFlight.set(userId, p);
  return p;
}

// C1b: sign-in steps (AuthCallback, the typed-code screen) wait for the swap.
let registeredSignOut: SwapSignOut | null = null;
const signOutWaiters = new Set<(fn: SwapSignOut) => void>();
/** How long a sign-in step waits for the gate to register the app signOut. */
export const SIGN_OUT_WAIT_MS = 5_000;

/** The gate registers the app's signOut (it clears the person's data too). Returns the unregister. */
export function registerSwapSignOut(fn: SwapSignOut): () => void {
  registeredSignOut = fn;
  signOutWaiters.forEach((w) => w(fn));
  signOutWaiters.clear();
  return () => { if (registeredSignOut === fn) registeredSignOut = null; };
}

/** The registered app signOut, waiting at most SIGN_OUT_WAIT_MS; null = none (never a direct supabase signOut). */
function waitForSignOut(): Promise<SwapSignOut | null> {
  if (registeredSignOut) return Promise.resolve(registeredSignOut);
  return new Promise((resolve) => {
    const waiter = (fn: SwapSignOut) => { clearTimeout(t); resolve(fn); };
    const t = setTimeout(() => { signOutWaiters.delete(waiter); resolve(null); }, SIGN_OUT_WAIT_MS);
    signOutWaiters.add(waiter);
  });
}

async function readSession(): Promise<Session | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session ?? null;
  } catch {
    return null;
  }
}

/**
 * The session sign-in steps may act on: after any swap to the main account.
 * null means stop: the gate shows the failed screen, or the person was signed out elsewhere.
 */
export async function sessionAfterSwap(): Promise<Session | null> {
  const session = await readSession();
  if (!session) return null;
  const signOut = await waitForSignOut();
  if (!signOut) return null;
  const result = await settleAccountSwap(session, signOut);
  if (result === 'failed') return null;
  return readSession();
}

/** Test-only reset of module state. */
export function __resetAccountSwapForTests(): void {
  registeredSignOut = null;
  signOutWaiters.clear();
  inFlight.clear();
  settled.clear();
  swappedFrom = '';
  listeners.clear();
  state = { phase: 'idle', maskedEmail: '' };
}
