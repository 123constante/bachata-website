import { describe, it, expect } from 'vitest';
import vercel from '../vercel.json';
import { applyHeaderRules, assetsHeadersFile, matchRedirect, redirectRuleCount } from '../workers/redirects';
import {
  appRequest,
  cacheKeyUrl,
  fromCacheKeyUrl,
  makePurge,
  mustBypassCache,
  resolveHost,
  toCloudflareCacheHeaders,
} from '../workers/gateway';

// The Cloudflare Workers gateway (workers/app.ts): vercel.json redirects and
// header rules, the Vercel -> Cloudflare cache header mapping, and the rules
// that keep private responses and signed-in requests out of the Workers Cache.

type Rule = { source: string; destination: string; permanent?: boolean; statusCode?: number };
const SAMPLE: Record<string, string> = { slug: 'london-gb', id: '3f2c9a1e-0000-4000-8000-000000000001' };

function fill(pattern: string) {
  const params: Record<string, string> = {};
  const path = pattern.replace(/:([A-Za-z0-9_]+)(\([^)]*(?:\)[^)]*)*?\))?/g, (_m, name: string) => {
    params[name] = SAMPLE[name] ?? `x${name}`;
    return params[name];
  });
  return { path, params };
}

describe('vercel.json redirects, one row per rule (read from the file)', () => {
  const rules = (vercel as { redirects: Rule[] }).redirects;
  it('every rule is compiled', () => expect(redirectRuleCount).toBe(rules.length));
  const rows = rules.flatMap((r) => ['', '?utm_source=x'].map((q) => [r.source + (q ? ' +query' : ''), r, q] as const));
  it.each(rows)('%s', (_label, r, q) => {
    const { path, params } = fill(r.source);
    const dest = r.destination.replace(/:([A-Za-z0-9_]+)/g, (_m, n: string) => params[n]);
    const hashAt = dest.indexOf('#');
    // A destination with its own query takes the visitor's query after an "&".
    const add = q && dest.split('#')[0].includes('?') ? '&' + q.slice(1) : q;
    const want = q ? (hashAt >= 0 ? dest.slice(0, hashAt) + add + dest.slice(hashAt) : dest + add) : dest;
    expect(matchRedirect(path, q)).toEqual({ status: r.statusCode ?? (r.permanent === false ? 307 : 308), location: want });
  });
  it.each(['/city/london-gb', '/dancers', '/', '/event/abc'])('no rule matches %s', (p) => {
    expect(matchRedirect(p, '')).toBeNull();
  });
});

describe('vercel.json header rules', () => {
  it('security headers on every path; empty value deletes (embed)', () => {
    const h = new Headers();
    applyHeaderRules('/event/x', h);
    expect(h.get('x-frame-options')).toBe('DENY');
    expect(h.get('x-content-type-options')).toBe('nosniff');
    expect(h.get('cache-tag')).toBe('html');
    const e = new Headers();
    applyHeaderRules('/api/embed/calendar', e);
    expect(e.has('x-frame-options')).toBe(false);
  });
  it('Cache-Tag merges with the app tags, no duplicates; not on images or /api/og', () => {
    const h = new Headers({ 'cache-tag': 'event-1,html' });
    applyHeaderRules('/event/1', h);
    expect(h.get('cache-tag')).toBe('event-1,html');
    const img = new Headers();
    applyHeaderRules('/logo.png', img);
    expect(img.has('cache-tag')).toBe(false);
    const og = new Headers();
    applyHeaderRules('/api/og/card', og);
    expect(og.has('cache-tag')).toBe(false);
  });
  it('_headers carries the /assets cache rule and the site-wide security headers', () => {
    const rules = (vercel as { headers: { source: string; headers: { key: string; value: string }[] }[] }).headers;
    const block = (source: string, pattern: string) =>
      [pattern, ...rules.find((r) => r.source === source)!.headers.map((h) => `  ${h.key}: ${h.value}`)].join('\n');
    const file = assetsHeadersFile();
    expect(file).toBe(
      `${block('/assets/(.*)', '/assets/*')}\n${block('/(.*)', '/*')}\n/*\n  Strict-Transport-Security: max-age=63072000\n`,
    );
    expect(file).toContain('/*\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n');
  });
});

const res = (headers: Record<string, string>) => new Response('x', { headers });
const cdnOf = (r: Response) => r.headers.get('cloudflare-cdn-cache-control');

describe('Vercel cache headers -> Cloudflare', () => {
  it('Vercel-CDN-Cache-Control and Vercel-Cache-Tag are renamed', () => {
    const out = toCloudflareCacheHeaders(
      res({ 'vercel-cdn-cache-control': 's-maxage=60, stale-while-revalidate=600', 'vercel-cache-tag': 'event-1' }),
      '/event/1',
    );
    expect(out.headers.has('vercel-cdn-cache-control')).toBe(false);
    expect(out.headers.has('vercel-cache-tag')).toBe(false);
    expect(cdnOf(out)).toBe('s-maxage=60, stale-while-revalidate=600');
    expect(out.headers.get('cache-tag')).toBe('event-1,html');
  });
  it('s-maxage in Cache-Control alone is storable (left to the cache)', () => {
    expect(cdnOf(toCloudflareCacheHeaders(res({ 'cache-control': 'public, s-maxage=300' }), '/x'))).toBeNull();
  });
  it.each([
    ['Set-Cookie', { 'vercel-cdn-cache-control': 's-maxage=60', 'set-cookie': 'a=1' }],
    ['private', { 'cache-control': 'private, s-maxage=60' }],
    ['no-store', { 'cache-control': 'no-store', 'vercel-cdn-cache-control': 's-maxage=60' }],
    ['CDN no-store', { 'vercel-cdn-cache-control': 'no-store' }],
    ['CDN private', { 'vercel-cdn-cache-control': 'private' }],
    ['no CDN directive', { 'cache-control': 'public, max-age=60' }],
    ['no headers at all', {}],
  ])('never stored: %s', (_l, headers) => {
    expect(cdnOf(toCloudflareCacheHeaders(res(headers as Record<string, string>), '/event/1'))).toBe('no-store');
  });
});

describe('requests that never reach the cache', () => {
  const get = (headers: Record<string, string> = {}, method = 'GET') =>
    new Request('https://www.bachatacalendar.co.uk/event/1', { method, headers });
  it('anonymous GET/HEAD may use the cache', () => {
    expect(mustBypassCache(get())).toBe(false);
    expect(mustBypassCache(get({}, 'HEAD'))).toBe(false);
    expect(mustBypassCache(get({ cookie: 'theme=dark; _ga=1' }))).toBe(false);
  });
  it.each([
    ['authorization', get({ authorization: 'Bearer x' })],
    ['auth cookie', get({ cookie: 'sb-stsdtacfauprzrdebmzg-auth-token=abc' })],
    ['chunked auth cookie, not first', get({ cookie: 'a=1; sb-ref-auth-token.0=abc' })],
    ['POST', get({}, 'POST')],
  ])('%s bypasses', (_l, r) => expect(mustBypassCache(r)).toBe(true));
});

describe('cache key carries the host', () => {
  it('two hosts never share a key; round trip restores the request', () => {
    const u = new URL('https://x/event/1?occ=2');
    const a = cacheKeyUrl('www.bachatacalendar.co.uk', u);
    const b = cacheKeyUrl('salsa-night.bachatacalendar.co.uk', u);
    expect(a).not.toBe(b);
    expect(fromCacheKeyUrl(a, { host: 'www.bachatacalendar.co.uk', proto: 'https' })?.toString()).toBe(
      'https://www.bachatacalendar.co.uk/event/1?occ=2',
    );
    // A key built for one host is refused by another host's CachedApp.
    expect(fromCacheKeyUrl(a, { host: 'www.bachatacalendar.co', proto: 'https' })).toBeNull();
  });
  it('appRequest sets host headers', () => {
    const r = appRequest(new Request('https://a.workers.dev/x?y=1'), new URL('https://a.workers.dev/x?y=1'), {
      host: 'www.bachatacalendar.co.uk',
      proto: 'https',
    });
    expect(r.url).toBe('https://www.bachatacalendar.co.uk/x?y=1');
    expect(r.headers.get('x-forwarded-host')).toBe('www.bachatacalendar.co.uk');
  });
});

describe('?__host= override', () => {
  const u = () => new URL('https://bachata-website.example.workers.dev/event/1?__host=Party.bachatacalendar.co.uk&a=1');
  it.each([undefined, '', '0', 'true'])('CF_HOST_OVERRIDE=%s: changes nothing', (v) => {
    const url = u();
    expect(resolveHost(url, v)).toEqual({ host: 'bachata-website.example.workers.dev', proto: 'https' });
    expect(url.search).toBe('?__host=Party.bachatacalendar.co.uk&a=1');
  });
  it('CF_HOST_OVERRIDE=1: host overridden and the param stripped', () => {
    const url = u();
    expect(resolveHost(url, '1')).toEqual({ host: 'party.bachatacalendar.co.uk', proto: 'https' });
    expect(url.search).toBe('?a=1');
  });
  it('CF_HOST_OVERRIDE=1 with a malformed host: ignored', () => {
    const url = new URL('https://w.dev/?__host=a/b@c');
    expect(resolveHost(url, '1').host).toBe('w.dev');
  });
});

describe('Workers Cache purge', () => {
  it('success resolves', async () => {
    await expect(makePurge({ purge: async () => ({ success: true }) })(['a'])).resolves.toBeUndefined();
  });
  it('no cache, a failed or rate-limited purge, or a throw all reject (-> 502)', async () => {
    await expect(makePurge(undefined)(['a'])).rejects.toThrow(/not enabled/);
    await expect(
      makePurge({ purge: async () => ({ success: false, errors: [{ code: 429, message: 'rate limited' }] }) })(['a']),
    ).rejects.toThrow(/rate limited/);
    await expect(makePurge({ purge: async () => { throw new Error('429'); } })(['a'])).rejects.toThrow('429');
  });
});
