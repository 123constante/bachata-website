// @vitest-environment jsdom
/**
 * signin-hint PR1: the bc_hint cookie note. Domain attribute only for exact
 * bachatacalendar.co.uk hosts; never throws; never carries a token or email;
 * set/clear follows a RESOLVED session, and a subdomain null never clears.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildHintCookie,
  clearSignedInHint,
  hasSignedInHint,
  isEventSubdomain,
  isSiteHost,
  setSignedInHint,
  syncSignedInHint,
} from '@/lib/signedInHint';

afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = 'bc_hint=; Path=/; Max-Age=0';
});

describe('host checks', () => {
  it.each([
    ['bachatacalendar.co.uk', true, false],
    ['www.bachatacalendar.co.uk', true, false],
    ['salsa-night.bachatacalendar.co.uk', true, true],
    ['WWW.BachataCalendar.co.uk', true, false],
    ['x.bachatacalendar.co.uk.evil.com', false, false],
    ['evilbachatacalendar.co.uk', false, false],
    ['localhost', false, false],
    ['bachata-website-git-x.vercel.app', false, false],
  ])('%s: site=%s, event subdomain=%s', (host, site, sub) => {
    expect(isSiteHost(host)).toBe(site);
    expect(isEventSubdomain(host)).toBe(sub);
  });
});

describe('cookie string', () => {
  it('shares across subdomains only on our own hosts', () => {
    expect(buildHintCookie('party.bachatacalendar.co.uk', 100, true)).toContain('Domain=.bachatacalendar.co.uk');
    expect(buildHintCookie('www.bachatacalendar.co.uk', 100, true)).toContain('Domain=.bachatacalendar.co.uk');
    for (const host of ['x.bachatacalendar.co.uk.evil.com', 'evilbachatacalendar.co.uk', 'localhost', 'app.vercel.app']) {
      expect(buildHintCookie(host, 100, true), host).not.toContain('Domain=');
    }
  });

  it('is the literal 1 with Lax, Path=/, 90 days and Secure on https', () => {
    const c = buildHintCookie('www.bachatacalendar.co.uk', 7776000, true);
    expect(c.startsWith('bc_hint=1;')).toBe(true);
    expect(c).toContain('Path=/');
    expect(c).toContain('SameSite=Lax');
    expect(c).toContain('Max-Age=7776000');
    expect(c).toContain('Secure');
    expect(buildHintCookie('localhost', 1, false)).not.toContain('Secure');
  });

  it('never carries a token, id or email', () => {
    setSignedInHint();
    const value = document.cookie.split(';').map((s) => s.trim()).find((s) => s.startsWith('bc_hint='));
    expect(value).toBe('bc_hint=1');
    expect(document.cookie).not.toMatch(/@|eyJ/);
  });
});

describe('read/write', () => {
  it('sets, reads and clears on this host', () => {
    expect(hasSignedInHint()).toBe(false);
    setSignedInHint();
    expect(hasSignedInHint()).toBe(true);
    clearSignedInHint();
    expect(hasSignedInHint()).toBe(false);
  });

  it('does not throw when cookies are blocked', () => {
    const spy = vi.spyOn(document, 'cookie', 'get').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(document, 'cookie', 'set').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => setSignedInHint()).not.toThrow();
    expect(() => clearSignedInHint()).not.toThrow();
    expect(hasSignedInHint()).toBe(false);
    spy.mockRestore();
  });

  it('does not throw when document is undefined', () => {
    vi.stubGlobal('document', undefined);
    try {
      expect(() => setSignedInHint()).not.toThrow();
      expect(hasSignedInHint()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('syncSignedInHint (set/clear on resolved auth)', () => {
  const real = { user: { is_anonymous: false } };
  it('a signed-in session sets it', () => {
    syncSignedInHint(real, 'www.bachatacalendar.co.uk');
    expect(hasSignedInHint()).toBe(true);
  });
  it('an anonymous session does not set it', () => {
    syncSignedInHint({ user: { is_anonymous: true } }, 'www.bachatacalendar.co.uk');
    expect(hasSignedInHint()).toBe(false);
  });
  it.each(['www.bachatacalendar.co.uk', 'bachatacalendar.co.uk', 'localhost'])('signed out (null) on %s clears it', (host) => {
    setSignedInHint();
    syncSignedInHint(null, host);
    expect(hasSignedInHint()).toBe(false);
  });
  it('a null session on an event subdomain does NOT clear it', () => {
    setSignedInHint();
    syncSignedInHint(null, 'salsa-night.bachatacalendar.co.uk');
    expect(hasSignedInHint()).toBe(true);
  });
});
