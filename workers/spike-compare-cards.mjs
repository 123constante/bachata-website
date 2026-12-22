// SPIKE claude/cf-og -- render the same share cards with real sharp and with
// workers/sharp-shim.ts, through the UNCHANGED app/lib/ogCardRender.ts.
// esbuild bundles the renderer twice (sharp external vs sharp -> shim) for Node.
// Prints bytes, dimensions, pixel difference and render time per case; writes
// side-by-side PNGs (left real sharp, right shim) to docs/review/cf-og/.
//   node workers/spike-compare-cards.mjs [--write-png]
import { build } from "esbuild";
import sharp from "sharp";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(import.meta.url);
const outDir = path.join(root, "node_modules/.cache/cf-og");
mkdirSync(outDir, { recursive: true });

const plugins = (shim) => [{
  name: "spike",
  setup(b) {
    b.onResolve({ filter: /\?bytes$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.replace(/\?bytes$/, "")), namespace: "bytes" }));
    b.onLoad({ filter: /.*/, namespace: "bytes" }, (a) => ({ contents: `export default ${JSON.stringify(readFileSync(a.path).toString("base64"))};`, loader: "js" }));
    b.onResolve({ filter: /\.wasm\?module$/ }, (a) => ({ path: require.resolve(a.path.replace(/\?module$/, ""), { paths: [root] }), namespace: "wasm" }));
    b.onLoad({ filter: /.*/, namespace: "wasm" }, (a) => ({ contents: `import { readFileSync } from "node:fs"; export default new WebAssembly.Module(readFileSync(${JSON.stringify(a.path)}));`, loader: "js" }));
    b.onResolve({ filter: /^@\// }, (a) => b.resolve("./" + a.path.slice(2), { resolveDir: path.join(root, "src"), kind: a.kind }));
    if (shim) b.onResolve({ filter: /^sharp$/ }, () => ({ path: path.join(root, "workers/sharp-shim.ts") }));
  },
}];

async function bundle(shim) {
  const outfile = path.join(outDir, shim ? "render-shim.mjs" : "render-sharp.mjs");
  await build({
    entryPoints: [path.join(root, "app/lib/ogCardRender.ts")], bundle: true, platform: "node", format: "esm", outfile,
    plugins: plugins(shim), external: shim ? [] : ["sharp"], logLevel: "error",
    define: { "import.meta.env": JSON.stringify({ VITE_SUPABASE_URL: "https://example.supabase.co", VITE_SUPABASE_PUBLISHABLE_KEY: "x", MODE: "production", PROD: true, DEV: false, SSR: true }) },
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
  return import(pathToFileURL(outfile).href + `?t=${Date.now()}`);
}

// Synthetic, photo-like covers (gradients + shapes + noise), made with real sharp.
async function cover(w, h, fmt, opts = {}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="#c2410c"/><stop offset="0.5" stop-color="#7c3aed"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>` +
    `<rect width="100%" height="100%" fill="url(#g)"/><circle cx="${w * 0.3}" cy="${h * 0.35}" r="${Math.min(w, h) * 0.2}" fill="#fde047"/>` +
    `<rect x="${w * 0.55}" y="${h * 0.15}" width="${w * 0.3}" height="${h * 0.12}" fill="#ffffff"/>` +
    `<text x="${w * 0.08}" y="${h * 0.85}" font-size="${Math.round(h / 9)}" font-family="sans-serif" font-weight="bold" fill="#fff">TOP LEFT</text></svg>`;
  let img = sharp(Buffer.from(svg)).flatten({ background: "#000" });
  const noise = await sharp({ create: { width: w, height: h, channels: 3, noise: { type: "gaussian", mean: 128, sigma: 18 } } }).png().toBuffer();
  img = sharp(await img.png().toBuffer()).composite([{ input: noise, blend: "overlay" }]);
  if (opts.orientation) {
    // Stored rotated, EXIF says how to show it: displays as the w x h image above.
    const stored = await sharp(await img.png().toBuffer()).rotate(270).toBuffer();
    return sharp(stored).jpeg({ quality: 90 }).withMetadata({ orientation: opts.orientation }).toBuffer();
  }
  if (fmt === "webp") return img.webp({ quality: 85 }).toBuffer();
  if (fmt === "png") return img.png().toBuffer();
  if (fmt === "gif") return img.gif().toBuffer();
  return img.jpeg({ quality: 88 }).toBuffer();
}

async function diff(a, b) {
  const A = await sharp(a).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const B = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (A.info.width !== B.info.width || A.info.height !== B.info.height) return { mean: NaN, over16: NaN };
  let sum = 0, over = 0;
  for (let i = 0; i < A.data.length; i += 3) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    sum += d; if (d > 16) over++;
  }
  const px = A.data.length / 3;
  return { mean: sum / px, over16: (100 * over) / px };
}

const real = await bundle(false);
const shim = await bundle(true);

const portrait = await cover(1080, 1350, "jpeg");
const landscape = await cover(1600, 900, "png");
const webp = await cover(1080, 1080, "webp");
const exif = await cover(1080, 1350, "jpeg", { orientation: 6 });
const gif = await cover(800, 1000, "gif");
const LONG = "Sensual Bachata Weekender Masterclass Marathon with Very Special International Guest Artists and Social Dancing Until Late";
const EMOJI = "Bachata Señorita Night \u{1F483}\u{1F525} \u2014 Café Olé & Crème Brûlée";
const DATE = "Sat 10 Jan \u00b7 21:00", VENUE = "Salsa Soho, London";

const cases = [
  ["fallback-title-only", (m) => m.buildFallbackCard("Bachata Calendar", null, null)],
  ["fallback-date-venue", (m) => m.buildFallbackCard("Friday Night Bachata Social", DATE, VENUE)],
  ["fallback-long-title", (m) => m.buildFallbackCard(LONG, DATE, VENUE)],
  ["fallback-emoji-accents", (m) => m.buildFallbackCard(EMOJI, DATE, VENUE)],
  ["branded-portrait", (m) => m.buildBrandedImageCard(portrait, "Friday Night Bachata Social", DATE, VENUE, "party")],
  ["branded-landscape", (m) => m.buildBrandedImageCard(landscape, LONG, DATE, VENUE, "class")],
  ["branded-webp-emoji", (m) => m.buildBrandedImageCard(webp, EMOJI, DATE, VENUE, "festival")],
  ["image-card-landscape", (m) => m.buildImageCard(landscape)],
  ["wholeflyer-portrait", async (m) => (await m.buildWholeFlyerCard(portrait, await m.wholeFlyerCanvasFor(portrait))).buf],
  ["wholeflyer-landscape", async (m) => (await m.buildWholeFlyerCard(landscape, await m.wholeFlyerCanvasFor(landscape))).buf],
  ["wholeflyer-webp", async (m) => (await m.buildWholeFlyerCard(webp, await m.wholeFlyerCanvasFor(webp))).buf],
  ["wholeflyer-exif6", async (m) => (await m.buildWholeFlyerCard(exif, await m.wholeFlyerCanvasFor(exif))).buf],
  ["wholeflyer-gif", async (m) => (await m.buildWholeFlyerCard(gif, await m.wholeFlyerCanvasFor(gif))).buf],
  ["wholeflyer-fallback", (m) => m.buildWholeFlyerFallbackCard("Friday Night Bachata Social", DATE, VENUE, { width: 960, height: 1200 }).then((r) => r.buf)],
  ["tall-portrait", (m) => m.buildTallCard(portrait, { title: "Friday Night Bachata Social", dateLine: DATE, venueLine: VENUE })],
  ["tall-exif6", (m) => m.buildTallCard(exif, { title: "Friday Night Bachata Social", dateLine: DATE, venueLine: VENUE })],
];
// Real covers: node workers/spike-compare-cards.mjs --real <file> [--real <file>]
process.argv.forEach((a, i) => {
  if (a !== "--real") return;
  const buf = readFileSync(process.argv[i + 1]);
  const tag = `real${cases.filter((c) => c[0].startsWith("real")).length / 3 + 1}`;
  cases.push([`${tag}-branded`, (m) => m.buildBrandedImageCard(buf, "Friday Night Bachata Social", DATE, VENUE, "party")]);
  cases.push([`${tag}-wholeflyer`, async (m) => (await m.buildWholeFlyerCard(buf, await m.wholeFlyerCanvasFor(buf))).buf]);
  cases.push([`${tag}-image`, (m) => m.buildImageCard(buf)]);
});

const writePng = process.argv.includes("--write-png");
const SIDE = new Set(["fallback-emoji-accents", "branded-portrait", "wholeflyer-exif6"]);
let failed = 0;
const pad = (s, n) => String(s).padEnd(n);
console.log(pad("case", 24), pad("sharp bytes", 12), pad("shim bytes", 11), pad("sharp WxH", 11), pad("shim WxH", 11), pad("meanΔ", 7), pad(">16Δ %", 8), "sharp ms / shim ms");
for (const [name, fn] of cases) {
  try {
    // Warm both (font write, wasm init), then time a second run.
    await fn(real); await fn(shim);
    let t = performance.now(); const a = await fn(real); const ta = performance.now() - t;
    t = performance.now(); const b = await fn(shim); const tb = performance.now() - t;
    const ma = await sharp(a).metadata(), mb = await sharp(b).metadata();
    const d = await diff(a, b);
    const ok = mb.format === "jpeg" && ma.width === mb.width && ma.height === mb.height;
    if (!ok) failed++;
    console.log(pad(name, 24), pad(a.length, 12), pad(b.length, 11), pad(`${ma.width}x${ma.height}`, 11), pad(`${mb.width}x${mb.height}`, 11),
      pad(d.mean.toFixed(2), 7), pad(d.over16.toFixed(2), 8), `${ta.toFixed(0)} / ${tb.toFixed(0)}`, ok ? "" : "  MISMATCH");
    if (writePng && SIDE.has(name)) {
      mkdirSync(path.join(root, "docs/review/cf-og"), { recursive: true });
      const side = await sharp({ create: { width: ma.width * 2 + 8, height: ma.height, channels: 3, background: "#ff00ff" } })
        .composite([{ input: a, left: 0, top: 0 }, { input: b, left: ma.width + 8, top: 0 }]).png().toBuffer();
      const small = await sharp(side).resize({ width: 1400, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true }).toBuffer();
      writeFileSync(path.join(root, `docs/review/cf-og/${name}.png`), small);
    }
  } catch (e) {
    failed++;
    console.log(pad(name, 24), "FAILED:", e?.message ?? e);
  }
}
console.log(failed ? `\n${failed} case(s) failed` : "\nall cases rendered (JPEG, same dimensions as real sharp)");
process.exit(failed ? 1 : 0);
