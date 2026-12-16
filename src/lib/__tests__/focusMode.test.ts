/**
 * Sign-up focus mode (owner decision 2026-10-16): the ONE mapping every chrome
 * component reads. Table-driven: every path the flow can sit on, and the
 * look-alikes that must keep the normal site.
 */
import { describe, expect, it } from 'vitest';
import { FOCUS_NOT_NOW_LABEL, isSignupFocusPath } from '@/lib/focusMode';
import { focusNotNowHref } from '@/components/layout/FocusHeader';
import { shellChrome } from '@/modules/dancer-app/shell/focusChrome';

const CASES: Array<[string, string, boolean, boolean]> = [
  // pathname, search, profileComplete, expected
  ['/auth', '?mode=signup', false, true],
  ['/auth', '?mode=signup&returnTo=%2Fevent%2F1', false, true],
  ['/auth', '', false, false], // L1: no mode renders sign-in
  ['/auth', '?mode=nonsense', false, false], // so does any mode but signup
  ['/Auth/', '?mode=signup', false, true],
  ['/auth', '?mode=signup', true, true], // pre-account: the profile flag is irrelevant
  ['/auth/callback', '?mode=signup', false, true],
  ['/auth', '?mode=signin', false, false], // sign-in is NOT focus mode
  ['/auth', '?mode=signin&returnTo=%2Fapp', false, false],
  ['/auth/callback', '?mode=signin', false, false],
  ['/auth/callback', '', false, false],
  ['/app/welcome', '', false, true],
  ['/app/welcome', '', true, false],
  ['/app/welcome/', '?step=2', false, true],
  ['/app/me/photo', '?return=/app/welcome', false, true],
  ['/app/me/photo', '?return=%2Fapp%2Fwelcome', false, true],
  ['/app/me/photo', '?return=/app/welcome', true, false],
  ['/app/me/photo', '?return=%2Fapp%2Fwelcome%3FreturnTo%3D%252Faccount%252Fo', false, true],
  ['/app/me/photo', '', false, false], // editing the photo later: normal app
  ['/app/me/photo', '?return=/app/me', false, false],
  ['/app/home', '', false, false],
  ['/app', '', false, false],
  ['/', '', false, false],
  ['/city/london', '', false, false],
  ['/event/abc', '', false, false],
  ['/account/settings', '', false, false],
  ['/finish-profile', '', false, false],
  ['/authx', '?mode=signup', false, false],
];

describe('isSignupFocusPath', () => {
  it.each(CASES)('%s%s (profileComplete=%s) -> %s', (pathname, search, complete, expected) => {
    expect(isSignupFocusPath(pathname, search, complete)).toBe(expected);
  });

  it('accepts a search string without the leading "?"', () => {
    expect(isSignupFocusPath('/auth', 'mode=signin', false)).toBe(false);
  });
});

describe('focusNotNowHref', () => {
  it.each([
    ['?mode=signup', '/'],
    ['', '/'],
    ['?mode=signup&returnTo=%2Fevent%2Fabc', '/event/abc'],
    ['?mode=signup&returnTo=%2Fevent%2Fabc%3Frsvp%3D1', '/event/abc?rsvp=1'],
    ['?returnTo=https%3A%2F%2Fevil.example', '/'], // off-site never
    ['?returnTo=%2F%2Fevil.example', '/'],
    ['?returnTo=%2Fauth%3Fmode%3Dsignup', '/'], // never back into the flow
    ['?returnTo=%2Fapp%2Fwelcome', '/'],
    // Review #789 S2: never a page behind AuthGuard or the dancer gate ("Welcome back" when signed out).
    ['?mode=signup&userType=organiser&returnTo=%2Faccount%2Fo', '/'],
    ['?mode=signup&returnTo=%2Faccount', '/'],
    ['?mode=signup&returnTo=%2Fapp%2Fhome', '/'],
    ['?mode=signup&returnTo=%2Faccount%2Fsettings', '/'],
  ])('%s -> %s', (search, expected) => {
    expect(focusNotNowHref(search)).toBe(expected);
  });

  it('the label is the pinned one', () => {
    expect(FOCUS_NOT_NOW_LABEL).toBe('Not now');
  });
});

// flags.dancerSignupPoster: S1 -- no header or tabs on sign-up screens.
describe('isSignupFocusPath with the poster flag', () => {
  const ON: Array<[string, string, boolean]> = [
    ['/auth', '', false],
    ['/auth', '?mode=signin', false],
    ['/auth', '?mode=signup', true],
    ['/auth/callback', '?mode=signin', false],
    ['/auth/callback', '', false],
    ['/app/welcome', '', true], // complete or not
    ['/app/welcome', '', false],
    ['/app/me/photo', '?return=/app/welcome', true],
    ['/app/me/photo', '?return=%2Fapp%2Fwelcome%3FreturnTo%3D%252Fevent%252F1', false],
  ];
  it.each(ON)('ON %s%s (complete=%s) -> focus', (p, s, c) => {
    expect(isSignupFocusPath(p, s, c, true)).toBe(true);
  });
  it.each([
    ['/app/me/photo', ''],
    ['/app/me/photo', '?return=/app/me'],
    ['/app/tickets', ''],
    ['/app/home', ''],
    ['/', ''],
    ['/event/abc', ''],
    ['/authx', ''],
  ])('ON %s%s stays the normal chrome', (p, s) => {
    expect(isSignupFocusPath(p, s, true, true)).toBe(false);
    expect(isSignupFocusPath(p, s, false, true)).toBe(false);
  });
  it('flag OFF is today\'s behaviour exactly', () => {
    for (const [p, s, c, want] of CASES) {
      expect(isSignupFocusPath(p, s, c, false)).toBe(want);
      expect(isSignupFocusPath(p, s, c)).toBe(want);
    }
  });
});

describe('shellChrome with the poster flag', () => {
  const unfinished = { strength: { missing: ['first_name'] } } as never;
  const done = { strength: { missing: [] } } as never;
  it('profile not read yet on /app/welcome: bare focus, never the full app', () => {
    expect(shellChrome('/app/welcome', '', null, true)).toMatchObject({ focus: true, bare: true });
    expect(shellChrome('/app/welcome', '', undefined, true)).toMatchObject({ focus: true, bare: true });
  });
  it('a complete account on /app/welcome is still bare focus', () => {
    expect(shellChrome('/app/welcome', '', done, true)).toMatchObject({ focus: true, bare: true });
  });
  it('flag OFF: framed focus with "Not now", unchanged; complete = full app', () => {
    expect(shellChrome('/app/welcome', '', unfinished)).toMatchObject({ focus: true, bare: false });
    expect(shellChrome('/app/welcome', '', done)).toMatchObject({ focus: false, bare: false });
  });
  it('every other path keeps its chrome (flag ON, old complete account)', () => {
    for (const p of ['/app/home', '/app/tickets', '/app/me', '/app/nights']) {
      expect(shellChrome(p, '', done, true)).toMatchObject({ focus: false, bare: false });
    }
  });
});
