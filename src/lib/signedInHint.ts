// Signed-in hint (signin-hint arc, PR1; flag `signinHint`, default OFF).
//
// Event pages live on <name>.bachatacalendar.co.uk. The Supabase session is in
// localStorage, which is per origin, so a subdomain never has it and the header
// used to say "Sign in" to a signed-in person. This cookie is a NON-SECRET note
// ("this phone was signed in on www last time"), shared across the subdomains so
// the header can show the Account icon instead. It holds NO token, id or email:
// the value is always the literal "1". It is not a session (owner pick, Fix 1 A).

import { useEffect, useState } from 'react';
import { flags } from '@/lib/featureFlags';
import { buildSignInHref, sanitizeEventReturnUrl } from '@/lib/authRouting';
import { ACCOUNT_HOME_PATH } from '@/lib/accountRouting';

const SIGNED_IN_HINT_COOKIE = 'bc_hint';
const SITE_DOMAIN = 'bachatacalendar.co.uk';
/** 90 days: the life of every site-wide sign-in cookie. */
export const MAX_AGE_S = 90 * 24 * 60 * 60;

export const currentHost = (): string => {
  try {
    return typeof location === 'undefined' ? '' : location.hostname.toLowerCase();
  } catch {
    return '';
  }
};

/** Exact suffix check: x.bachatacalendar.co.uk.evil.com and evilbachatacalendar.co.uk are NOT ours. */
export function isSiteHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === SITE_DOMAIN || h.endsWith(`.${SITE_DOMAIN}`);
}

/** An event subdomain: one of ours, but not the apex and not www (those own the session). */
export function isEventSubdomain(host: string): boolean {
  const h = host.toLowerCase();
  return h.endsWith(`.${SITE_DOMAIN}`) && h !== `www.${SITE_DOMAIN}`;
}

export const isHttps = (): boolean => {
  try {
    return typeof location !== 'undefined' && location.protocol === 'https:';
  } catch {
    return false;
  }
};

/** One Set-Cookie style string; `siteWide` adds the Domain that every subdomain reads. */
export function buildCookie(name: string, value: string, maxAge: number, secure: boolean, siteWide: boolean): string {
  const parts = [`${name}=${value}`];
  if (siteWide) parts.push(`Domain=.${SITE_DOMAIN}`);
  parts.push('Path=/', `Max-Age=${maxAge}`, 'SameSite=Lax');
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

/** The cookie string for a value and max-age on a host. Exported for tests. */
export function buildHintCookie(host: string, maxAge: number, secure: boolean): string {
  return buildCookie(SIGNED_IN_HINT_COOKIE, maxAge > 0 ? '1' : '', maxAge, secure, isSiteHost(host));
}

const write = (maxAge: number) => {
  try {
    if (typeof document === 'undefined') return;
    document.cookie = buildHintCookie(currentHost(), maxAge, isHttps());
  } catch {
    // Cookies blocked: the header falls back to today's behaviour.
  }
};

export function setSignedInHint(): void {
  write(MAX_AGE_S);
}

export function clearSignedInHint(): void {
  write(0);
}

export function hasSignedInHint(): boolean {
  try {
    if (typeof document === 'undefined') return false;
    return document.cookie.split(';').some((c) => c.trim() === `${SIGNED_IN_HINT_COOKIE}=1`);
  } catch {
    return false;
  }
}

type SessionLike = { user?: { is_anonymous?: boolean | null } | null } | null;

/**
 * Keep the hint in step with a RESOLVED session. A real (non-anonymous) session
 * sets it. A null session clears it only on a host that owns the session (www,
 * apex, localhost, previews): an event subdomain NEVER has the session, so a null
 * there says nothing about the person and must not wipe the note.
 */
export function syncSignedInHint(session: SessionLike, host: string = currentHost()): void {
  if (session) {
    if (session.user && !session.user.is_anonymous) setSignedInHint();
    return;
  }
  if (!isEventSubdomain(host)) clearSignedInHint();
}

/** www owns the session, so the Account target on a subdomain is always this absolute URL. /account decides there: an organiser reaches the organiser home, a dancer the dancer home. */
const WWW_ACCOUNT_URL = `https://www.${SITE_DOMAIN}${ACCOUNT_HOME_PATH}`;

/**
 * One reading of the hint for every surface (header, both menus). Flag `signinHint`
 * off, no cookie, or www = hintAccount false and today's sign-in href. Read after
 * mount so the server HTML and hydration agree.
 */
export function useSignedInHint(here: string): { hintAccount: boolean; signInHref: string; accountHref: string } {
  const [hintAccount, setHintAccount] = useState(false);
  useEffect(() => {
    if (!flags.signinHint) return;
    setHintAccount(isEventSubdomain(currentHost()) && hasSignedInHint());
  }, []);
  // The full event URL rides along so a sign-in on a subdomain returns to the event
  // (a host sanitizeEventReturnUrl refuses keeps today's href). Off / www: unchanged.
  const eventHere = flags.signinHint && isEventSubdomain(currentHost())
    ? sanitizeEventReturnUrl(`https://${currentHost()}${here}`)
    : null;
  const signInHref = eventHere
    ? `/auth?mode=signin&returnTo=${encodeURIComponent(eventHere)}`
    : buildSignInHref(here);
  return { hintAccount, signInHref, accountHref: WWW_ACCOUNT_URL };
}
