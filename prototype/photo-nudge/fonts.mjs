// Prototype only: saves the dancer app's three fonts beside this file, so the one-page mockup carries them
// (a shared page cannot fetch fonts). Run once: node prototype/photo-nudge/fonts.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const flag = readFileSync(new URL('../../src/modules/dancer-app/shell/gigPosterFlag.ts', import.meta.url), 'utf8');
const m = /GIG_POSTER_FONTS_HREF\s*=\s*((?:'[^']*'\s*\+?\s*)+);/.exec(flag);
if (!m) throw new Error('font link not found in gigPosterFlag.ts');
const href = [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]).join('');

// A current browser name makes the font service answer with small woff2 files.
const agent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const css = await (await fetch(href, { headers: { 'user-agent': agent } })).text();

// Plain Latin blocks only (the app's words are English); one file per address.
const blocks = [...css.matchAll(/\/\* latin \*\/\s*(@font-face\s*\{[^}]*\})/g)].map((x) => x[1]);
if (!blocks.length) throw new Error('no Latin font rules in the answer');

mkdirSync(new URL('./fonts/', import.meta.url), { recursive: true });
const names = new Map();
let out = "/* Made by fonts.mjs from the app's own font link. Do not edit by hand. */\n";
for (const b of blocks) {
  const url = /url\((https:[^)]+)\)/.exec(b)[1];
  if (!names.has(url)) {
    const family = /font-family:\s*'([^']+)'/.exec(b)[1].replace(/\s+/g, '');
    const style = /font-style:\s*(\w+)/.exec(b)[1];
    const name = `${family}-${style}-${names.size + 1}.woff2`;
    writeFileSync(new URL('./fonts/' + name, import.meta.url), Buffer.from(await (await fetch(url)).arrayBuffer()));
    names.set(url, name);
  }
  out += b.replace(url, './fonts/' + names.get(url)) + '\n';
}
writeFileSync(new URL('./fonts.css', import.meta.url), out);
console.log(`${names.size} font files, ${blocks.length} rules`);
