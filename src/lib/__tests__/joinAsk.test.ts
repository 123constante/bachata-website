// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ page: { path: '/', search: '', referrer: '' }, held: null as string | null }));
vi.mock('@/lib/entryReferrer', async (load) => {
  const real = await load<typeof import('@/lib/entryReferrer')>();
  return { toHost: real.toHost, pageLoad: h.page, referrerHostForTracking: () => h.held };
});

import { carryJoinSource, entryTypeOf, joinHref, sourceFromPageLoad, sourceFromParams } from '@/lib/joinAsk';

const load = (path: string, referrer = '', search = '') => Object.assign(h.page, { path, referrer, search });

afterEach(() => {
  load('/');
  h.held = null;
});

describe('entry type and path', () => {
  it.each([
    ['/', 'home'],
    ['/city/london-gb', 'home'],
    ['/classes', 'classes'],
    ['/city/london-gb/classes', 'classes'],
    ['/parties/', 'parties'],
    ['/bachata-london-monday', 'weekday'],
    ['/tonight', 'tonight'],
    ['/event/abc', 'event'],
    ['/dancers/abc', 'other'],
  ])('%s is %s and keeps its path', (path, type) => {
    load(path);
    expect(sourceFromPageLoad()).toMatchObject({ type, path });
  });

  it.each([
    ['/auth', 'auth'],
    ['/Auth/callback', 'auth'],
    ['/account/o/abc', 'account'],
    ['/app/home', 'account'],
    ['/join/class/SECRET', 'join'],
    ['/invite/SECRET', 'join'],
    ['/claim/SECRET', 'unclaimed'],
    ['/%63laim/teacher-link/SECRET', 'unclaimed'],
    ['/raffle/win/SECRET', 'token'],
    ['/door/join/SECRET', 'token'],
    ['/erase/SECRET', 'token'],
    ['/export/SECRET', 'token'],
    ['/bad%E0%A4%A', 'token'],
  ])('%s is %s and sends no path', (path, type) => {
    load(path);
    expect(sourceFromPageLoad()).toMatchObject({ type, path: null });
  });

  it('never keeps a query or hash', () => {
    expect(entryTypeOf('/classes?x=1#y')).toBe('classes');
    expect(sourceFromParams('from=classes&fp=%2Fclasses%3Femail%3Da%40b.com%23x')?.path).toBe('/classes');
  });
});

describe('referrer', () => {
  it('is the outside host only', () => {
    load('/', 'https://www.google.co.uk/search?q=secret');
    expect(sourceFromPageLoad().referrer).toBe('google.co.uk');
  });

  it.each([
    'https://bachatacalendar.co.uk/',
    'https://www.bachatacalendar.co.uk/classes',
    'https://elgrande.bachatacalendar.co.uk/event/elgrande',
  ])('is never our own host: %s', (referrer) => {
    load('/', referrer);
    expect(sourceFromPageLoad().referrer).toBeNull();
    expect(sourceFromParams(`from=home&fp=%2F&ref=${new URL(referrer).hostname}`)?.referrer).toBeNull();
  });

  // The www forward from an event subdomain makes document.referrer the subdomain: the outside site
  // already held for this tab must win over it.
  it('keeps the outside site held for the tab when the last hop was an event subdomain', () => {
    h.held = 'instagram.com';
    load('/', 'https://elgrande.bachatacalendar.co.uk/x');
    expect(sourceFromPageLoad().referrer).toBe('instagram.com');
  });
});

describe('join link', () => {
  it('carries type, path, outside host, utm and the way back', () => {
    load('/bachata-london-monday', 'https://l.instagram.com/x', '?utm_source=ig_bio&email=a@b.com');
    const q = new URL(joinHref('/classes'), 'https://x.test').searchParams;
    expect(Object.fromEntries(q)).toEqual({
      mode: 'signup',
      userType: 'dancer',
      returnTo: '/classes',
      from: 'weekday',
      fp: '/bachata-london-monday',
      ref: 'l.instagram.com',
      utm_source: 'ig_bio',
    });
  });

  it('keeps the first source when the page load already carried one (reload)', () => {
    load('/auth', '', '?from=parties&fp=%2Fparties&ref=google.com');
    const q = new URL(joinHref('/parties'), 'https://x.test').searchParams;
    expect([q.get('from'), q.get('fp'), q.get('ref')]).toEqual(['parties', '/parties', 'google.com']);
  });

  it('copies onto the emailed link, and only when the address has a source', () => {
    const target = new URLSearchParams({ mode: 'signup' });
    carryJoinSource(target, '?mode=signup&returnTo=%2F');
    expect(target.toString()).toBe('mode=signup');
    carryJoinSource(target, '?from=home&fp=%2F&utm_source=a');
    expect(target.toString()).toBe('mode=signup&from=home&fp=%2F&utm_source=a');
  });

  it('refuses made-up values', () => {
    expect(sourceFromParams('from=hack')).toBeNull();
    expect(sourceFromParams('from=token&fp=%2Fclasses&ref=a%40b&utm_source=a%20b')).toEqual({ type: 'token', path: null, referrer: null, utm: null });
    expect(sourceFromParams('from=home&fp=%2F%2Fevil.com')?.path).toBeNull();
  });
});
