// A Workers-safe stand-in for the parts of sharp that
// app/lib/ogCardRender.ts calls, so /api/og/card renders a real card on
// workerd. sharp is libvips (a native module) and cannot load there; this
// file is aliased to "sharp" for CF_WORKERS builds only (vite.config.ts). The
// Vercel build keeps real sharp. NOT a general sharp: only these calls --
//   sharp({ create }), sharp({ text }) (Pango-style <span> markup, fontfile,
//   dpi 72, letter_spacing in 1024ths), sharp(buffer) for JPEG/PNG/WebP/GIF/SVG,
//   .rotate() (EXIF), .resize(inside|cover, withoutEnlargement), .flatten,
//   .blur(sigma), .linear(a, b), .composite(left/top | gravity centre),
//   .metadata() (width, height, orientation, pageHeight), .png(), .jpeg({quality}),
//   and the limitInputPixels option (checked on the header, before decoding).
// Codecs are WebAssembly, imported as compiled modules (workerd forbids
// compiling wasm from bytes at runtime): mozjpeg + libwebp + squoosh png +
// squoosh resize (lanczos3) from @jsquash, resvg for SVG and text, omggif
// (pure JS) for GIF.
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
// @ts-expect-error wasm module import (Cloudflare Vite plugin)
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm?module";
import decodeJpeg, { init as initJpegDec } from "@jsquash/jpeg/decode";
import encodeJpeg, { init as initJpegEnc } from "@jsquash/jpeg/encode";
import decodePng, { init as initPngDec } from "@jsquash/png/decode";
import decodeWebp, { init as initWebpDec } from "@jsquash/webp/decode";
import resizeImage, { initResize } from "@jsquash/resize";
// @ts-expect-error wasm module import
import jpegDecWasm from "@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm?module";
// @ts-expect-error wasm module import
import jpegEncWasm from "@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm?module";
// @ts-expect-error wasm module import
import pngWasm from "@jsquash/png/codec/pkg/squoosh_png_bg.wasm?module";
// @ts-expect-error wasm module import
import webpDecWasm from "@jsquash/webp/codec/dec/webp_dec.wasm?module";
// @ts-expect-error wasm module import
import resizeWasm from "@jsquash/resize/lib/resize/pkg/squoosh_resize_bg.wasm?module";
// The same TTFs the renderer bundles (same ?bytes modules, so no second copy).
// @ts-expect-error ?bytes import (vite.fileBytes.ts)
import interSemiB64 from "../app/lib/ogCardFonts/Inter-SemiBold.ttf?bytes";
// @ts-expect-error ?bytes import (vite.fileBytes.ts)
import interRegB64 from "../app/lib/ogCardFonts/Inter-Regular.ttf?bytes";
// @ts-expect-error no types for omggif
import { GifReader } from "omggif";

// workerd (and Node) have no ImageData; the emscripten codecs construct one.
if (typeof (globalThis as { ImageData?: unknown }).ImageData === "undefined") {
  (globalThis as Record<string, unknown>).ImageData = class ImageData {
    data: Uint8ClampedArray; width: number; height: number; colorSpace = "srgb";
    constructor(data: Uint8ClampedArray | number, width: number, height?: number) {
      if (typeof data === "number") { this.width = data; this.height = width; this.data = new Uint8ClampedArray(data * width * 4); }
      else { this.data = data; this.width = width; this.height = height ?? data.length / 4 / width; }
    }
  };
}

let ready: Promise<void> | null = null;
function init(): Promise<void> {
  if (!ready) {
    ready = Promise.all([
      initWasm(resvgWasm as WebAssembly.Module),
      initJpegDec(jpegDecWasm as WebAssembly.Module),
      initJpegEnc(jpegEncWasm as WebAssembly.Module),
      initPngDec(pngWasm as WebAssembly.Module),
      initWebpDec(webpDecWasm as WebAssembly.Module),
      initResize(resizeWasm as WebAssembly.Module),
    ]).then(() => undefined);
    ready.catch(() => { ready = null; });
  }
  return ready;
}

/** Straight (not premultiplied) RGBA, row-major. */
interface Raw { data: Uint8ClampedArray; width: number; height: number; orientation?: number }
type Color = { r: number; g: number; b: number; alpha?: number };

// Buffers this shim produced map straight back to their pixels, so the
// renderer's many png() round trips never pay a PNG decode.
const produced = new WeakMap<object, Raw>();

const isAt = (b: Uint8Array, off: number, s: string) => [...s].every((c, i) => b[off + i] === c.charCodeAt(0));

function sniff(b: Uint8Array): "png" | "jpeg" | "webp" | "gif" | "svg" | null {
  if (b[0] === 0x89 && isAt(b, 1, "PNG")) return "png";
  if (b[0] === 0xff && b[1] === 0xd8) return "jpeg";
  if (isAt(b, 0, "RIFF") && isAt(b, 8, "WEBP")) return "webp";
  if (isAt(b, 0, "GIF8")) return "gif";
  const head = new TextDecoder().decode(b.subarray(0, 512)).replace(/^\uFEFF/, "").trimStart();
  if (head.startsWith("<svg") || head.startsWith("<?xml")) return "svg";
  return null;
}

/** EXIF orientation of a JPEG (APP1 "Exif"), 1 when absent. */
function jpegOrientation(b: Uint8Array): number {
  let p = 2;
  while (p + 4 < b.length && b[p] === 0xff) {
    const marker = b[p + 1];
    const len = (b[p + 2] << 8) | b[p + 3];
    if (marker === 0xe1 && isAt(b, p + 4, "Exif\0\0")) {
      const t = p + 10;
      const le = b[t] === 0x49;
      const u16 = (o: number) => (le ? b[t + o] | (b[t + o + 1] << 8) : (b[t + o] << 8) | b[t + o + 1]);
      const u32 = (o: number) => (le ? (u16(o) | (u16(o + 2) << 16)) : ((u16(o) << 16) | u16(o + 2))) >>> 0;
      const ifd = u32(4);
      const n = u16(ifd);
      for (let i = 0; i < n; i++) {
        const e = ifd + 2 + i * 12;
        if (u16(e) === 0x0112) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : 1; }
      }
      return 1;
    }
    if (marker === 0xda) break;
    p += 2 + len;
  }
  return 1;
}

/** Pictures over this many pixels are refused before decoding. */
const MAX_PIXELS = 50_000_000;

function checkPixels(width: number, height: number, limit: number): void {
  if (width * height > limit) throw new Error("Input image exceeds pixel limit");
}

/** Width and height from the file header alone; null when it cannot be read. */
function headerSize(b: Uint8Array, kind: "png" | "jpeg" | "webp" | "gif"): { width: number; height: number } | null {
  const be16 = (o: number) => (b[o] << 8) | b[o + 1];
  const le16 = (o: number) => b[o] | (b[o + 1] << 8);
  const le24 = (o: number) => le16(o) | (b[o + 2] << 16);
  if (kind === "png") return b.length >= 24 ? { width: be16(16) * 65536 + be16(18), height: be16(20) * 65536 + be16(22) } : null;
  if (kind === "gif") return b.length >= 10 ? { width: le16(6), height: le16(8) } : null;
  if (kind === "webp") {
    if (b.length < 30) return null;
    if (isAt(b, 12, "VP8X")) return { width: le24(24) + 1, height: le24(27) + 1 };
    if (isAt(b, 12, "VP8 ")) return { width: le16(26) & 0x3fff, height: le16(28) & 0x3fff };
    if (!isAt(b, 12, "VP8L")) return null;
    const bits = (le24(21) | (b[24] << 24)) >>> 0;
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  for (let p = 2; p + 9 <= b.length; ) {
    if (b[p] !== 0xff) return null;
    const marker = b[p + 1];
    if (marker === 0xff) { p += 1; continue; } // fill byte
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { p += 2; continue; } // no length
    // Any start-of-frame (0xc4, 0xc8 and 0xcc are tables, not frames).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: be16(p + 7), height: be16(p + 5) };
    }
    p += 2 + be16(p + 2);
  }
  return null;
}

function svgRaw(svg: string, fontBuffers: Uint8Array[] = [], family?: string, limit = MAX_PIXELS): Raw {
  const r = new Resvg(svg, {
    font: { fontBuffers, loadSystemFonts: false, ...(family ? { defaultFontFamily: family } : {}) },
  });
  checkPixels(r.width, r.height, limit);
  const img = r.render();
  // resvg hands back premultiplied RGBA; everything here is straight alpha.
  const d = new Uint8ClampedArray(img.pixels);
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a && a < 255) { d[i] = (d[i] * 255) / a; d[i + 1] = (d[i + 1] * 255) / a; d[i + 2] = (d[i + 2] * 255) / a; }
  }
  const out = { data: d, width: img.width, height: img.height };
  img.free(); r.free();
  return out;
}

async function decode(input: Uint8Array, limit = MAX_PIXELS): Promise<Raw> {
  const known = produced.get(input);
  if (known) return known;
  await init();
  const ab = input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) as ArrayBuffer;
  const kind = sniff(input);
  if (kind && kind !== "svg") {
    const size = headerSize(input, kind);
    if (!size) throw new Error("sharp-shim: unreadable image header");
    checkPixels(size.width, size.height, limit);
  }
  switch (kind) {
    case "jpeg": {
      // preserveOrientation:false = raw stored pixels; .rotate() applies EXIF, as in sharp.
      const img = await decodeJpeg(ab, { preserveOrientation: false });
      return { data: img.data, width: img.width, height: img.height, orientation: jpegOrientation(input) };
    }
    case "png": { const img = await decodePng(ab); return { data: img.data as Uint8ClampedArray, width: img.width, height: img.height }; }
    case "webp": { const img = await decodeWebp(ab); return { data: img.data, width: img.width, height: img.height }; }
    case "gif": {
      // First frame only, as the renderer reads page 1 of an animation.
      const g = new GifReader(input);
      const data = new Uint8ClampedArray(g.width * g.height * 4);
      g.decodeAndBlitFrameRGBA(0, data);
      return { data, width: g.width, height: g.height };
    }
    case "svg": return svgRaw(new TextDecoder().decode(input), [], undefined, limit);
    default: throw new Error("sharp-shim: unsupported image format");
  }
}

function fill(width: number, height: number, c: Color): Raw {
  const data = new Uint8ClampedArray(width * height * 4);
  const a = Math.round((c.alpha ?? 1) * 255);
  for (let i = 0; i < data.length; i += 4) { data[i] = c.r; data[i + 1] = c.g; data[i + 2] = c.b; data[i + 3] = a; }
  return { data, width, height };
}

const fontCache = new Map<string, Uint8Array>();
const BUNDLED: Record<string, string> = { "Inter-SemiBold": interSemiB64 as string, "Inter-Regular": interRegB64 as string };
/** The TTF at `fontfile`. workerd's /tmp is per REQUEST (measured: a font the
 *  renderer wrote in request 1 is ENOENT in request 2, while its module-level
 *  fontPathCache still hands out that path). So read the file when it is there
 *  and otherwise fall back to the bundled bytes the renderer wrote it from,
 *  picked by the og-font-<name>-<digest>.ttf name the renderer gives it. */
function fontBytes(fontfile: string): Uint8Array {
  let bytes = fontCache.get(fontfile);
  if (bytes) return bytes;
  try {
    bytes = new Uint8Array(readFileSync(fontfile));
  } catch (e) {
    const name = /og-font-(Inter-SemiBold|Inter-Regular)-[0-9a-f]+\.ttf$/.exec(fontfile)?.[1];
    if (!name) throw e;
    bytes = new Uint8Array(Buffer.from(BUNDLED[name], "base64"));
  }
  fontCache.set(fontfile, bytes);
  return bytes;
}
/** Pango markup the renderer writes: one <span foreground letter_spacing>, text
 *  already XML-escaped. Drawn by resvg with the TTF at `fontfile` (read from
 *  the path the renderer wrote it to), then cropped to the ink, as libvips
 *  crops vips_text output. At dpi 72 a point is a pixel. */
function renderText(o: { text: string; fontfile: string; font: string; dpi?: number }): Raw {
  const bytes = fontBytes(o.fontfile);
  const m = /^(.*?)\s+(\d+(?:\.\d+)?)$/.exec(o.font);
  const family = m ? m[1] : o.font;
  const pt = m ? Number(m[2]) : 12;
  const px = pt * ((o.dpi ?? 72) / 72);
  const span = /^<span([^>]*)>([\s\S]*)<\/span>$/.exec(o.text.trim());
  const attrs = span ? span[1] : "";
  const body = span ? span[2] : o.text;
  const fg = /foreground="([^"]+)"/.exec(attrs)?.[1] ?? "#000000";
  const ls = Number(/letter_spacing="(-?\d+)"/.exec(attrs)?.[1] ?? 0) / 1024 * ((o.dpi ?? 72) / 72);
  const chars = [...body.replace(/&[a-z]+;/g, "x")].length;
  const W = Math.ceil(chars * (px * 1.2 + Math.abs(ls)) + px * 2);
  const H = Math.ceil(px * 2);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
    `<text x="${px / 2}" y="${Math.round(px * 1.3)}" font-family="${family}" font-size="${px}" fill="${fg}"` +
    (ls ? ` letter-spacing="${ls}"` : "") + ` xml:space="preserve">${body}</text></svg>`;
  return cropToInk(svgRaw(svg, [bytes], family));
}

function cropToInk(r: Raw): Raw {
  let x0 = r.width, x1 = -1, y0 = r.height, y1 = -1;
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if (r.data[(y * r.width + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < 0) return { data: new Uint8ClampedArray(4), width: 1, height: 1 };
  return extract(r, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}

function extract(r: Raw, left: number, top: number, w: number, h: number): Raw {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const s = ((top + y) * r.width + left) * 4;
    data.set(r.data.subarray(s, s + w * 4), y * w * 4);
  }
  return { data, width: w, height: h };
}

/** Apply EXIF orientation o (2..8) so the pixels display upright. */
function orient(r: Raw, o: number): Raw {
  if (o <= 1) return { ...r, orientation: undefined };
  const { width: W, height: H } = r;
  const swap = o >= 5;
  const dw = swap ? H : W, dh = swap ? W : H;
  const out = new Uint32Array(dw * dh);
  const src = new Uint32Array(r.data.buffer, r.data.byteOffset, W * H);
  for (let dy = 0; dy < dh; dy++) {
    for (let dx = 0; dx < dw; dx++) {
      let sx: number, sy: number;
      switch (o) {
        case 2: sx = W - 1 - dx; sy = dy; break;
        case 3: sx = W - 1 - dx; sy = H - 1 - dy; break;
        case 4: sx = dx; sy = H - 1 - dy; break;
        case 5: sx = dy; sy = dx; break;
        case 6: sx = dy; sy = H - 1 - dx; break;
        case 7: sx = W - 1 - dy; sy = H - 1 - dx; break;
        default: sx = W - 1 - dy; sy = dx; break; // 8
      }
      out[dy * dw + dx] = src[sy * W + sx];
    }
  }
  return { data: new Uint8ClampedArray(out.buffer), width: dw, height: dh };
}

async function resample(r: Raw, w: number, h: number): Promise<Raw> {
  if (w === r.width && h === r.height) return r;
  const img = await resizeImage(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), {
    width: w, height: h, method: "lanczos3", fitMethod: "stretch", premultiply: true, linearRGB: false,
  });
  return { data: img.data, width: img.width, height: img.height };
}

interface ResizeOpts { width?: number; height?: number; fit?: "inside" | "cover"; position?: string; withoutEnlargement?: boolean }

async function doResize(r: Raw, o: ResizeOpts): Promise<Raw> {
  const W = o.width ?? r.width, H = o.height ?? r.height;
  const fx = W / r.width, fy = H / r.height;
  if ((o.fit ?? "cover") === "inside") {
    let s = Math.min(fx, fy);
    if (o.withoutEnlargement && s > 1) s = 1;
    const w = s === fx ? W : Math.max(1, Math.round(r.width * s));
    const h = s === fy ? H : Math.max(1, Math.round(r.height * s));
    return resample(r, s === 1 ? r.width : w, s === 1 ? r.height : h);
  }
  const s = Math.max(fx, fy);
  const w = s === fx ? W : Math.max(W, Math.round(r.width * s));
  const h = s === fy ? H : Math.max(H, Math.round(r.height * s));
  const big = await resample(r, w, h);
  return extract(big, Math.floor((w - W) / 2), Math.floor((h - H) / 2), W, H);
}

function flatten(r: Raw, bg: Color): Raw {
  const d = new Uint8ClampedArray(r.data);
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255;
    if (a < 1) { d[i] = d[i] * a + bg.r * (1 - a); d[i + 1] = d[i + 1] * a + bg.g * (1 - a); d[i + 2] = d[i + 2] * a + bg.b * (1 - a); }
    d[i + 3] = 255;
  }
  return { data: d, width: r.width, height: r.height };
}

/** Gaussian blur approximated by three box passes (sizes per W. Jarosz /
 *  Ivan Kutskir), O(pixels) whatever the sigma, edges clamped. RGB only:
 *  the renderer blurs only flattened (opaque) images. */
function blur(r: Raw, sigma: number): Raw {
  const n = 3;
  const wIdeal = Math.sqrt((12 * sigma * sigma) / n + 1);
  let wl = Math.floor(wIdeal); if (wl % 2 === 0) wl--;
  const wu = wl + 2;
  const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4));
  const sizes = [0, 1, 2].map((i) => (i < m ? wl : wu));
  const { width: W, height: H } = r;
  const out = new Uint8ClampedArray(r.data);
  const a = new Float32Array(W * H), b = new Float32Array(W * H);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < W * H; i++) a[i] = r.data[i * 4 + c];
    for (const s of sizes) { const rad = (s - 1) / 2; boxH(a, b, W, H, rad); boxV(b, a, W, H, rad); }
    for (let i = 0; i < W * H; i++) out[i * 4 + c] = a[i];
  }
  return { data: out, width: W, height: H };
}
function boxH(src: Float32Array, dst: Float32Array, W: number, H: number, r: number) {
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < H; y++) {
    const row = y * W;
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += src[row + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) {
      dst[row + x] = acc * k;
      acc += src[row + Math.min(W - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
}
function boxV(src: Float32Array, dst: Float32Array, W: number, H: number, r: number) {
  const k = 1 / (2 * r + 1);
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += src[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) {
      dst[y * W + x] = acc * k;
      acc += src[Math.min(H - 1, y + r + 1) * W + x] - src[Math.max(0, y - r) * W + x];
    }
  }
}

function linear(r: Raw, mul: number, add: number): Raw {
  const d = new Uint8ClampedArray(r.data);
  for (let i = 0; i < d.length; i += 4) { d[i] = d[i] * mul + add; d[i + 1] = d[i + 1] * mul + add; d[i + 2] = d[i + 2] * mul + add; }
  return { data: d, width: r.width, height: r.height };
}

/** Porter-Duff "over" of `top` onto `base` at (left, top), clipped. */
function over(base: Raw, layer: Raw, left: number, topY: number): void {
  const B = base.data, L = layer.data;
  for (let y = 0; y < layer.height; y++) {
    const by = topY + y;
    if (by < 0 || by >= base.height) continue;
    for (let x = 0; x < layer.width; x++) {
      const bx = left + x;
      if (bx < 0 || bx >= base.width) continue;
      const li = (y * layer.width + x) * 4, bi = (by * base.width + bx) * 4;
      const sa = L[li + 3] / 255;
      if (sa === 0) continue;
      const da = B[bi + 3] / 255;
      const oa = sa + da * (1 - sa);
      for (let c = 0; c < 3; c++) B[bi + c] = (L[li + c] * sa + B[bi + c] * da * (1 - sa)) / oa;
      B[bi + 3] = oa * 255;
    }
  }
}

// --- PNG out: stored (uncompressed) deflate. These PNGs only ever travel
// between renderer steps inside one request (the cards themselves are JPEG),
// so CPU matters and bytes do not.
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b: Uint8Array): number { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function encodePngStored(r: Raw): Uint8Array {
  const rowLen = r.width * 4 + 1;
  const rawLen = rowLen * r.height;
  const raw = new Uint8Array(rawLen);
  for (let y = 0; y < r.height; y++) raw.set(r.data.subarray(y * r.width * 4, (y + 1) * r.width * 4), y * rowLen + 1);
  const blocks = Math.max(1, Math.ceil(rawLen / 65535));
  const z = new Uint8Array(2 + rawLen + blocks * 5 + 4);
  z[0] = 0x78; z[1] = 0x01;
  let p = 2, s1 = 1, s2 = 0;
  for (let i = 0; i < blocks; i++) {
    const len = Math.min(65535, rawLen - i * 65535);
    z[p++] = i === blocks - 1 ? 1 : 0; z[p++] = len & 0xff; z[p++] = len >> 8; z[p++] = ~len & 0xff; z[p++] = (~len >> 8) & 0xff;
    z.set(raw.subarray(i * 65535, i * 65535 + len), p); p += len;
  }
  for (let i = 0; i < rawLen; i++) { s1 = (s1 + raw[i]) % 65521; s2 = (s2 + s1) % 65521; }
  const ad = ((s2 << 16) | s1) >>> 0;
  z[p++] = ad >>> 24; z[p++] = (ad >>> 16) & 0xff; z[p++] = (ad >>> 8) & 0xff; z[p++] = ad & 0xff;
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const hv = new DataView(ihdr.buffer);
  hv.setUint32(0, r.width); hv.setUint32(4, r.height); ihdr[8] = 8; ihdr[9] = 6;
  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", z), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((a, b) => a + b.length, 0);
  const png = new Uint8Array(total);
  let o = 0; for (const part of parts) { png.set(part, o); o += part.length; }
  return png;
}

type Input = Uint8Array | { create: { width: number; height: number; channels: number; background: Color } }
  | { text: { text: string; fontfile: string; font: string; rgba?: boolean; dpi?: number } };
interface CompositeLayer { input: Uint8Array; left?: number; top?: number; gravity?: string }
type Op =
  | { k: "rotate" } | { k: "resize"; o: ResizeOpts } | { k: "flatten"; bg: Color }
  | { k: "blur"; s: number } | { k: "linear"; a: number; b: number };

class Pipeline {
  private ops: Op[] = [];
  private layers: CompositeLayer[] = [];
  private out: { f: "png" } | { f: "jpeg"; q: number } = { f: "png" };
  constructor(private input: Input, private limit = MAX_PIXELS) {}

  rotate() { this.ops.push({ k: "rotate" }); return this; }
  resize(a: number | ResizeOpts, b?: number, c?: ResizeOpts) {
    const o = typeof a === "number" ? { ...c, width: a, height: b } : a;
    this.ops.push({ k: "resize", o }); return this;
  }
  flatten(o?: { background?: Color }) { this.ops.push({ k: "flatten", bg: o?.background ?? { r: 0, g: 0, b: 0 } }); return this; }
  blur(s: number) { this.ops.push({ k: "blur", s }); return this; }
  linear(a: number, b: number) { this.ops.push({ k: "linear", a, b }); return this; }
  composite(layers: CompositeLayer[]) { this.layers = layers; return this; }
  png() { this.out = { f: "png" }; return this; }
  jpeg(o?: { quality?: number }) { this.out = { f: "jpeg", q: o?.quality ?? 80 }; return this; }

  private async source(): Promise<Raw> {
    const i = this.input;
    if (i instanceof Uint8Array) return decode(i, this.limit);
    await init();
    if ("create" in i) return fill(i.create.width, i.create.height, i.create.background);
    return renderText(i.text);
  }

  async metadata(): Promise<{ width: number; height: number; orientation?: number; pageHeight?: number; format?: string }> {
    const fmt = this.input instanceof Uint8Array ? sniff(this.input) ?? undefined : undefined;
    // A raster file is sized from its header; nothing is decoded for that.
    if (this.input instanceof Uint8Array && fmt && fmt !== "svg") {
      const size = headerSize(this.input, fmt);
      if (size) {
        checkPixels(size.width, size.height, this.limit);
        const o = fmt === "jpeg" ? jpegOrientation(this.input) : 1;
        return { ...size, format: fmt, ...(o > 1 ? { orientation: o } : {}) };
      }
    }
    const r = await this.source();
    return { width: r.width, height: r.height, format: fmt, ...(r.orientation && r.orientation > 1 ? { orientation: r.orientation } : {}) };
  }

  async toBuffer(): Promise<Buffer> {
    let r = await this.source();
    for (const op of this.ops) {
      if (op.k === "rotate") r = orient(r, r.orientation ?? 1);
      else if (op.k === "resize") r = await doResize(r, op.o);
      else if (op.k === "flatten") r = flatten(r, op.bg);
      else if (op.k === "blur") r = blur(r, op.s);
      else r = linear(r, op.a, op.b);
    }
    if (this.layers.length) {
      r = { ...r, data: new Uint8ClampedArray(r.data) }; // never paint into a cached raw
      for (const l of this.layers) {
        const lr = await decode(l.input);
        const left = l.gravity ? Math.round((r.width - lr.width) / 2) : (l.left ?? 0);
        const top = l.gravity ? Math.round((r.height - lr.height) / 2) : (l.top ?? 0);
        over(r, lr, left, top);
      }
    }
    if (this.out.f === "jpeg") {
      await init();
      const bytes = Buffer.from(await encodeJpeg(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, r.width, r.height), { quality: this.out.q }));
      return bytes;
    }
    const bytes = Buffer.from(encodePngStored(r));
    produced.set(bytes, { data: r.data, width: r.width, height: r.height });
    return bytes;
  }
}

export default function sharp(input: Input, options?: { limitInputPixels?: number }): Pipeline {
  return new Pipeline(input, options?.limitInputPixels);
}
