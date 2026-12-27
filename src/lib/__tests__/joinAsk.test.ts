// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ page: { host: 'www.bachatacalendar.co.uk', path: '/', search: '', referrer: '' }, held: null as string | null }));
vi.mock('@/lib/entryReferrer', async (load) => {
  const real = await load<typeof import('@/lib/entryReferrer')>();
  return { ...real, pageLoad: h.page, referrerHostForTracking: () => h.held };
});

import { carryJoinSource, entryTypeOf, joinHref, sourceFromPageLoad, sourceFromParams } from '@/lib/joinAsk';

const load = (path: string, referrer = '', search = '', host = 'www.bachatacalendar.co.uk') => Object.assign(h.page, { host, path, referrer, search });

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
    [`/t/${'a1'.repeat(32)}`, 'token'],
    ['/T/SECRET', 'token'],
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

});

describe('event subdomain', () => {
  it.each(['/', '/19-dec'])('%s on an event\u2019s own address is an event', (path) => {
    load(path, '', '', 'elgrande.bachatacalendar.co.uk');
    expect(sourceFromPageLoad()).toMatchObject({ type: 'event', path });
  });

  it.each(['www.bachatacalendar.co.uk', 'bachatacalendar.co.uk', 'admin.bachatacalendar.co.uk', 'x.vercel.app'])('%s is not one', (host) => {
    load('/', '', '', host);
    expect(sourceFromPageLoad().type).toBe('home');
  });
});

describe('what the database keeps', () => {
  it('lower-cases utm_source and cuts it at 40, and cuts the path at 120', () => {
    const long = `/dancers/${'a'.repeat(150)}`;
    load(long, '', `?utm_source=IG_${'B'.repeat(60)}`);
    const s = sourceFromPageLoad();
    expect(s.utm).toBe(`ig_${'b'.repeat(37)}`);
    expect(s.path).toBe(long.slice(0, 120));
  });
});

describe('a map link is not a join link', () => {
  it('needs fp or ref beside from, unless the type sends no path', () => {
    expect(sourceFromParams('from=tonight')).toBeNull();
    expect(sourceFromParams('from=tonight&fp=%2Ftonight')?.type).toBe('tonight');
    expect(sourceFromParams('from=tonight&ref=google.com')?.type).toBe('tonight');
    expect(sourceFromParams('from=account')?.type).toBe('account');
  });

  it('after a reload on the map the source is the page itself', () => {
    load('/city/london-gb/map', '', '?from=tonight');
    expect(new URL(joinHref('/classes'), 'https://x.test').searchParams.get('from')).toBe('other');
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
