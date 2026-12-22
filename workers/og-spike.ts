// SPIKE claude/cf-spike-local (test 2): the two share cards redrawn without
// sharp. Layout is copied from app/lib/ogCardRender.ts (buildFallbackCard for
// the event card, buildImageCard for the dancer/photo card) as one SVG, then
// rasterised by resvg compiled to WebAssembly, which runs in workerd.
import { initWasm, Resvg } from "@resvg/resvg-wasm";
// @ts-expect-error wasm module import (Cloudflare Vite plugin)
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm?module";
// @ts-expect-error ?bytes import (vite.fileBytes.ts)
import interSemiB64 from "../app/lib/ogCardFonts/Inter-SemiBold.ttf?bytes";
// @ts-expect-error ?bytes import (vite.fileBytes.ts)
import interRegB64 from "../app/lib/ogCardFonts/Inter-Regular.ttf?bytes";

const CARD_W = 1200;
const CARD_H = 630;
const DARK = "rgb(20,21,25)";
const ORANGE = "rgb(249,115,22)";

let ready: Promise<void> | null = null;
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
let fonts: Uint8Array[] = [];
function init(): Promise<void> {
  if (!ready) {
    ready = initWasm(resvgWasm as WebAssembly.Module);
    fonts = [b64(interSemiB64 as string), b64(interRegB64 as string)];
  }
  return ready;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const c = cur ? `${cur} ${w}` : w;
    if (c.length > max && cur) { out.push(cur); cur = w; } else cur = c;
  }
  if (cur) out.push(cur);
  return out.slice(0, 3);
}

/** Same block layout as buildFallbackCard: label, orange divider, title lines, date, venue. */
export function eventCardSvg(title: string, dateLine: string | null, venueLine: string | null): string {
  const t = title.length > 64 ? title.slice(0, 63) + "\u2026" : title;
  const size = t.length > 30 ? 52 : 64;
  const lines = wrap(t, size >= 64 ? 15 : 19);
  const lh = (s: number) => Math.round(s * 1.21);
  const text = (s: string, fam: string, sz: number, fill: string, ls = 0) => ({
    h: lh(sz),
    svg: (y: number) => `<text x="${CARD_W / 2}" y="${y + Math.round(sz * 0.97)}" text-anchor="middle" font-family="${fam}" font-size="${sz}" fill="${fill}"${ls ? ` letter-spacing="${ls}"` : ""}>${esc(s)}</text>`,
  });
  const label = text("BACHATA CALENDAR", "Inter SemiBold", 24, "#e7e3da", 3);
  const titleParts = lines.map((l) => text(l, "Inter SemiBold", size, "#ffffff"));
  const date = dateLine ? text(dateLine, "Inter", 28, "#c9cbd1") : null;
  const venue = venueLine ? text(venueLine, "Inter", 22, "#9398a3") : null;
  const titleH = titleParts.reduce((a, p) => a + p.h, 0) + Math.max(0, titleParts.length - 1) * 6;
  const total = label.h + 22 + 6 + 26 + titleH + (date ? 24 + date.h : 0) + (venue ? 14 + venue.h : 0);
  let y = Math.max(48, Math.round((CARD_H - total) / 2));
  let body = label.svg(y); y += label.h + 22;
  body += `<rect x="${CARD_W / 2 - 40}" y="${y}" width="80" height="6" fill="${ORANGE}"/>`; y += 6 + 26;
  titleParts.forEach((p, i) => { body += p.svg(y); y += p.h + (i < titleParts.length - 1 ? 6 : 0); });
  if (date) { y += 24; body += date.svg(y); y += date.h; }
  if (venue) { y += 14; body += venue.svg(y); }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}"><rect width="100%" height="100%" fill="${DARK}"/>${body}</svg>`;
}

/** Same as buildImageCard: photo scaled to fit inside 1200x630, centred on the dark plate. */
export function imageCardSvg(photo: Uint8Array, mime: string): string {
  let bin = "";
  for (let i = 0; i < photo.length; i += 0x8000) bin += String.fromCharCode(...photo.subarray(i, i + 0x8000));
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${CARD_W}" height="${CARD_H}"><rect width="100%" height="100%" fill="${DARK}"/><image width="${CARD_W}" height="${CARD_H}" preserveAspectRatio="xMidYMid meet" href="data:${mime};base64,${btoa(bin)}"/></svg>`;
}

export async function renderPng(svg: string): Promise<Uint8Array> {
  await init();
  const r = new Resvg(svg, { font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: "Inter" } });
  return r.render().asPng();
}
