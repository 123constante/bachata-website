// @vitest-environment node
// Bounded work for the picture routes: one variant per stored picture, no very
// large source read whole, no very large picture decoded.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { crc32 } from 'node:zlib';
import sharp from 'sharp';
import { parseImageQuery, renderImage, MAX_SOURCE_BYTES, type ImageParams, type ImagesBinding } from '../workers/images';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

const decoders = vi.hoisted(() => ({ png: vi.fn(), jpeg: vi.fn(), webp: vi.fn() }));
vi.mock('@jsquash/png/decode', () => ({ default: decoders.png, init: async () => {} }));
vi.mock('@jsquash/jpeg/decode', () => ({ default: decoders.jpeg, init: async () => {} }));
vi.mock('@jsquash/webp/decode', () => ({ default: decoders.webp, init: async () => {} }));
vi.mock('@jsquash/jpeg/encode', () => ({ default: vi.fn(), init: async () => {} }));
vi.mock('@jsquash/resize', () => ({ default: vi.fn(), initResize: async () => {} }));
vi.mock('@resvg/resvg-wasm', () => ({ initWasm: async () => {}, Resvg: class {} }));
vi.mock('@resvg/resvg-wasm/index_bg.wasm?module', () => ({ default: {} }));
vi.mock('@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm?module', () => ({ default: {} }));
vi.mock('@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm?module', () => ({ default: {} }));
vi.mock('@jsquash/png/codec/pkg/squoosh_png_bg.wasm?module', () => ({ default: {} }));
vi.mock('@jsquash/webp/codec/dec/webp_dec.wasm?module', () => ({ default: {} }));
vi.mock('@jsquash/resize/lib/resize/pkg/squoosh_resize_bg.wasm?module', () => ({ default: {} }));

import shim from '../workers/sharp-shim';
import { fetchImageBytes } from '../app/lib/ogCardRender';

const SRC = 'https://media.bachatacalendar.co.uk/covers/a.jpg';
const parse = (url: string) => parseImageQuery(new URLSearchParams({ url, w: '320', q: '70' })) as ImageParams;

/** A PNG header declaring width x height, with no pixel data to speak of. */
function pngHeader(width: number, height: number): Buffer {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(b);
  b.write('IHDR', 12);
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  b[24] = 8;
  b[25] = 2;
  b.writeUInt32BE(crc32(b.subarray(12, 29)), 29);
  const idat = Buffer.from([0, 0, 0, 0, 0x49, 0x44, 0x41, 0x54, 0x35, 0xaf, 0x06, 0x1e]);
  return Buffer.concat([b, idat]);
}

describe('/_vercel/image source address', () => {
  it('drops the query string and fragment, so they cannot mint variants', () => {
    expect(parse(`${SRC}?x=1#y`).src.href).toBe(SRC);
    expect(parse(`${SRC}?x=2`)).toEqual(parse(SRC));
  });
});

describe('/_vercel/image source size', () => {
  const binding = () => {
    const info = vi.fn(async () => ({ format: 'image/gif' }));
    return { info, b: { info, input: vi.fn() } as unknown as ImagesBinding };
  };
  const run = (res: Response, b: ImagesBinding) => renderImage(parse(SRC), 'webp', b, async () => res);

  it('a declared length over the limit goes to the original, unread', async () => {
    const { b, info } = binding();
    const res = new Response('x', { headers: { 'content-type': 'image/jpeg', 'content-length': String(MAX_SOURCE_BYTES + 1) } });
    const out = await run(res, b);
    expect(out.status).toBe(302);
    expect(out.headers.get('location')).toBe(SRC);
    expect(info).not.toHaveBeenCalled();
  });
  it('the same with no declared length', async () => {
    const { b, info } = binding();
    const out = await run(new Response(new Uint8Array(MAX_SOURCE_BYTES + 1), { headers: { 'content-type': 'image/jpeg' } }), b);
    expect(out.status).toBe(302);
    expect(info).not.toHaveBeenCalled();
  });
  it('the largest stored picture measured (6.4 MB) is still processed', async () => {
    const { b } = binding();
    const out = await run(new Response(new Uint8Array(6_400_000), { headers: { 'content-type': 'image/gif' } }), b);
    expect(out.status).toBe(200);
    expect((await out.arrayBuffer()).byteLength).toBe(6_400_000);
  });
});

describe('pixel limit before decoding (Workers shim)', () => {
  it('refuses an oversized picture without decoding it', async () => {
    await expect(shim(pngHeader(10_000, 10_000)).resize(100, 100).toBuffer()).rejects.toThrow(/pixel limit/);
    await expect(shim(pngHeader(10_000, 10_000)).metadata()).rejects.toThrow(/pixel limit/);
    expect(decoders.png).not.toHaveBeenCalled();
  });
  it('sizes a picture from its header (JPEG, WebP, GIF, PNG)', async () => {
    const real = (f: 'jpeg' | 'webp' | 'gif' | 'png') =>
      sharp({ create: { width: 40, height: 30, channels: 3, background: '#000' } })[f]().toBuffer();
    for (const f of ['jpeg', 'webp', 'gif', 'png'] as const) {
      expect(await shim(await real(f)).metadata()).toMatchObject({ width: 40, height: 30 });
    }
  });
});

describe('share card source pixels', () => {
  afterEach(() => vi.unstubAllGlobals());
  const serve = (b: Buffer) => vi.stubGlobal('fetch', async () => new Response(new Uint8Array(b)));

  it('an oversized picture counts as no picture', async () => {
    serve(pngHeader(10_000, 10_000));
    expect(await fetchImageBytes(SRC)).toBeNull();
  });
  it('a 48 MP photo and the largest stored picture (2988x5312) are kept', async () => {
    for (const [w, h] of [[8064, 6048], [2988, 5312]]) {
      serve(pngHeader(w, h));
      expect(await fetchImageBytes(SRC)).not.toBeNull();
    }
  });
});
