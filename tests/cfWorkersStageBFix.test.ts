import { describe, it, expect, vi } from 'vitest';
import { assetMiss, revalidateBoth } from '../workers/gateway';
import { imageError, parseImageQuery, renderImage, type ImagesBinding, type ImageParams } from '../workers/images';

// Cloudflare stage B fix round (docs/briefs/cf-website-b-fix.md, review 3530-r1
// findings 2, 4, 5). Each block fails on head 296bf9a10.

const SITE = 'https://www.bachatacalendar.co.uk';
const HOST = 'https://media.bachatacalendar.co.uk';

describe('A. loop guard on origin fetches (x-cf-hop)', () => {
  const asset = (h: Record<string, string> = {}) =>
    new Request(`${SITE}/assets/old-abc.js`, { headers: { cookie: '__vdpl=dpl_1', authorization: 'Bearer t', ...h } });
  const js = () => new Response('JS', { headers: { 'content-type': 'text/javascript' } });

  it('assetMiss marks the origin fetch, keeps cookie and Authorization', async () => {
    const f = vi.fn(async () => js());
    expect((await assetMiss(asset(), true, f)).status).toBe(200);
    const sent = f.mock.calls[0][0] as Request;
    expect(sent.headers.get('x-cf-hop')).toBe('1');
    expect(sent.headers.get('cookie')).toBe('__vdpl=dpl_1');
    expect(sent.headers.get('authorization')).toBe('Bearer t');
  });
  it('assetMiss: an already-marked request -> 508 no-store, never forwarded', async () => {
    const f = vi.fn(async () => js());
    const res = await assetMiss(asset({ 'x-cf-hop': '1' }), true, f);
    expect(res.status).toBe(508);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('cloudflare-cdn-cache-control')).toBe('no-store');
    expect(f).not.toHaveBeenCalled();
  });

  const post = (h: Record<string, string> = {}) =>
    new Request(`${SITE}/api/revalidate`, { method: 'POST', headers: { authorization: 'Bearer s', ...h }, body: '{"tags":["x"]}' });
  const ok = async () => new Response('{"ok":true}', { status: 200 });

  it('revalidateBoth marks the origin fetch, keeps Authorization and body', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 200 }));
    const workers = vi.fn(ok);
    expect((await revalidateBoth(post(), workers, f)).status).toBe(200);
    const sent = f.mock.calls[0][0] as Request;
    expect(sent.headers.get('x-cf-hop')).toBe('1');
    expect(sent.headers.get('authorization')).toBe('Bearer s');
    expect(sent.method).toBe('POST');
    expect(sent.redirect).toBe('manual');
    expect(await sent.text()).toBe('{"tags":["x"]}');
    expect((workers.mock.calls[0][0] as Request).headers.has('x-cf-hop')).toBe(false);
  });
  it('revalidateBoth: an already-marked request -> 508 no-store, never forwarded', async () => {
    const f = vi.fn(ok);
    const res = await revalidateBoth(post({ 'x-cf-hop': '1' }), vi.fn(ok), f);
    expect(res.status).toBe(508);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(f).not.toHaveBeenCalled();
  });
});

describe('B. a throw in the Workers leg', () => {
  const post = () => new Request(`${SITE}/api/revalidate`, { method: 'POST', body: '{}' });
  it('origin still called, answer 502', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 200 }));
    const res = await revalidateBoth(post(), async () => { throw new Error('app.fetch rejected'); }, f);
    expect(res.status).toBe(502);
    expect(f).toHaveBeenCalledTimes(1);
    expect(((await res.json()) as { workers: { body: string } }).workers.body).toBe('app.fetch rejected');
  });
  it('bad secret still 401 and not forwarded', async () => {
    const f = vi.fn(async () => new Response('{}'));
    expect((await revalidateBoth(post(), async () => new Response('no', { status: 401 }), f)).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });
});

describe('C. /_vercel/image headers as live', () => {
  const ERR_CC = 'public, max-age=14400, must-revalidate';
  const binding: ImagesBinding = {
    info: async () => ({ format: 'image/jpeg', width: 2000 }),
    input: () => {
      const t = { transform: () => t, output: async () => ({ response: () => new Response('OUT'), contentType: () => 'image/webp' }) };
      return t as never;
    },
  };
  const up = (status = 200) => vi.fn(async () => new Response(status === 200 ? 'B' : null, { status, headers: { 'content-type': 'image/jpeg' } }));
  const params = (path: string) => parseImageQuery(new URLSearchParams({ url: `${HOST}${path}`, w: '640', q: '70' })) as ImageParams;

  it('200: CSP, content-disposition filename, TTL', async () => {
    const res = await renderImage(params('/covers/1c491a28.webp'), 'webp', binding, up());
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toBe("script-src 'none'; sandbox;");
    expect(res.headers.get('content-disposition')).toBe('inline; filename="1c491a28.webp"');
    expect(res.headers.get('cache-control')).toBe('public, max-age=2678400, must-revalidate');
  });
  it.each([
    ['/a/%22x%22.jpg', '_x_.jpg'],
    ['/a/caf%C3%A9.jpg', 'caf_.jpg'],
    ['/a/b%0D%0Ax.jpg', 'b__x.jpg'],
    ['/a/%E0%A4%A.jpg', '_E0_A4_A.jpg'],
    ['/a/', 'image'],
    ['/a/%22%22', 'image'],
  ])('filename %s -> %s (header-safe, never throws)', async (path, want) => {
    const res = await renderImage(params(path), 'webp', binding, up());
    expect(res.headers.get('content-disposition')).toBe(`inline; filename="${want}"`);
  });
  it('400: text/plain, 14400 s, Workers Cache capped at 14400', () => {
    const res = imageError(400, '"url" parameter is not allowed');
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe(ERR_CC);
    expect(res.headers.get('cloudflare-cdn-cache-control')).toBe('max-age=14400');
  });
  it('source 404 -> 404 with the same 14400 s header', async () => {
    const res = await renderImage(params('/gone.jpg'), 'webp', binding, up(404));
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe(ERR_CC);
    expect(res.headers.get('cloudflare-cdn-cache-control')).toBe('max-age=14400');
  });
  it('302 fallback and 5xx stay no-store', async () => {
    const fb = await renderImage(params('/a.jpg'), 'webp', undefined, up());
    expect(fb.status).toBe(302);
    expect(fb.headers.get('cache-control')).toBe('no-store');
    const e = imageError(508, 'too many redirects');
    expect(e.headers.get('cache-control')).toBe('no-store');
    expect(e.headers.get('cloudflare-cdn-cache-control')).toBe('no-store');
  });
});
