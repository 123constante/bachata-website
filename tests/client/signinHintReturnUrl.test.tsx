// @vitest-environment jsdom
/**
 * signin-hint PR2: the absolute event return URL. sanitizeEventReturnUrl is a
 * table (only https://<label>.bachatacalendar.co.uk/... passes, exactly as typed),
 * and the header's Sign in href carries the full event URL only on an event
 * subdomain with the flag on. sanitizeReturnTo is untouched (its own tests).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ value: { user: null as unknown, isLoading: false, authStatus: 'ready' } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
const flags = vi.hoisted(() => ({ organiserSelfServe: true, searchV5: true, rafflesPage: false, signinHint: false, eventSignupQuestions: false, dancerSignupPoster: false }));
vi.mock('@/lib/featureFlags', () => ({ flags }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/components/search/HeaderSearch', () => ({ HeaderSearch: () => null }));
vi.mock('@/components/search/SearchTrigger', () => ({ SearchTrigger: () => null }));
const env = vi.hoisted(() => {
  const st = { host: 'www.bachatacalendar.co.uk', hint: false };
  return {
    get host() { return st.host; },
    set host(v: string) { st.host = v; vi.stubGlobal('location', { hostname: v, protocol: 'https:' }); },
    get hint() { return st.hint; },
    set hint(v: boolean) { st.hint = v; document.cookie = `bc_hint=${v ? '1' : ''}; Path=/; Max-Age=${v ? 1000 : 0}`; },
  };
});

import { GlobalHeader } from '@/components/GlobalHeader';
import { buildSignInHref, eventReturnFromBridge, sanitizeEventReturnUrl } from '@/lib/authRouting';
import { finishProfileHref } from '@/lib/profileCompletion';
import { RESERVED_LABELS, parseEventHost } from '../../app/lib/eventSubdomain';

afterEach(cleanup);

const LUX = 'https://bachataluxlounge.bachatacalendar.co.uk/?occurrenceId=369b2eea-fca3-4495-8d02-e46c46935f64';

// [input, expected]
const ROWS: [string | null, string | null][] = [
  // Valid: kept as typed (hash dropped)
  [LUX, LUX],
  ['https://bachataluxlounge.bachatacalendar.co.uk/', 'https://bachataluxlounge.bachatacalendar.co.uk/'],
  ['https://bachataluxlounge.bachatacalendar.co.uk', 'https://bachataluxlounge.bachatacalendar.co.uk/'],
  ['https://salsanight.bachatacalendar.co.uk/19-dec', 'https://salsanight.bachatacalendar.co.uk/19-dec'],
  ['https://salsanight.bachatacalendar.co.uk/19-dec?x=1#top', 'https://salsanight.bachatacalendar.co.uk/19-dec?x=1'],
  // Hyphens: the server's label rule (app/lib/eventSubdomain LABEL_RE) never serves these
  ['https://salsa-night.bachatacalendar.co.uk/', null],
  ['https://-x.bachatacalendar.co.uk/', null],
  ['https://abc123.bachatacalendar.co.uk?occurrenceId=1', 'https://abc123.bachatacalendar.co.uk/?occurrenceId=1'],
  // Empty
  [null, null],
  ['', null],
  // Relative / scheme tricks
  ['/', null],
  ['/event/abc', null],
  ['//evil.com', null],
  ['//bachataluxlounge.bachatacalendar.co.uk/', null],
  ['javascript:alert(1)', null],
  ['JavaScript:alert(1)//.bachatacalendar.co.uk', null],
  ['http://bachataluxlounge.bachatacalendar.co.uk/', null],
  ['data:text/html,hi', null],
  ['ftp://bachataluxlounge.bachatacalendar.co.uk/', null],
  // Host tricks
  ['https://x.bachatacalendar.co.uk.evil.com/', null],
  ['https://evilbachatacalendar.co.uk/', null],
  ['https://bachatacalendar.co.uk/', null],
  ['https://a.b.bachatacalendar.co.uk/', null],
  ['https://www.bachatacalendar.co.uk/', null],
  ['https://admin.bachatacalendar.co.uk/', null],
  ['https://api.bachatacalendar.co.uk/', null],
  ['https://docs.bachatacalendar.co.uk/', null],
  ['https://evil.com/.bachatacalendar.co.uk', null],
  ['https://evil.com?x.bachatacalendar.co.uk', null],
  // Credentials, @, ports
  ['https://evil.com@bachataluxlounge.bachatacalendar.co.uk/', null],
  ['https://bachataluxlounge.bachatacalendar.co.uk@evil.com/', null],
  ['https://user:pw@bachataluxlounge.bachatacalendar.co.uk/', null],
  ['https://bachataluxlounge.bachatacalendar.co.uk:8443/', null],
  ['https://bachataluxlounge.bachatacalendar.co.uk:443/', null],
  // Backslashes, encoded dots, case, whitespace
  ['https:\\\\evil.com\\.bachatacalendar.co.uk', null],
  ['https://evil.com\\@bachataluxlounge.bachatacalendar.co.uk/', null],
  ['https://bachataluxlounge%2ebachatacalendar.co.uk/', null],
  ['https://evil.com%2f.bachatacalendar.co.uk/', null],
  ['https://BachataLuxLounge.bachatacalendar.co.uk/', null],
  ['https://bachataluxlounge.BACHATACALENDAR.co.uk/', null],
  ['HTTPS://bachataluxlounge.bachatacalendar.co.uk/', null],
  ['https://bachataluxlounge.bachatacalendar.co.uk./', null],
  [' https://bachataluxlounge.bachatacalendar.co.uk/', null],
  ['https://bachataluxlounge.bachatacalendar.co.uk/\tx', null],
  ['https://xn--bcher-kva.bachatacalendar.co.uk/', null],
  ['https://bücher.bachatacalendar.co.uk/', null],
];

describe('sanitizeEventReturnUrl', () => {
  it.each(ROWS)('%s -> %s', (input, want) => {
    expect(sanitizeEventReturnUrl(input)).toBe(want);
  });

  it('every URL it passes is on a host the server parses as an event', () => {
    for (const [, want] of ROWS) if (want) expect(parseEventHost(new URL(want).hostname).kind).toBe('event');
  });

  it('every reserved label is refused (list in step with app/lib/eventSubdomain)', () => {
    for (const label of RESERVED_LABELS) {
      expect(sanitizeEventReturnUrl(`https://${label}.bachatacalendar.co.uk/`)).toBeNull();
    }
  });
});

const SUB = 'bachataluxlounge.bachatacalendar.co.uk';
const WWW = 'www.bachatacalendar.co.uk';

const hrefAt = (flag: boolean, host: string, entry: string): string | null => {
  flags.signinHint = flag;
  env.host = host;
  render(<MemoryRouter initialEntries={[entry]}><GlobalHeader /></MemoryRouter>);
  return screen.getByTestId('header-sign-in-link').getAttribute('href');
};

describe('header Sign in href', () => {
  const ENTRY = '/?occurrenceId=369b2eea-fca3-4495-8d02-e46c46935f64';
  it('flag on, event subdomain: returnTo is the full event URL', () => {
    const href = hrefAt(true, SUB, ENTRY);
    expect(href).toBe(`/auth?mode=signin&returnTo=${encodeURIComponent(`https://${SUB}${ENTRY}`)}`);
  });
  it('flag on, a subdomain the sanitizer refuses (reserved / www.<label>): unchanged relative returnTo', () => {
    expect(hrefAt(true, 'admin.bachatacalendar.co.uk', ENTRY)).toBe(`/auth?mode=signin&returnTo=${encodeURIComponent(ENTRY)}`);
    cleanup();
    expect(hrefAt(true, 'www.salsa.bachatacalendar.co.uk', ENTRY)).toBe(`/auth?mode=signin&returnTo=${encodeURIComponent(ENTRY)}`);
  });
  it('flag on, www: unchanged relative returnTo', () => {
    expect(hrefAt(true, WWW, ENTRY)).toBe(`/auth?mode=signin&returnTo=${encodeURIComponent(ENTRY)}`);
  });
  it('flag off, event subdomain: unchanged relative returnTo', () => {
    expect(hrefAt(false, SUB, ENTRY)).toBe(`/auth?mode=signin&returnTo=${encodeURIComponent(ENTRY)}`);
  });
});

describe('P590: a sign-in asked for on an event page comes back to that event', () => {
  const returnTo = (href: string) => new URL(href, 'https://x.test').searchParams.get('returnTo');
  const on = (host: string, hint: boolean) => {
    flags.signinHint = hint;
    vi.stubGlobal('location', { hostname: host, protocol: 'https:', origin: `https://${host}` });
  };
  afterEach(() => { flags.signinHint = false; });

  it.each([
    ['salsanight.bachatacalendar.co.uk', true, '/', 'https://salsanight.bachatacalendar.co.uk/'],
    ['salsanight.bachatacalendar.co.uk', true, '/19-dec?x=1', 'https://salsanight.bachatacalendar.co.uk/19-dec?x=1'],
    ['salsanight.bachatacalendar.co.uk', false, '/19-dec', '/19-dec'],
    ['www.bachatacalendar.co.uk', true, '/event/abc', '/event/abc'],
  ])('%s hint=%s %s', (host, hint, path, expected) => {
    on(host, hint);
    expect(returnTo(buildSignInHref(path, 'signup'))).toBe(expected);
  });
});

describe('P629: finishing a profile asked for on an event page comes back to that event', () => {
  const returnTo = (href: string) => new URL(href, 'https://x.test').searchParams.get('returnTo');
  const on = (host: string, live: boolean) => {
    flags.signinHint = flags.eventSignupQuestions = flags.dancerSignupPoster = live;
    vi.stubGlobal('location', { hostname: host, protocol: 'https:', origin: `https://${host}` });
  };
  afterEach(() => { flags.signinHint = flags.eventSignupQuestions = flags.dancerSignupPoster = false; });

  it.each(['/', '/19-dec?x=1'])('event address, path %s: the bridge back to the full address', (path) => {
    on('salsanight.bachatacalendar.co.uk', true);
    expect(eventReturnFromBridge(returnTo(finishProfileHref(path)))).toBe(`https://salsanight.bachatacalendar.co.uk${path}`);
  });
  it.each([
    ['www.bachatacalendar.co.uk', true, '/event/abc'],
    ['salsanight.bachatacalendar.co.uk', false, '/19-dec'],
  ])('%s live=%s keeps the path', (host, live, path) => {
    on(host, live);
    expect(returnTo(finishProfileHref(path))).toBe(path);
  });
});
