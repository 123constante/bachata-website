// Shared OG-card image renderer for /api/og/card and /api/og/bake (see the two
// resource routes at app/routes/api.og.card.tsx and api.og.bake.tsx).
//
// Was previously duplicated between api/og/card.ts and api/og/bake.ts with a
// "keep in sync" comment, because Vercel's old per-function file tracing for
// /api/*.ts didn't reliably resolve sibling imports. That constraint doesn't
// apply to RR7 resource routes (everything bundles into one server build), so
// this is now a single shared module.
//
// Font loading: sharp's Pango text renderer needs a real FILESYSTEM path
// (`fontfile`), not bytes. RR7's server build bundles into one JS file with no
// guaranteed sibling-file layout at runtime, so the two Inter .ttf files are
// imported with the `?bytes` suffix (vite.fileBytes.ts, registered in both
// vite.config.ts and vitest.config.ts): the BYTES ride inside the server
// bundle as a base64 string, and at first use they are decoded and written
// to /tmp once (Vercel Node functions always have a writable /tmp). No network.
//
// Until 2026-11-04 this fetched the hashed /assets/*.ttf from the site's own
// public origin on every cold start. When the function -> Cloudflare connect
// stalled (ConnectTimeoutError, 10s), every card threw and every share fell
// back to the generic /og-image.jpg. tests/ogFontOffline.test.ts renders both
// cards with global fetch always failing; keep it green.
//
// The memoized promise means concurrent cold-start requests share one write
// instead of racing; a failed write is evicted so the next request retries.
import { hasNoComingDate } from "@/modules/event-page/noComingDate";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { supabase } from "@/integrations/supabase/client";
import { resolvePublicEventRef } from "@/lib/seo/resolvePublicEventRef";
import { pickEventCoverSource } from "@/lib/eventCoverImage";
import { wordForStored, type CategoryWord } from "@/lib/eventCategory";
import { isAllowedOgImageSource } from "./ogImageSourceAllowlist";
import { asWallClock, formatWallClockLocalIntl, wallClockDateKey, type WallClock } from "@/lib/time/wallClock";
import { fetchFestivalDetail } from "@/modules/event-page/useFestivalDetailQuery";
import interSemiBoldB64 from "./ogCardFonts/Inter-SemiBold.ttf?bytes";
import interRegularB64 from "./ogCardFonts/Inter-Regular.ttf?bytes";
import { truncate } from "../truncate";
import { cardText } from "./ogCardText";
import { ogCardDateLine } from "./ogCardDate";
import { courseRowLabel } from "@/lib/courseRowLabel";
import { londonTodayKey } from "@/lib/londonDate";
import { flags } from "@/lib/featureFlags";
import { wholeFlyerCanvas, type CanvasSize } from "./ogLayout";

const CARD_W = 1200;
const CARD_H = 630;
const BRAND_DARK = { r: 20, g: 21, b: 25, alpha: 1 } as const;
const ORANGE = { r: 249, g: 115, b: 22, alpha: 1 } as const;

const fontPathCache = new Map<string, Promise<string>>();

// A TrueType file starts with the sfnt version 0x00010000. Checked so a loader
// regression (a path or URL string where bytes were expected) fails loudly
// here rather than as an opaque Pango error on a garbage font file.
const TTF_MAGIC = Buffer.from([0x00, 0x01, 0x00, 0x00]);

/** Decode the base64 a `?bytes` import yields into the .ttf bytes. */
export function fontBytesFromBase64(b64: string): Buffer {
  const bytes = Buffer.from(b64, "base64");
  if (bytes.length < 1024 || !bytes.subarray(0, 4).equals(TTF_MAGIC)) {
    throw new Error("og font: ?bytes import did not yield a TrueType file");
  }
  return bytes;
}

async function materializeFont(name: string, b64: string): Promise<string> {
  const cached = fontPathCache.get(name);
  if (cached) return cached;

  const promise = (async () => {
    const bytes = fontBytesFromBase64(b64);
    // Content hash in the name: a font change on a warm /tmp never reuses
    // the old file, and two deployments sharing a /tmp cannot collide.
    const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
    const dest = join(tmpdir(), `og-font-${name}-${digest}.ttf`);
    // Temp name + rename: Pango can never be handed a half-written file, even
    // if a write dies part-way and a later request retries the same path.
    const tmp = `${dest}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
    await writeFile(tmp, bytes);
    await rename(tmp, dest);
    return dest;
  })();

  fontPathCache.set(name, promise);
  promise.catch(() => fontPathCache.delete(name));
  return promise;
}

async function fontSemiPath(): Promise<string> {
  return materializeFont("Inter-SemiBold", interSemiBoldB64);
}
async function fontRegPath(): Promise<string> {
  return materializeFont("Inter-Regular", interRegularB64);
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
/** Greedy word wrap by CHARACTER COUNT, all lines; the line cap belongs to the
 *  caller, so a wrapper that silently drops the overflow cannot hide it.
 *  buildFallbackCard's wrapTitle is the only caller -- that card has no photo
 *  under it and a fixed 64-char clip, so an estimate is good enough. The
 *  branded card wraps by MEASURED pixel width instead (wrapMeasured): the same
 *  estimate there could not be made to converge. */
function wrapAll(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = w;
    } else current = candidate;
  }
  if (current) lines.push(current);
  return lines;
}

function wrapTitle(title: string, maxChars: number): string[] {
  return wrapAll(title, maxChars).slice(0, 3);
}

async function renderText(
  text: string, fontfile: string, family: string, size: number, color: string, letterSpacing = 0,
): Promise<{ buf: Buffer; w: number; h: number }> {
  const ls = letterSpacing ? ` letter_spacing="${letterSpacing}"` : "";
  const markup = `<span foreground="${color}"${ls}>${esc(cardText(text))}</span>`;
  const buf = await sharp({ text: { text: markup, fontfile, font: `${family} ${size}`, rgba: true, dpi: 72 } }).png().toBuffer();
  const meta = await sharp(buf).metadata();
  return { buf, w: meta.width ?? 0, h: meta.height ?? 0 };
}

export async function buildFallbackCard(
  title: string | null, dateLine: string | null, venueLine: string | null,
): Promise<Buffer> {
  const [fontSemi, fontReg] = await Promise.all([fontSemiPath(), fontRegPath()]);
  const titleText = truncate(cardText(title ?? "") || "Bachata Calendar", 64);
  const titleSize = titleText.length > 30 ? 52 : 64;
  const titleLines = wrapTitle(titleText, titleSize >= 64 ? 15 : 19);
  const label = await renderText("BACHATA CALENDAR", fontSemi, "Inter SemiBold", 24, "#e7e3da", 3072);
  const lines: { buf: Buffer; w: number; h: number }[] = [];
  for (const l of titleLines) lines.push(await renderText(l, fontSemi, "Inter SemiBold", titleSize, "#ffffff"));
  // Cleaned before the empty check: sharp throws on empty text.
  const dateText = cardText(dateLine ?? ""), venueText = cardText(venueLine ?? "");
  const date = dateText ? await renderText(dateText, fontReg, "Inter Regular", 28, "#c9cbd1") : null;
  const venue = venueText ? await renderText(venueText, fontReg, "Inter Regular", 22, "#9398a3") : null;
  const DIV_W = 80, DIV_H = 6, GAP_LABEL = 22, GAP_DIV = 26, GAP_LINE = 6, GAP_DATE = 24, GAP_VENUE = 14;
  const titleBlockH = lines.reduce((a, l) => a + l.h, 0) + Math.max(0, lines.length - 1) * GAP_LINE;
  const totalH = label.h + GAP_LABEL + DIV_H + GAP_DIV + titleBlockH + (date ? GAP_DATE + date.h : 0) + (venue ? GAP_VENUE + venue.h : 0);
  const cx = CARD_W / 2;
  let y = Math.max(48, Math.round((CARD_H - totalH) / 2));
  const layers: { input: Buffer; left: number; top: number }[] = [];
  const place = (l: { buf: Buffer; w: number; h: number }) => { layers.push({ input: l.buf, left: Math.round(cx - l.w / 2), top: y }); y += l.h; };
  place(label); y += GAP_LABEL;
  const divider = await sharp({ create: { width: DIV_W, height: DIV_H, channels: 4, background: ORANGE } }).png().toBuffer();
  layers.push({ input: divider, left: Math.round(cx - DIV_W / 2), top: y }); y += DIV_H + GAP_DIV;
  for (let i = 0; i < lines.length; i++) { place(lines[i]); if (i < lines.length - 1) y += GAP_LINE; }
  if (date) { y += GAP_DATE; place(date); }
  if (venue) { y += GAP_VENUE; place(venue); }
  return sharp({ create: { width: CARD_W, height: CARD_H, channels: 4, background: BRAND_DARK } })
    .composite(layers).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

export async function buildImageCard(coverBuf: Buffer): Promise<Buffer> {
  const resized = await sharp(coverBuf).resize(CARD_W, CARD_H, { fit: "inside", withoutEnlargement: false }).png().toBuffer();
  return sharp({ create: { width: CARD_W, height: CARD_H, channels: 4, background: BRAND_DARK } })
    .composite([{ input: resized, gravity: "centre" }])
    .jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

// ---------------------------------------------------------------------------
// Branded image card ("Option C") -- the card a share of an event WITH a cover
// photo gets once OG_BRANDED_CARD_ENABLED is on.
//
// Shape: the organiser's own photo, centre-cropped to a 1:1 square on the brand
// canvas, a gradient scrim over its lower portion, and the event's own facts
// drawn on top -- category pill, title, then "<date> - <venue>" in the accent.
//
// Why the outer canvas STAYS 1200x630 while the photo becomes a square. Three
// places hardcode 1200x630 as og:image:width/height independently of the bytes
// (app/seoMeta.ts -- which is what /festival emits -- app/routes/event.tsx, and
// src/lib/seo/useSeo.ts for the default card), and none of them can see the
// actual image. Changing the frame means changing all three and re-checking
// every crawler's layout; changing what sits INSIDE the frame costs nothing.
// A 630x630 square is the largest the frame holds, and it keeps a portrait
// flyer's subject instead of pillarboxing it, which is what buildImageCard does.
//
// The square is full-bleed vertically (SQUARE === CARD_H), so a y coordinate
// inside the square is the same number on the canvas. Several offsets below
// rely on that; the constant states it rather than leaving it to arithmetic.
// ---------------------------------------------------------------------------

/** Ship dark. Both call sites select through buildCoverCard, so flipping this
 *  per environment (preview first) is the rollback -- not a revert. Read once
 *  at module load: Vercel needs a redeploy to change an env var anyway. */
export const OG_BRANDED_CARD_ENABLED = process.env.OG_BRANDED_CARD_ENABLED === "true";

const SQUARE = CARD_H;
const SQUARE_X = Math.round((CARD_W - SQUARE) / 2);
const PAD_X = 34;
const PAD_BOTTOM = 30;
const TEXT_MAX_W = SQUARE - PAD_X * 2;
const SCRIM_MIN_H = Math.round(SQUARE * 0.4);
/** Tried in order; the first whose MEASURED lines fit wins. The last is used
 *  whether it fits or not, so the layout always terminates. */
const TITLE_SIZES = [46, 40, 34];
const META_SIZES = [23, 20];
const TITLE_MAX_LINES = 2;

/** U+00B7, spelled by code point -- see app/truncate.ts on why this repo never
 *  pastes the character itself. */
const MIDDOT = String.fromCharCode(183);

function rgbHex(c: { r: number; g: number; b: number }): string {
  return `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Pill copy, keyed on the snapshot's `event.type`. That field is built by
 *  _event_view_snapshot_compat_v1 as: format 'festival'/'course' pass through,
 *  otherwise the discovery category when it is party|class|workshop, else
 *  'standard'. Live on 2026-09-15: party 50, course 12, class 7, festival 6.
 *
 *  'party' reads PARTY, and that is a RULE, not a preference:
 *  scripts/check-no-social-word.mjs -- "new dancers don't know what a 'social'
 *  is, but everyone understands 'party'", so the word must never be shown to a
 *  human for an event. A first draft of this map said SOCIAL and the lint chain
 *  went green on it, because that guard scans src/ only and matches title-case
 *  'Social' as a code value -- it is blind to app/ and to "SOCIAL" on both
 *  axes. The green was the guard's reach, not permission. (runNoun's "night" is
 *  a different register again: it writes a sentence about a finished run.)
 *
 *  'standard' is deliberately absent, as is every unknown value: no pill at
 *  all, rather than a raw DB token shouted at a reader.
 *
 *  Keyed on the ONE word (src/lib/eventCategory.ts wordForStored, the mapping
 *  the event page's runNoun reads), never on the raw value (FIX-6 F-d): a
 *  stored workshop reads CLASS here as it reads "class" on the page. The type
 *  is either a format or a category, so it is passed as both. */
const PILL_LABELS: Record<CategoryWord, string> = {
  night: "PARTY",
  class: "CLASS",
  masterclass: "MASTERCLASS",
  course: "COURSE",
  festival: "FESTIVAL",
};

export function ogPillLabel(eventType: string | null): string | null {
  if (!eventType) return null;
  const type = eventType.trim().toLowerCase();
  const word = wordForStored(type, type);
  return word ? PILL_LABELS[word] : null;
}

/** "<date> - <venue>", with the venue's "at " prefix stripped. venueLine is
 *  shared with buildFallbackCard, where it reads as a sentence fragment; after
 *  a middot the "at" is just noise. Either half may be missing. */
function joinMeta(dateLine: string | null, venueLine: string | null): string | null {
  const venue = venueLine ? venueLine.replace(/^at\s+/i, "").trim() : "";
  const parts = [dateLine?.trim() ?? "", venue].filter(Boolean);
  return parts.length ? parts.join(` ${MIDDOT} `) : null;
}

/** A rendered run of text that still knows what it says. The text is carried
 *  because the wrap below re-flows lines it has already drawn, and recovering
 *  the string from the pixels is not a thing. */
type Drawn = { buf: Buffer; w: number; h: number; text: string };

async function draw(
  text: string, fontfile: string, family: string, size: number, color: string,
): Promise<Drawn> {
  return { ...(await renderText(text, fontfile, family, size, color)), text };
}

/** Greedy wrap by MEASURED width, one render per candidate line.
 *
 *  What this replaces, and why nothing cheaper will do: the first cut wrapped
 *  by a character estimate (`maxW / (size * 0.52)`) and then stepped the point
 *  size down when the result measured too wide. That ladder could not
 *  converge, because `perLine` rescaled with the size -- every rung asked the
 *  same wrong ratio the same question. Review measured a real title against
 *  the repo's own Inter: 659 / 574 / 686px into a 562px box. The LAST rung was
 *  wider than the middle one and was accepted unconditionally, so the overflow
 *  reached sharp.
 *
 *  Measuring removes the failure mode rather than the two instances of it:
 *  every line this returns is known to fit, at every size, by construction. */
async function wrapMeasured(
  text: string, fontfile: string, family: string, size: number, color: string, maxW: number,
): Promise<Drawn[]> {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: Drawn[] = [];
  let current: Drawn | null = null;
  for (const word of words) {
    const candidate = current ? `${current.text} ${word}` : word;
    const merged = await draw(candidate, fontfile, family, size, color);
    if (merged.w <= maxW) { current = merged; continue; }
    if (current) { lines.push(current); current = null; }
    const alone = await draw(word, fontfile, family, size, color);
    if (alone.w <= maxW) { current = alone; continue; }
    // No amount of wrapping narrows a single unbroken token, and sharp's
    // composite THROWS on a layer wider than the canvas rather than clipping
    // it. Break it.
    const pieces = await breakToken(word, fontfile, family, size, color, maxW);
    lines.push(...pieces.slice(0, -1));
    current = pieces[pieces.length - 1] ?? null;
  }
  if (current) lines.push(current);
  return lines;
}

/** Split ONE token too wide to fit into pieces that each measure within maxW.
 *  Binary search per piece (~7 renders for a 90-char token, against ~90 for a
 *  character walk). Always advances: the search floor is one character, so
 *  this terminates even if a single glyph is wider than the box. */
async function breakToken(
  token: string, fontfile: string, family: string, size: number, color: string, maxW: number,
): Promise<Drawn[]> {
  const out: Drawn[] = [];
  let rest = token;
  while (rest) {
    const whole = await draw(rest, fontfile, family, size, color);
    if (whole.w <= maxW) { out.push(whole); break; }
    let lo = 1, hi = rest.length - 1, bestN = 1;
    let best = await draw(rest.slice(0, 1), fontfile, family, size, color);
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const piece = await draw(rest.slice(0, mid), fontfile, family, size, color);
      if (piece.w <= maxW) { best = piece; bestN = mid; lo = mid + 1; } else hi = mid - 1;
    }
    out.push(best);
    rest = rest.slice(bestN);
  }
  return out;
}

/** The longest ellipsised prefix of `text` that MEASURES within maxW, found by
 *  binary search. The old proportional guess (`length * (maxW / w)`) could
 *  still land over the box, which is the same composite throw by another
 *  route. Falls back to the one-character clip, never to the unclipped text. */
async function ellipsiseToWidth(
  text: string, fontfile: string, family: string, size: number, color: string, maxW: number,
): Promise<Drawn> {
  const full = await draw(text, fontfile, family, size, color);
  if (full.w <= maxW) return full;
  let lo = 1, hi = text.length;
  let best = await draw(truncate(text, 1), fontfile, family, size, color);
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const clipped = await draw(truncate(text, mid), fontfile, family, size, color);
    if (clipped.w <= maxW) { best = clipped; lo = mid + 1; } else hi = mid - 1;
  }
  return best;
}

/** Title block: at most TITLE_MAX_LINES lines, every one MEASURED within maxW.
 *  The size ladder now only ever buys back a LINE -- width is guaranteed at
 *  every rung by wrapMeasured -- so it cannot end wider than it started.
 *  Overflow past the line cap is ellipsised, never dropped: a share card that
 *  silently renames an event is worse than one that visibly runs out of room. */
async function layOutTitle(
  title: string, fontfile: string, maxW: number,
): Promise<Drawn[]> {
  const clipped = truncate(cardText(title), 90) || "Bachata Event";
  let lines: Drawn[] = [];
  for (let i = 0; i < TITLE_SIZES.length; i++) {
    const size = TITLE_SIZES[i];
    lines = await wrapMeasured(clipped, fontfile, "Inter SemiBold", size, "#ffffff", maxW);
    if (lines.length <= TITLE_MAX_LINES) return lines;
    if (i < TITLE_SIZES.length - 1) continue;
    // Smallest rung and STILL over the line cap. Keep the leading lines and
    // fold everything from the cap onwards into one, ellipsised by
    // measurement -- the width of every line is already guaranteed, so this
    // only ever has to win back height.
    const kept = lines.slice(0, TITLE_MAX_LINES);
    const tail = lines.slice(TITLE_MAX_LINES - 1).map((l) => l.text).join(" ");
    kept[TITLE_MAX_LINES - 1] = await ellipsiseToWidth(tail, fontfile, "Inter SemiBold", size, "#ffffff", maxW);
    return kept;
  }
  return lines;
}

/** One meta line: the largest META_SIZES rung that MEASURES within maxW, else
 *  the smallest rung ellipsised to fit by measurement. The proportional clip
 *  this replaces (`length * (maxW / w)`, floored at 12 characters) could still
 *  return a line over the box, and an overflowing meta line is the same
 *  composite throw an overflowing title is -- just less obvious. */
async function layOutMeta(
  text: string, fontfile: string, maxW: number, color: string,
): Promise<Drawn> {
  let out = await draw(text, fontfile, "Inter Regular", META_SIZES[0], color);
  for (let i = 1; i < META_SIZES.length && out.w > maxW; i++) {
    out = await draw(text, fontfile, "Inter Regular", META_SIZES[i], color);
  }
  if (out.w <= maxW) return out;
  return ellipsiseToWidth(text, fontfile, "Inter Regular", META_SIZES[META_SIZES.length - 1], color, maxW);
}

/** Filled rounded pill, label centred. Rasterised to PNG first rather than
 *  handed to composite as SVG bytes, so the geometry cannot move with
 *  librsvg's default density. */
async function buildPill(
  label: string, fontfile: string, bg: string, fg: string,
): Promise<{ buf: Buffer; w: number; h: number }> {
  const text = await renderText(label, fontfile, "Inter SemiBold", 19, fg, 2048);
  const padX = 15, padY = 8;
  const w = text.w + padX * 2, h = text.h + padY * 2, r = Math.round(h / 2);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
    `<rect x="0" y="0" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="${bg}"/></svg>`;
  const plate = await sharp(Buffer.from(svg)).png().toBuffer();
  const buf = await sharp(plate)
    .composite([{ input: text.buf, left: Math.round((w - text.w) / 2), top: padY }])
    .png().toBuffer();
  return { buf, w, h };
}

/** Bottom-up scrim in BRAND_DARK, sized to the SQUARE's footprint only. Full
 *  canvas width would double-darken the two brand-dark pillars either side. */
async function buildScrim(w: number, h: number, hex: string): Promise<Buffer> {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
    `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${hex}" stop-opacity="0"/>` +
    `<stop offset="0.38" stop-color="${hex}" stop-opacity="0.55"/>` +
    `<stop offset="1" stop-color="${hex}" stop-opacity="0.94"/>` +
    `</linearGradient></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#s)"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** Last line of defence before composite, and the reason it exists rather than
 *  the arithmetic above being trusted: sharp THROWS on a layer that extends
 *  past the canvas instead of clipping it. On /api/og/card that throw is a
 *  render-error redirect; on /api/og/bake it is a 500 that increments
 *  `attempts`, and _og_sweep selects `attempts < 5` while _og_enqueue resets
 *  it only on a cover-hash change -- so five throws retire that entity from
 *  the bake pipeline until someone re-uploads its cover. A layout bug must not
 *  be able to cost that.
 *
 *  It reads each buffer's REAL dimensions rather than the numbers the layout
 *  computed. A check that asks the layout whether the layout was right cannot
 *  catch a wrong layout -- that is the whole defect this is here for. An
 *  overhanging layer is scaled down to fit; one whose origin is already off
 *  the canvas is dropped, because there is no size at which it would show. */
/** Exported for its own test, and that is not incidental. Mutation-tested
 *  2026-09-15: with wrapMeasured intact, deleting this call left the layout
 *  suite 9/9 GREEN -- the clamp never fires on conforming input, because the
 *  layer it exists to catch can no longer be built. A second layer nothing can
 *  exercise is indistinguishable from a second layer that does not work, so it
 *  is driven directly with an oversized layer instead of being taken on
 *  trust. */
export async function clampToCanvas(
  layers: { input: Buffer; left: number; top: number }[],
): Promise<{ input: Buffer; left: number; top: number }[]> {
  const out: { input: Buffer; left: number; top: number }[] = [];
  for (const layer of layers) {
    const left = Math.max(0, Math.round(layer.left));
    const top = Math.max(0, Math.round(layer.top));
    if (left >= CARD_W || top >= CARD_H) continue;
    const meta = await sharp(layer.input).metadata();
    const w = meta.width ?? 0;
    const h = meta.height ?? 0;
    if (w <= 0 || h <= 0) continue;
    const roomW = CARD_W - left;
    const roomH = CARD_H - top;
    if (w <= roomW && h <= roomH) {
      out.push({ input: layer.input, left, top });
      continue;
    }
    const shrunk = await sharp(layer.input)
      .resize({ width: Math.min(w, roomW), height: Math.min(h, roomH), fit: "inside", withoutEnlargement: true })
      .png().toBuffer();
    out.push({ input: shrunk, left, top });
  }
  return out;
}

export async function buildBrandedImageCard(
  coverBuf: Buffer,
  title: string,
  dateLine: string | null,
  venueLine: string | null,
  eventType: string | null,
  courseLine?: string | null,
): Promise<Buffer> {
  const [fontSemi, fontReg] = await Promise.all([fontSemiPath(), fontRegPath()]);
  const accent = rgbHex(ORANGE);
  const dark = rgbHex(BRAND_DARK);

  const square = await sharp(coverBuf)
    .resize(SQUARE, SQUARE, { fit: "cover", position: "centre" })
    .png().toBuffer();

  const titleLines = await layOutTitle(title, fontSemi, TEXT_MAX_W);
  const metaText = joinMeta(cardText(dateLine ?? ""), cardText(venueLine ?? ""));
  const meta = metaText ? await layOutMeta(metaText, fontReg, TEXT_MAX_W, accent) : null;
  const course = courseLine ? await ellipsiseToWidth(courseLine, fontSemi, "Inter SemiBold", META_SIZES[0], accent, TEXT_MAX_W) : null;
  const pillLabel = ogPillLabel(eventType);
  const pill = pillLabel ? await buildPill(pillLabel, fontSemi, accent, dark) : null;

  const GAP_LINE = 4, GAP_PILL_TITLE = 14, GAP_TITLE_META = 12;
  const titleH =
    titleLines.reduce((a, l) => a + l.h, 0) + Math.max(0, titleLines.length - 1) * GAP_LINE;
  const contentH =
    (pill ? pill.h + GAP_PILL_TITLE : 0) + titleH + (course ? GAP_TITLE_META + course.h : 0) + (meta ? GAP_TITLE_META + meta.h : 0);

  // Scrim sized to the CONTENT, floored at 40% of the square so the card reads
  // the same whether the title ran to one line or two, and clamped to the
  // square so no arithmetic here can composite outside the photo.
  const scrimH = Math.min(SQUARE, Math.max(SCRIM_MIN_H, contentH + PAD_BOTTOM + 46));
  const scrim = await buildScrim(SQUARE, scrimH, dark);

  const left = SQUARE_X + PAD_X;
  let y = Math.max(0, SQUARE - PAD_BOTTOM - contentH);
  const layers: { input: Buffer; left: number; top: number }[] = [
    { input: square, left: SQUARE_X, top: 0 },
    { input: scrim, left: SQUARE_X, top: SQUARE - scrimH },
  ];
  if (pill) {
    layers.push({ input: pill.buf, left, top: y });
    y += pill.h + GAP_PILL_TITLE;
  }
  for (let i = 0; i < titleLines.length; i++) {
    layers.push({ input: titleLines[i].buf, left, top: y });
    y += titleLines[i].h + (i < titleLines.length - 1 ? GAP_LINE : 0);
  }
  if (course) {
    y += GAP_TITLE_META;
    layers.push({ input: course.buf, left, top: y });
    y += course.h;
  }
  if (meta) {
    y += GAP_TITLE_META;
    layers.push({ input: meta.buf, left, top: y });
  }

  return sharp({ create: { width: CARD_W, height: CARD_H, channels: 4, background: BRAND_DARK } })
    .composite(await clampToCanvas(layers))
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}

export interface OgCardData {
  title: string;
  dateLine: string | null;
  venueLine: string | null;
  coverUrl: string | null;
  /** Snapshot `event.type` -- party|class|workshop|course|festival|standard, or
   *  null. Drives the branded card's pill only; see ogPillLabel. */
  eventType: string | null;
  /** A course's one line ("Course · class 3 of 6"); absent on everything else. */
  courseLine?: string | null;
}

/** The ONE place the branded/raw choice is made, for the one case where both
 *  are possible: an entity that has card data AND a fetched cover. Both call
 *  sites (api.og.card's live render, api.og.bake's persist) go through it, so
 *  they cannot drift -- the same reason the fetchers below live here rather
 *  than inlined per route. kind=image has no card data and stays on
 *  buildImageCard; a missing cover stays on buildFallbackCard. */
export function buildCoverCard(coverBuf: Buffer, data: OgCardData): Promise<Buffer> {
  return OG_BRANDED_CARD_ENABLED
    ? buildBrandedImageCard(coverBuf, data.title, data.dateLine, data.venueLine, data.eventType, data.courseLine)
    : buildImageCard(coverBuf);
}

// ---------------------------------------------------------------------------
// "Tall" layout -- TEST-ONLY (docs/briefs/og-tall-card-test.md). Reached only
// through /api/og/card?...&layout=tall, which only /event/<id>?ogtest=tall
// emits as og:image. It exists to find out whether WhatsApp draws a taller
// link card when og:image is not 1200x630. Nothing else calls it, it is never
// baked, and the default card above is untouched.
//
// Shape from the flyer's ratio r = width / height:
//   r >= 1.3   -> the normal 1200x630 card (buildCoverCard, flag and all)
//   otherwise  -> a 960-wide canvas at ratio max(r, 0.8): 4:5 at the tallest,
//                 a square flyer gives 1:1, anything between follows the flyer.
// The WHOLE flyer is drawn fit:inside and centred -- never cropped, no text, no
// logo -- on a backdrop of the same flyer scaled to cover, blurred, darkened.
// ---------------------------------------------------------------------------
export const TALL_CARD_W = 960;
/** WhatsApp silently drops large preview images; 300 KB is the ceiling. */
export const TALL_CARD_MAX_BYTES = 300 * 1024;
const TALL_WIDE_RATIO = 1.3;
const TALL_MIN_RATIO = 0.8;
const TALL_QUALITIES = [82, 74, 66] as const;
const TALL_BLUR_SIGMA = 22;
const TALL_DARKEN = 0.6;

/** Card size for a flyer of the given (display-oriented) size, or null when the
 *  flyer is wide enough (or unreadable) that the normal 1200x630 card applies. */
export function tallCardSize(flyerW: number, flyerH: number): { width: number; height: number } | null {
  if (!(flyerW > 0) || !(flyerH > 0)) return null;
  const r = flyerW / flyerH;
  if (r >= TALL_WIDE_RATIO) return null;
  const cardRatio = Math.max(r, TALL_MIN_RATIO);
  return { width: TALL_CARD_W, height: Math.round(TALL_CARD_W / cardRatio) };
}

/** The flyer's size as it DISPLAYS: EXIF orientations 5-8 swap the axes, and
 *  the render below applies .rotate(), so the two must agree. */
export async function flyerDisplaySize(buf: Buffer): Promise<{ width: number; height: number } | null> {
  const m = await sharp(buf).metadata();
  // An animated flyer: the render reads only page 1, so size page 1.
  const h = m.pageHeight ?? m.height;
  if (!m.width || !h) return null;
  return (m.orientation ?? 1) >= 5 ? { width: h, height: m.width } : { width: m.width, height: h };
}

/** The og:image size the tall layout produces for these flyer bytes: the tall
 *  canvas, or 1200x630 when the flyer is wide. Shared with the /event meta so
 *  og:image:width/height can never disagree with the bytes. */
export async function tallCardSizeFor(buf: Buffer): Promise<{ width: number; height: number }> {
  const dims = await flyerDisplaySize(buf);
  return (dims && tallCardSize(dims.width, dims.height)) ?? { width: CARD_W, height: CARD_H };
}

export async function buildTallCard(coverBuf: Buffer, data: OgCardData): Promise<Buffer> {
  const dims = await flyerDisplaySize(coverBuf);
  const size = dims ? tallCardSize(dims.width, dims.height) : null;
  if (!size) return buildCoverCard(coverBuf, data);
  const composed = await composeWholeFlyer(coverBuf, size.width, size.height);

  // Step quality down until the JPEG fits; never WebP (WhatsApp refuses it).
  // Worst case measured: a pure-noise 4:5 flyer (it fills the whole 960x1200
  // card) is ~374 KB at q82 and ~287 KB at q74, so the step-down is needed and
  // pinned by tests/ogTallCard.test.ts. layout=tall keeps its own three-rung
  // ladder unchanged (it is removed in a later named slice); the whole-flyer
  // card below adds the q58 rung and REPORTS an over-budget result instead.
  return (await encodeJpegLadder(composed, TALL_QUALITIES)).buf;
}

// ---------------------------------------------------------------------------
// WHOLE-FLYER card (docs/design/whatsapp-whole-flyer.CONTRACT.md, slice B1).
// The #1517 tall builder above EXTENDED to every ratio, wide included: the
// same composeWholeFlyer treatment, but the canvas is chosen by the pure D1
// rule in ./ogLayout (960 wide, ratio clamped to [0.8, 1.91]) and is passed IN
// -- the card route renders exactly the s= canvas its URL names, the bake
// route the canvas it will write into the R2 key, so pixels equal the declared
// size by construction (D4 b2). No 1200x630 branch: a wide flyer gets a wide
// whole-flyer card, an ultra-wide one blurred bars above and below.
//
// Size ceiling (D6): q82, q74, q66, q58, JPEG only. If even q58 is over 300 KB
// the SAME-SIZE card comes back with overBudget=true -- the card route marks it
// X-OG-Fallback: over-budget and the bake route refuses it. Never a silent
// over-budget return, never a 1200x630 swap under a whole-flyer size.
// ---------------------------------------------------------------------------
export const WF_QUALITIES = [82, 74, 66, 58] as const;

export interface WholeFlyerCard {
  buf: Buffer;
  width: number;
  height: number;
  /** True when even the last rung is over TALL_CARD_MAX_BYTES (300 KB). */
  overBudget: boolean;
}

/** The D1 canvas for these flyer bytes as they DISPLAY (EXIF rotation and the
 *  first frame of an animation, same reading as the render), or null when the
 *  bytes cannot be sized. Shared by the page measure and the bake. */
export async function wholeFlyerCanvasFor(buf: Buffer): Promise<CanvasSize | null> {
  const dims = await flyerDisplaySize(buf);
  return dims ? wholeFlyerCanvas(dims.width, dims.height) : null;
}

export async function buildWholeFlyerCard(coverBuf: Buffer, canvas: CanvasSize): Promise<WholeFlyerCard> {
  const composed = await composeWholeFlyer(coverBuf, canvas.width, canvas.height);
  const { buf, overBudget } = await encodeJpegLadder(composed, WF_QUALITIES);
  return { buf, width: canvas.width, height: canvas.height, overBudget };
}

/** Every degraded 200 under an l=wf1 URL is drawn at that URL's canvas (r3 R4):
 *  the text fallback card placed fit:inside on a brand-dark canvas of exactly
 *  the declared size. The caller keeps its X-OG-Fallback marker. */
export async function buildWholeFlyerFallbackCard(
  title: string | null, dateLine: string | null, venueLine: string | null, canvas: CanvasSize,
): Promise<WholeFlyerCard> {
  const text = await buildFallbackCard(title, dateLine, venueLine);
  const fitted = await sharp(text).resize(canvas.width, canvas.height, { fit: "inside" }).png().toBuffer();
  const composed = await sharp({ create: { width: canvas.width, height: canvas.height, channels: 4, background: BRAND_DARK } })
    .composite([{ input: fitted, gravity: "centre" }])
    .png().toBuffer();
  const { buf, overBudget } = await encodeJpegLadder(composed, WF_QUALITIES);
  return { buf, width: canvas.width, height: canvas.height, overBudget };
}

/** The #1517 treatment, shared by layout=tall and the whole-flyer card: the
 *  whole flyer fit:inside, centred, on a cover-scaled, blurred, darkened copy. */
async function composeWholeFlyer(coverBuf: Buffer, W: number, H: number): Promise<Buffer> {
  // Flattened BEFORE the darken so a transparent flyer's alpha is not scaled too.
  const backdrop = await sharp(coverBuf)
    .rotate()
    .resize(W, H, { fit: "cover", position: "centre" })
    .flatten({ background: BRAND_DARK })
    .blur(TALL_BLUR_SIGMA)
    .linear(TALL_DARKEN, 0)
    .png().toBuffer();
  const flyer = await sharp(coverBuf)
    .rotate()
    .resize(W, H, { fit: "inside", withoutEnlargement: false })
    .png().toBuffer();
  return sharp(backdrop)
    .composite([{ input: flyer, gravity: "centre" }])
    .png().toBuffer();
}

async function encodeJpegLadder(composed: Buffer, qualities: readonly number[]): Promise<{ buf: Buffer; overBudget: boolean }> {
  let out = Buffer.alloc(0);
  for (const quality of qualities) {
    out = await sharp(composed).flatten({ background: BRAND_DARK }).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (out.length <= TALL_CARD_MAX_BYTES) return { buf: out, overBudget: false };
  }
  return { buf: out, overBudget: true };
}

/** The one hash of the FACTS a branded card draws beyond its cover --
 *  title/date/venue/type. `/api/og/card`'s ETag and `/api/og/bake`'s R2 key
 *  both fold this in (see queued_og_branded_card_etag_cache_key_work.md):
 *  without it, a renamed or rescheduled event whose cover URL is unchanged
 *  revalidates 304 against a crawler holding the stale ETag, and re-bakes
 *  onto the SAME R2 key, serving the old title/date for up to a year.
 *
 *  Returns "" whenever OG_BRANDED_CARD_ENABLED is false or there is no card
 *  data -- a deliberate no-op so the flag stays a true dark-ship lever: with
 *  it off, every cache key this feeds is byte-identical to before this
 *  existed. Do not widen it to run unconditionally "for future-proofing";
 *  that would move the flag's dark half live without a review round.
 *
 *  The \u0000 join is collision-safe ONLY given an unstated precondition:
 *  none of these four fields can contain an embedded NUL byte -- true for
 *  every caller today, since both fetchers below read them straight out of
 *  Postgres text columns, which reject \0 at INSERT time. This function does
 *  not itself enforce that; a future caller assembling an OgCardData-shaped
 *  object from a source that CAN carry a NUL (a manual script, a scraped
 *  field) could produce a genuine hash collision -- e.g. title="A\0B" with
 *  dateLine="" hashing identically to title="A" with dateLine="B" -- which
 *  would silently defeat the whole point of this function for that entity. */
export function ogFactsTag(data: Pick<OgCardData, "title" | "dateLine" | "venueLine" | "eventType" | "courseLine"> | null): string {
  if (!OG_BRANDED_CARD_ENABLED || !data) return "";
  return createHash("sha1")
    .update(`${data.title}\u0000${data.dateLine ?? ""}\u0000${data.venueLine ?? ""}\u0000${data.eventType ?? ""}${data.courseLine ? `\u0000${data.courseLine}` : ""}`)
    .digest("hex")
    .slice(0, 12);
}

export function firstString(val: unknown): string | null {
  if (Array.isArray(val)) {
    const f = val.find((v) => typeof v === "string" && v.trim());
    return typeof f === "string" ? f : null;
  }
  return typeof val === "string" && val.trim() ? val : null;
}

export function formatOgDate(wc: WallClock | null): string | null {
  if (!wc) return null;
  // Read the stored calendar day AS STORED. The pre-brand new Date(stamp) +
  // Europe/London Intl shifted late-night local-as-UTC stamps to the NEXT day
  // all BST season -- OG cards carried the wrong date. Same Intl options, so
  // the output is byte-identical outside that bug case.
  return (
    formatWallClockLocalIntl(wc, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) ??
    wallClockDateKey(wc)
  );
}

// The ONE server-side image fetch for both /api/og/card and /api/og/bake, so
// the SSRF allow-list lives here: a refused source returns null without ever
// calling fetch, and redirect "manual" stops an allowed host bouncing the
// request somewhere else (ogImageSourceAllowlist.ts): the 3xx comes back as
// not ok. Not redirect "error": workerd rejects that value and every fetch throws.
//
// Timeout + ONE retry (incident 2026-11-04): media.bachatacalendar.co.uk sits
// behind the same Cloudflare edge whose connects were stalling from Vercel. A
// stalled connect is usually transient, so an attempt that throws (timeout,
// connect error) or answers 5xx gets exactly one more try after a short pause;
// a 4xx, a redirect (not followed, see above) or an oversized body is an
// answer, not a blip, and is not retried.
//
// Two clocks. HEADERS_TIMEOUT bounds one attempt's wait for response headers
// (the stalled-connect case). DEADLINE bounds the WHOLE call, retries and body
// download included -- it equals the old single-attempt 5s, so the worst case
// before the caller falls back to the branded cover-unfetchable card (never
// the generic redirect) did not grow, and a slow but healthy large flyer still
// has the full window to download.
export const OG_IMAGE_FETCH_HEADERS_TIMEOUT_MS = 2500;
export const OG_IMAGE_FETCH_DEADLINE_MS = 5000;
export const OG_IMAGE_FETCH_ATTEMPTS = 2;
const OG_IMAGE_RETRY_PAUSE_MS = 150;
const OG_IMAGE_MAX_BYTES = 12_000_000;
export const OG_IMAGE_MAX_PIXELS = 50_000_000;

/** Reads the header only. False = too many pixels to decode; any other
 *  unreadable input is left for the card build to report. */
async function withinPixelLimit(bytes: Buffer): Promise<boolean> {
  try {
    await sharp(bytes, { limitInputPixels: OG_IMAGE_MAX_PIXELS }).metadata();
    return true;
  } catch (e) {
    return !/pixel limit/i.test(String(e));
  }
}

type ImageAttempt = { bytes: Buffer | null; retry: boolean };

async function fetchImageAttempt(url: string, headersTimeoutMs: number, deadline: AbortSignal): Promise<ImageAttempt> {
  const ctrl = new AbortController();
  const onDeadline = () => ctrl.abort();
  if (deadline.aborted) return { bytes: null, retry: false };
  deadline.addEventListener("abort", onDeadline);
  const headersTimer = setTimeout(() => ctrl.abort(), headersTimeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: "manual" });
    clearTimeout(headersTimer);
    if (!r.ok) {
      // Release the socket before a retry opens another one.
      await r.body?.cancel().catch(() => {});
      return { bytes: null, retry: r.status >= 500 };
    }
    const ab = await r.arrayBuffer();
    if (ab.byteLength > OG_IMAGE_MAX_BYTES) return { bytes: null, retry: false };
    return { bytes: Buffer.from(ab), retry: false };
  } catch {
    return { bytes: null, retry: true };
  } finally {
    clearTimeout(headersTimer);
    deadline.removeEventListener("abort", onDeadline);
  }
}

export async function fetchImageBytes(
  url: string,
  {
    headersTimeoutMs = OG_IMAGE_FETCH_HEADERS_TIMEOUT_MS,
    deadlineMs = OG_IMAGE_FETCH_DEADLINE_MS,
    attempts = OG_IMAGE_FETCH_ATTEMPTS,
    retryPauseMs = OG_IMAGE_RETRY_PAUSE_MS,
  }: { headersTimeoutMs?: number; deadlineMs?: number; attempts?: number; retryPauseMs?: number } = {},
): Promise<Buffer | null> {
  if (!isAllowedOgImageSource(url)) return null;
  const deadline = new AbortController();
  const deadlineTimer = setTimeout(() => deadline.abort(), deadlineMs);
  try {
    for (let i = 0; i < attempts; i++) {
      if (i > 0) await new Promise((r) => setTimeout(r, retryPauseMs));
      if (deadline.signal.aborted) return null;
      const { bytes, retry } = await fetchImageAttempt(url, headersTimeoutMs, deadline.signal);
      // Over the pixel limit = no picture: every caller draws its usual card without one.
      if (bytes) return (await withinPixelLimit(bytes)) ? bytes : null;
      if (!retry) return null;
    }
    return null;
  } finally {
    clearTimeout(deadlineTimer);
  }
}

// ---------------------------------------------------------------------------
// Shared OG data fetchers
//
// These live HERE, not inlined per route, because /api/og/card (live render) and
// /api/og/bake (pre-bake to R2) must produce the SAME card for the same entity.
// They were previously copy-pasted into both routes -- and that duplication is
// exactly how the festival card broke: one copy read camelCase keys off the
// snake_case RPC json, so dateLine/venue/cover silently came back undefined and
// festival cards rendered title-only. One definition = one bug surface.
// ---------------------------------------------------------------------------

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Accept a uuid straight through, else resolve a slug to its event id. Identity
 *  now comes from P5 via the SHARED resolvePublicEventRef (src/lib/seo), which
 *  wraps resolve_public_event_ref_v1: reads the canonical event_series_p5.slug,
 *  id = COALESCE(legacy_event_id, series id). Not legacy `events`.
 *
 *  Only the slug branch hits the DB -- the uuid short-circuit is deliberately kept
 *  (an OG card must still render for a uuid URL a crawler already holds, even
 *  though the page itself 301s to the slug), so unlike the page loaders this is
 *  NOT gated on the resolver. 'swallow': a DB blip degrades the card to the
 *  branded fallback, never a 500 on the image endpoint. */
export async function resolveOgEventId(param: string): Promise<string | null> {
  if (UUID_RE.test(param)) return param;
  const ref = await resolvePublicEventRef(param, "swallow");
  return ref?.id ?? null;
}

/** The course line of the night the card shows, from the payload's `course` ({ classes, runs }). No course = null. */
export function ogCourseLine(course: unknown, occurrenceId: unknown, today: string): string | null {
  const c = course as { classes?: unknown; runs?: unknown } | null | undefined;
  if (!c || !Array.isArray(c.classes)) return null;
  const night = c.classes.find((x) => !!x && x.occurrence_id === occurrenceId);
  const run = Array.isArray(c.runs) ? c.runs.find((r) => !!r && r.run_no === night?.run_no) : undefined;
  return courseRowLabel({ ...night, first_date: run?.first_date }, today)?.one ?? null;
}

export async function fetchEventCardData(id: string, occ: string | null): Promise<OgCardData | null> {
  const target: Record<string, string> = { series_id: id };
  if (occ) target.occurrence_id = occ;
  const { data, error } = await supabase.rpc("event_view_p5" as never, {
    p_target: target,
    p_viewer: { role: "anon", shape: "snapshot_compat" },
  } as never);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const snap: any = data;
  if (error || !snap || !snap.event) return null;
  const venue = snap.location_default?.venue;
  // Mini boundary codec: occurrence starts_at / event.date are stored wall
  // clocks on the snapshot RPC -- brand at this read so formatOgDate renders
  // the stored day (never new Date + tz-shift).
  // Nothing coming and no night asked for: the server's night is a past one, so the card carries no date (as the page).
  const noDate = hasNoComingDate({
    hasComingDate: snap.has_coming_date, lifecycleStatus: snap.event.lifecycle_status, askedNight: occ,
    pickedIsPast: snap.occurrence_effective ? snap.occurrence_effective.is_past === true : null,
  });
  const rawStart = noDate ? null : firstString(snap.occurrence_effective?.starts_at) ?? firstString(snap.event.date);
  return {
    title: cardText(snap.event.name ?? "") || "Bachata Event",
    dateLine: ogCardDateLine(
      flags.pauseUntil,
      snap.event.lifecycle_status,
      snap.event.back_on,
      formatOgDate(rawStart ? asWallClock(rawStart) : null),
    ),
    venueLine: cardText(venue?.name ?? "") ? `at ${cardText(venue!.name!)}` : null,
    // Same cover-or-first-gallery-picture rule as the event page's imageUrl,
    // so the share card shows the picture og:image is keyed on.
    coverUrl:
      pickEventCoverSource(
        firstString(snap.event.cover_image_url) ?? firstString(snap.event.hero_image_url),
        Array.isArray(snap.event.photo_urls) ? snap.event.photo_urls : [],
      ) ?? firstString(venue?.image_url),
    // snake_case snapshot, but this key really is a bare `type` -- built by
    // _event_view_snapshot_compat_v1 from format/category (see PILL_LABELS).
    // The same key the page model reads (buildEventPageModel identity.eventType).
    eventType: firstString(snap.event.type),
    courseLine: noDate ? null : ogCourseLine(snap.course, snap.occurrence_effective?.occurrence_id ?? snap.occurrence_id, londonTodayKey()),
  };
}

export async function fetchFestivalCardData(id: string): Promise<OgCardData | null> {
  let fest: Awaited<ReturnType<typeof fetchFestivalDetail>> = null;
  try {
    fest = await fetchFestivalDetail(id);
  } catch (err) {
    // Do NOT swallow silently. A dropped/renamed _v2 RPC or a grant regression
    // would otherwise degrade EVERY festival share card to the title-only
    // fallback, indistinguishable from "festival not found" -- invisible until
    // someone eyeballs a shared link. Server logs surface in Vercel runtime logs.
    console.error("[og] get_public_festival_detail_v2 failed for %s:", id, err);
    return null;
  }
  if (!fest) return null;
  const venue = fest.location.primaryVenue;
  return {
    title: cardText(fest.identity.name ?? "") || "Bachata Festival",
    // localStart = event-timezone calendar date (date-only wall clock).
    dateLine: formatOgDate(fest.dates.localStart),
    venueLine: cardText(venue?.name ?? "") ? `at ${cardText(venue!.name!)}` : null,
    coverUrl: firstString(fest.identity.posterUrl) ?? firstString(venue?.imageUrl),
    // Constant, not a lookup: this fetcher is reached only from the kind=festival
    // branch of both routes, so the entity IS a festival. get_public_festival_
    // detail_v2 carries no equivalent of the snapshot's event.type.
    eventType: "festival",
  };
}
