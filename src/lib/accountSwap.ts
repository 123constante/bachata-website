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

let state: SwapState = { phase: 'idle', maskedEmail: '' };
const listeners = new Set<(s: SwapState) => void>();
const inFlight = new Map<string, Promise<SwapResult>>();
const settled = new Set<string>();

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
  | { kind: 'http-error' }
  | { kind: 'no-answer' };

async function askOnce(): Promise<Answer> {
  try {
    const { data, error } = await supabase.functions.invoke('account-signin-swap', { method: 'POST' });
    if (!error) return { kind: 'answer', data: (data ?? null) as never };
    const ctx = (error as { context?: unknown }).context;
    const status = ctx instanceof Response ? ctx.status : undefined;
    // A 404 means the function is not deployed: treat as no answer.
    if ((error as { name?: string }).name === 'FunctionsHttpError' && status !== 404) return { kind: 'http-error' };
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

async function run(session: Session, signOut: SwapSignOut): Promise<SwapResult> {
  const userId = session.user.id;
  let answer = await askOnce();
  if (answer.kind === 'no-answer') answer = await askOnce();

  if (answer.kind === 'no-answer') {
    // Page reload of an existing session: keep it, ask again next time.
    return isFreshSignIn(session) ? fail(signOut) : 'none';
  }
  if (answer.kind === 'http-error') return fail(signOut);

  const data = answer.data;
  if (!data || data.ok !== true) return fail(signOut);
  if (!data.joined) {
    settled.add(userId);
    return 'none';
  }
  if (!data.token_hash) return fail(signOut);

  setSwapPhase('opening', maskEmail(session.user.email));
  try {
    const { data: verified, error } = await supabase.auth.verifyOtp({
      token_hash: data.token_hash,
      type: (data.type ?? 'email') as 'email',
    });
    if (error) return fail(signOut);
    settled.add(userId);
    const newId = verified?.user?.id ?? verified?.session?.user?.id;
    if (newId) settled.add(newId);
    setSwapPhase('idle');
    return 'swapped';
  } catch {
    return fail(signOut);
  }
}

/** One flight per user id; a user id that answered joined:false (or was swapped into) is never asked again this page load. */
export function settleAccountSwap(session: Session | null | undefined, signOut: SwapSignOut): Promise<SwapResult> {
  if (!session?.user?.id) return Promise.resolve('none');
  const userId = session.user.id;
  if (settled.has(userId)) return Promise.resolve('none');
  const existing = inFlight.get(userId);
  if (existing) return existing;
  const p = run(session, signOut).finally(() => { inFlight.delete(userId); });
  inFlight.set(userId, p);
  return p;
}

/** Test-only reset of module state. */
export function __resetAccountSwapForTests(): void {
  inFlight.clear();
  settled.clear();
  listeners.clear();
  state = { phase: 'idle', maskedEmail: '' };
}
