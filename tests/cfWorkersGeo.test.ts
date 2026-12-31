import { describe, it, expect } from 'vitest';
import { checkPage, geoServerTiming, withGeo } from '../workers/geo';

const cf = { country: 'ES', city: 'M\u00e1laga', latitude: '36.72', longitude: '-4.42' };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const decode = (v: string) => JSON.parse(decodeURIComponent(v.slice('geo;desc="'.length, -1)));
const req = (path: string, init?: RequestInit, withCf: unknown = cf) =>
  Object.assign(
    new Request(`https://www.bachatacalendar.co.uk${path}`, { headers: { 'user-agent': IPHONE }, ...init }),
    { cf: withCf },
  );

describe('city guess header', () => {
  it('carries city, country and position, ASCII only', () => {
    const v = geoServerTiming(cf, IPHONE)!;
    expect(v).toMatch(/^[\x20-\x7e]+$/);
    expect(decode(v)).toEqual({ country: 'ES', city: 'M\u00e1laga', lat: 36.72, lng: -4.42 });
  });

  it('is absent for crawlers and when there is no position', () => {
    expect(geoServerTiming(cf, 'Mozilla/5.0 (compatible; Googlebot/2.1)')).toBeNull();
    for (const ua of ['Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)', 'GoogleOther', 'Mediapartners-Google', 'BingPreview/1.0b', 'Yahoo! Slurp', '', null]) {
      expect(geoServerTiming(cf, ua)).toBeNull();
    }
    expect(geoServerTiming({ country: 'ES' }, IPHONE)).toBeNull();
    expect(geoServerTiming(undefined, IPHONE)).toBeNull();
  });

  it('is added only to GET / and the check page, and never to the source response', () => {
    const source = new Response('x');
    expect(withGeo(req('/'), source).headers.get('server-timing')).toContain('geo;desc=');
    expect(withGeo(req('/guess-check'), source).headers.get('server-timing')).toContain('geo;desc=');
    expect(source.headers.get('server-timing')).toBeNull();
    for (const r of [req('/parties'), req('/', { method: 'POST' }), req('/', undefined, undefined)]) {
      expect(withGeo(r, source).headers.get('server-timing')).toBeNull();
    }
  });

  it('a response with a guess is private to that visitor', () => {
    const source = new Response('x', {
      headers: { 'cache-control': 'public, max-age=0', 'cloudflare-cdn-cache-control': 's-maxage=60', 'cache-tag': 'home' },
    });
    const out = withGeo(req('/'), source);
    expect(out.headers.get('cache-control')).toBe('private, max-age=0, must-revalidate');
    expect(out.headers.get('cloudflare-cdn-cache-control')).toBe('no-store');
    expect(out.headers.get('cache-tag')).toBeNull();
    expect(withGeo(req('/guess-check'), checkPage()).headers.get('cache-control')).toBe('no-store');
  });

  it('check page is never cached or indexed', () => {
    const res = checkPage();
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-robots-tag')).toBe('noindex');
  });
});
