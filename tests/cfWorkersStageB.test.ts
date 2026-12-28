import { describe, it, expect, vi } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vercel from '../vercel.json';
import {
  IMAGE_CONFIG,
  chooseFormat,
  fromInternalImageUrl,
  internalImageUrl,
  parseImageQuery,
  renderImage,
  withVaryAccept,
  type ImagesBinding,
  type ImageParams,
} from '../workers/images';
import { assetMiss, revalidateBoth as revalidateBothReal } from '../workers/gateway';
import { deploymentId } from '../app/routes/api.version';
// @ts-expect-error plain .mjs script, no types
import { main as carryMain, parseManifest, planCarry, safeName, MAX_AGE_MS, MAX_ASSETS, CONCURRENCY } from '../scripts/cf-carry-assets.mjs';

// Cloudflare stage B (docs/briefs/cf-website-b.md): /_vercel/image on the
// Worker, old open tabs (asset carry + origin fallback), purging both copies.

const HOST = 'https://media.bachatacalendar.co.uk';
const SRC = `${HOST}/covers/a.jpg`;
const q = (o: Record<string, string>) => new URLSearchParams(o);
const ok = (o: Record<string, string>) => parseImageQuery(q(o)) as ImageParams;

describe('/_vercel/image query: vercel.json images is the only source', () => {
  const cfg = (vercel as { images: typeof IMAGE_CONFIG }).images;
  it('reads sizes, qualities, hosts, formats and TTL from vercel.json', () => expect(IMAGE_CONFIG).toEqual(cfg));
  it.each(cfg.sizes)('allowed width %i -> ok', (w) => expect(typeof parseImageQuery(q({ url: SRC, w: String(w), q: '70' }))).toBe('object'));
  it.each(cfg.remotePatterns.map((p) => p.hostname))('allowed host %s -> ok', (h) =>
    expect(typeof parseImageQuery(q({ url: `https://${h}/x.webp`, w: '320', q: '70' }))).toBe('object'));
  it.each([
    ['disallowed host', { url: 'https://evil.example.com/a.jpg', w: '320', q: '70' }],
    ['supabase host (not in remotePatterns)', { url: 'https://stsdtacfauprzrdebmzg.supabase.co/a.webp', w: '320', q: '70' }],
    ['http, not https', { url: 'http://media.bachatacalendar.co.uk/a.jpg', w: '320', q: '70' }],
    ['userinfo in url', { url: 'https://x@media.bachatacalendar.co.uk/a.jpg', w: '320', q: '70' }],
    ['width not in sizes', { url: SRC, w: '321', q: '70' }],
    ['width 4000', { url: SRC, w: '4000', q: '70' }],
    ['width not a number', { url: SRC, w: '320px', q: '70' }],
    ['quality not in qualities', { url: SRC, w: '320', q: '75' }],
    ['quality missing', { url: SRC, w: '320' }],
    ['width missing', { url: SRC, q: '70' }],
    ['url missing', { w: '320', q: '70' }],
    ['relative url', { url: '/a.jpg', w: '320', q: '70' }],
    ['SVG refused', { url: `${HOST}/logo.svg`, w: '320', q: '70' }],
  ])('%s -> 400 reason', (_l, o) => expect(typeof parseImageQuery(q(o as Record<string, string>))).toBe('string'));
});

describe('output format follows Accept', () => {
  it('webp when accepted', () => expect(chooseFormat('image/avif,image/webp,*/*')).toBe('webp'));
  it('source format when not accepted', () => expect(chooseFormat('image/png,image/*;q=0.8')).toBe('orig'));
  it('no Accept -> source format', () => expect(chooseFormat(null)).toBe('orig'));
  it('webp and orig are different cache keys (never WebP to a non-WebP client)', () => {
    const p = ok({ url: SRC, w: '320', q: '70' });
    expect(internalImageUrl(p, 'webp')).not.toBe(internalImageUrl(p, 'orig'));
    expect(fromInternalImageUrl(internalImageUrl(p, 'orig'))?.fmt).toBe('orig');
    expect(fromInternalImageUrl(internalImageUrl(p, 'webp'))?.params).toEqual(p);
  });
  it('the internal key has no cookie, host or auth (same image for signed-in visitors)', () => {
    const u = new URL(internalImageUrl(ok({ url: SRC, w: '320', q: '70' }), 'webp'));
    expect(u.host).toBe('cached-app.internal');
    expect([...u.searchParams.keys()].sort()).toEqual(['q', 'url', 'w']);
  });
  it('a page key is not read as an image', () => expect(fromInternalImageUrl('https://cached-app.internal/__h/x/_vercel/image')).toBeNull());
});

function binding(info: Record<string, unknown>, opts: { throwOn?: 'info' | 'output' } = {}) {
  const calls: { transform?: unknown; output?: Record<string, unknown> } = {};
  const b: ImagesBinding = {
    info: async () => {
      if (opts.throwOn === 'info') throw Object.assign(new Error('quota'), { code: 9422 });
      return info as never;
    },
    input: () => {
      const t = {
        transform(x: unknown) {
          calls.transform = x;
          return t;
        },
        async output(o: Record<string, unknown>) {
          calls.output = o;
          if (opts.throwOn === 'output') throw new Error('binding error');
          return { response: () => new Response('OUT'), contentType: () => String(o.format) };
        },
      };
      return t as never;
    },
  };
  return { b, calls };
}
const upstream = (type = 'image/jpeg', status = 200, headers: Record<string, string> = {}) =>
  vi.fn(async () => new Response(status === 200 ? 'BYTES' : null, { status, headers: { 'content-type': type, ...headers } }));
const P = () => ok({ url: SRC, w: '640', q: '70' });

describe('renderImage', () => {
  it('webp out, quality and width passed, cache headers as Vercel', async () => {
    const { b, calls } = binding({ format: 'image/jpeg', width: 2000, height: 1000, fileSize: 1 });
    const res = await renderImage(P(), 'webp', b, upstream());
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/webp');
    expect(calls.output).toMatchObject({ format: 'image/webp', quality: 70 });
    expect(calls.transform).toEqual({ width: 640, fit: 'scale-down' });
    expect(res.headers.get('cache-control')).toBe(`public, max-age=${IMAGE_CONFIG.minimumCacheTTL}, must-revalidate`);
    expect(res.headers.get('cloudflare-cdn-cache-control')).toBe(`max-age=${IMAGE_CONFIG.minimumCacheTTL}`);
  });
  it('never upscales: width capped at the source width', async () => {
    const { b, calls } = binding({ format: 'image/png', width: 300, height: 300, fileSize: 1 });
    await renderImage(P(), 'orig', b, upstream('image/png'));
    expect(calls.transform).toEqual({ width: 300, fit: 'scale-down' });
    expect(calls.output?.format).toBe('image/png');
  });
  it('without WebP in Accept the source format is kept (avif stays avif)', async () => {
    const { b, calls } = binding({ format: 'image/avif', width: 900, height: 900, fileSize: 1 });
    await renderImage(P(), 'orig', b, upstream('image/avif'));
    expect(calls.output?.format).toBe('image/avif');
  });
  it('GIF (animated or not) is passed through untouched', async () => {
    const { b, calls } = binding({ format: 'image/gif', width: 900, height: 900, fileSize: 1 });
    const res = await renderImage(P(), 'webp', b, upstream('image/gif'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/gif');
    expect(await res.text()).toBe('BYTES');
    expect(calls.output).toBeUndefined();
  });
  it('SVG source refused even behind a .jpg name', async () => {
    const { b } = binding({ format: 'image/svg+xml' });
    expect((await renderImage(P(), 'webp', b, upstream('image/svg+xml'))).status).toBe(400);
    expect((await renderImage(P(), 'webp', b, upstream('application/octet-stream'))).status).toBe(400);
  });
  it.each([
    ['quota / info error', { throwOn: 'info' as const }],
    ['binding output error', { throwOn: 'output' as const }],
  ])('never breaks: %s -> 302 to the original, no-store', async (_l, o) => {
    const { b } = binding({ format: 'image/jpeg', width: 2000, height: 1, fileSize: 1 }, o);
    const res = await renderImage(P(), 'webp', b, upstream());
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(SRC);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('cloudflare-cdn-cache-control')).toBe('no-store');
  });
  it('never breaks: no IMAGES binding -> 302', async () => {
    expect((await renderImage(P(), 'webp', undefined, upstream())).status).toBe(302);
  });
  it('never breaks: unsupported input (binding cannot encode) passed through', async () => {
    const { b } = binding({ format: 'image/heic', width: 10, height: 10, fileSize: 1 });
    const res = await renderImage(P(), 'webp', b, upstream('image/heic'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/heic');
  });
  it('upstream 5xx / network -> 302 fallback', async () => {
    const { b } = binding({});
    expect((await renderImage(P(), 'webp', b, upstream('text/plain', 503))).status).toBe(302);
    expect((await renderImage(P(), 'webp', b, vi.fn(async () => { throw new Error('dns'); }))).status).toBe(302);
  });
  it('upstream 404 -> 404, cached as live (14400 s)', async () => {
    const res = await renderImage(P(), 'webp', binding({}).b, upstream('text/plain', 404));
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('public, max-age=14400, must-revalidate');
  });
  it('a redirect to a host outside the list is NOT followed', async () => {
    const f = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'https://evil.example.com/a.jpg' } }));
    const res = await renderImage(P(), 'webp', binding({}).b, f);
    expect(res.status).toBe(400);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('a redirect to an allowed host is followed', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 301, headers: { location: `${HOST}/b.jpg` } }))
      .mockResolvedValueOnce(new Response('BYTES', { headers: { 'content-type': 'image/jpeg' } }));
    const { b } = binding({ format: 'image/jpeg', width: 2000, height: 1, fileSize: 1 });
    expect((await renderImage(P(), 'webp', b, f)).status).toBe(200);
    expect(f.mock.calls[1][0]).toBe(`${HOST}/b.jpg`);
    expect(f.mock.calls[0][1]).toMatchObject({ redirect: 'manual' });
  });
  it('gateway adds Vary: Accept on 200 only', () => {
    expect(withVaryAccept(new Response('x')).headers.get('vary')).toBe('Accept');
    expect(withVaryAccept(new Response(null, { status: 302 })).headers.get('vary')).toBeNull();
  });
});

describe('old open tabs: /assets/* miss', () => {
  const req = () => new Request('https://www.bachatacalendar.co.uk/assets/old-abc.js', { headers: { cookie: '__vdpl=dpl_1' } });
  const is404 = async (res: Response) => {
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('cloudflare-cdn-cache-control')).toBe('no-store');
    expect(res.headers.get('content-type')).not.toContain('html');
  };
  it('without CF_VERCEL_ORIGIN: plain 404, origin never called', async () => {
    const f = vi.fn();
    await is404(await assetMiss(req(), false, f));
    expect(f).not.toHaveBeenCalled();
  });
  it('with it: fetched from the origin with the original request (cookies kept)', async () => {
    const f = vi.fn(async (r: Request) => new Response('JS', { headers: { 'content-type': 'text/javascript', 'x-cookie': r.headers.get('cookie') ?? '' } }));
    const res = await assetMiss(req(), true, f);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-cookie')).toBe('__vdpl=dpl_1');
    expect((f.mock.calls[0][0] as Request).redirect).toBe('manual');
  });
  it('origin 404 stays 404', async () => is404(await assetMiss(req(), true, async () => new Response('nf', { status: 404 }))));
  it('origin HTML 200 (SPA fallback) is never passed on', async () =>
    is404(await assetMiss(req(), true, async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }))));
  it('origin redirect / error -> 404', async () => {
    await is404(await assetMiss(req(), true, async () => new Response(null, { status: 307, headers: { location: '/' } })));
    await is404(await assetMiss(req(), true, async () => { throw new Error('x'); }));
  });
});

describe('purge both copies', () => {
  const r = (status: number) => async () => new Response(JSON.stringify({ ok: status < 300 }), { status });
  const post = () => new Request('https://www.bachatacalendar.co.uk/api/revalidate', { method: 'POST', body: '{}' });
  const revalidateBoth = (w: () => Promise<Response>, o: () => Promise<Response>) => revalidateBothReal(post(), w, o);
  it('200 only when both succeed', async () => expect((await revalidateBoth(r(200), r(200))).status).toBe(200));
  it('bad secret: 401 and NOT forwarded', async () => {
    const origin = vi.fn(r(200));
    expect((await revalidateBoth(r(401), origin)).status).toBe(401);
    expect(origin).not.toHaveBeenCalled();
  });
  it.each([
    ['workers 502', r(502), r(200)],
    ['origin 502', r(200), r(502)],
    ['origin 401', r(200), r(401)],
    ['origin redirect', r(200), r(308)],
    ['origin network error', r(200), async () => { throw new Error('x'); }],
  ])('%s -> 502', async (_l, w, o) => expect((await revalidateBoth(w, o)).status).toBe(502));
  it('workers failure still refreshes the origin', async () => {
    const origin = vi.fn(r(200));
    await revalidateBoth(r(502), origin);
    expect(origin).toHaveBeenCalledTimes(1);
  });
});

describe('/api/version on Workers', () => {
  it('runtime id wins', () => expect(deploymentId('dpl_run', 'dpl_baked')).toBe('dpl_run'));
  it('no runtime env var -> the build-time id', () => expect(deploymentId(undefined, 'dpl_baked')).toBe('dpl_baked'));
  it('neither -> empty', () => expect(deploymentId(undefined, undefined)).toBe(''));
});

describe('scripts/cf-carry-assets.mjs', () => {
  const NOW = Date.parse('2026-12-22T00:00:00Z');
  const iso = (daysAgo: number) => new Date(NOW - daysAgo * 86400000).toISOString();
  function build(files: string[]) {
    const dir = mkdtempSync(path.join(tmpdir(), 'cfcarry-'));
    mkdirSync(path.join(dir, 'assets'));
    for (const f of files) writeFileSync(path.join(dir, 'assets', f), f);
    return dir;
  }
  const site = (manifest: unknown, files: Record<string, string> = {}, status = 200) =>
    vi.fn(async (u: string) => {
      const p = new URL(u).pathname;
      if (p === '/cf-assets.json') return manifest === null ? new Response('nf', { status: 404 }) : new Response(JSON.stringify(manifest), { status });
      const name = p.replace('/assets/', '');
      return name in files ? new Response(files[name], { headers: { 'content-type': 'text/javascript' } }) : new Response('nf', { status: 404 });
    });
  const run = (dir: string, f: unknown) => carryMain(['--from', 'https://www.x.test', '--dir', dir], { fetch: f, now: NOW, log: () => {}, err: () => {}, retryMs: 0 });

  it('only plain file names are accepted', () => {
    for (const bad of ['../x.js', 'a/b.js', 'a\\b.js', '.env', '..', '']) expect(safeName(bad)).toBe(false);
    expect(safeName('index-Ab_9.js')).toBe(true);
    expect(() => parseManifest(JSON.stringify({ version: 1, files: { '../../etc': iso(0) } }))).toThrow();
  });
  it('carries files the new build lacks, younger than 7 days only', () => {
    const plan = planCarry({ 'old.js': iso(1), 'stale.js': iso(8), 'same.js': iso(0) }, ['same.js'], NOW);
    expect(plan).toEqual(['old.js']);
    expect(MAX_AGE_MS).toBe(7 * 86400000);
  });
  it('never carries past the Cloudflare file limit: the oldest go first', () => {
    const old: Record<string, string> = { 'oldest.js': iso(3) };
    for (let i = 0; i < MAX_ASSETS; i++) old[`f${i}.js`] = iso(1);
    const plan = planCarry(old, ['new.js'], NOW);
    expect(plan).toHaveLength(MAX_ASSETS - 1);
    expect(plan).not.toContain('oldest.js');
    expect(MAX_ASSETS).toBeLessThan(100_000);
  });
  it('first run (no manifest): ok, manifest written', async () => {
    const dir = build(['a.js']);
    expect(await run(dir, site(null))).toBe(0);
    const m = JSON.parse(readFileSync(path.join(dir, 'cf-assets.json'), 'utf8'));
    expect(m).toEqual({ version: 1, files: { 'a.js': new Date(NOW).toISOString() } });
  });
  it('downloads old files and keeps their time in the new manifest', async () => {
    const dir = build(['b.js']);
    const code = await run(dir, site({ version: 1, files: { 'a.js': iso(2), 'z.js': iso(9) } }, { 'a.js': 'OLD' }));
    expect(code).toBe(0);
    expect(readFileSync(path.join(dir, 'assets', 'a.js'), 'utf8')).toBe('OLD');
    expect(existsSync(path.join(dir, 'assets', 'z.js'))).toBe(false);
    const m = JSON.parse(readFileSync(path.join(dir, 'cf-assets.json'), 'utf8'));
    expect(m.files).toEqual({ 'a.js': iso(2), 'b.js': new Date(NOW).toISOString() });
  });
  it.each([
    ['a listed file 404s', site({ version: 1, files: { 'gone.js': iso(1) } })],
    ['manifest not JSON (HTML page)', vi.fn(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }))],
    ['manifest 500', site({}, {}, 500)],
    ['manifest wrong shape', site({ files: [] })],
    ['manifest path escape', site({ version: 1, files: { '../x': iso(1) } })],
  ])('%s -> non-zero', async (_l, f) => {
    const dir = build(['b.js']);
    expect(await run(dir, f)).toBe(1);
  });
  it(`downloads ${CONCURRENCY} at a time and keeps every file`, async () => {
    const names = Array.from({ length: CONCURRENCY * 3 + 5 }, (_, i) => `f${i}.js`);
    const serve = site(
      { version: 1, files: Object.fromEntries(names.map((n) => [n, iso(1)])) },
      Object.fromEntries(names.map((n) => [n, `body ${n}`])),
    );
    let live = 0;
    let peak = 0;
    const f = async (u: string) => {
      peak = Math.max(peak, ++live);
      await new Promise((r) => setTimeout(r, 1));
      live--;
      return serve(u);
    };
    const dir = build(['b.js']);
    expect(await run(dir, f)).toBe(0);
    expect(peak).toBe(CONCURRENCY);
    for (const n of names) expect(readFileSync(path.join(dir, 'assets', n), 'utf8')).toBe(`body ${n}`);
  });
  it.each([
    ['429', () => new Response('slow', { status: 429 })],
    ['503', () => new Response('busy', { status: 503 })],
    ['network error', () => { throw new TypeError('fetch failed'); }],
  ])('%s is tried again, 3 times in all', async (_l, bad) => {
    for (const [fails, code] of [[2, 0], [3, 1]]) {
      const serve = site({ version: 1, files: { 'a.js': iso(1) } }, { 'a.js': 'OLD' });
      let calls = 0;
      const f = async (u: string) => (u.endsWith('/a.js') && ++calls <= fails ? bad() : serve(u));
      expect(await run(build(['b.js']), f)).toBe(code);
      expect(calls).toBe(3);
    }
  });
  it('a 404 is not tried again', async () => {
    const serve = site({ version: 1, files: { 'gone.js': iso(1) } });
    expect(await run(build(['b.js']), serve)).toBe(1);
    expect(serve.mock.calls.length).toBe(2);
  });
  it('no build / no --from -> exit 2', async () => {
    expect(await carryMain(['--from', 'https://x.test', '--dir', '/nonexistent-cfcarry'], { err: () => {} })).toBe(2);
    expect(await carryMain([], { err: () => {} })).toBe(2);
  });
});
