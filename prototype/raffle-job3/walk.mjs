// node prototype/raffle-job3/walk.mjs <outDir> [filter] (after build.mjs <outDir>): every case at two phone sizes.
// Reports sideways spill and page errors, saves a picture per case in shots/, and exits 1 if any case is bad.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const filter = process.argv[3] ?? '';
const html = path.join(out, 'walk.html');
fs.writeFileSync(html, '<!doctype html><meta charset="utf-8">' + fs.readFileSync(path.join(out, 'page.html'), 'utf8'));
const shots = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();
const open = async (w, h, c) => {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:/, (r) => r.abort()); // nothing leaves the machine
  await page.goto(`${pathToFileURL(html)}${c ? `?case=${c}` : ''}`);
  return { page, errors };
};
// The index page lists every case in journey order: the walk reads the names from it.
const index = await open(390, 844, '');
await index.page.waitForSelector('[data-case]');
const cases = (await index.page.$$eval('[data-case]', (els) => els.map((e) => e.getAttribute('data-case')))).filter((c) => c.includes(filter));
if (!filter) await index.page.screenshot({ path: path.join(shots, '390-index.jpg'), type: 'jpeg', quality: 45, fullPage: true });
await index.page.close();

const jobs = [[390, 844], [320, 640]].flatMap(([w, h]) => cases.map((c) => [w, h, c]));
const lines = [];
let bad = 0;
const worker = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [w, h, c] = job;
    const { page, errors } = await open(w, h, c);
    await page.waitForTimeout(3500); // the case taps its own controls, then settles
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const words = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').length);
    // Owner rule: day and month names are written in full. Any short one on the page is listed.
    const short = await page.evaluate(() => [...new Set(document.body.innerText.match(/\b(Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat|Sun|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b\.?(?= \d|,| to )|\d (Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b/g) ?? [])]);
    // 390: the whole page with the real header and footer. 320: what the phone shows first.
    await page.screenshot({ path: path.join(shots, `${w}-${c}.jpg`), type: 'jpeg', quality: 45, fullPage: w === 390 });
    if (spill > 0 || errors.length || short.length) bad++;
    lines.push(`CASE ${w} ${c} spill=${spill} errors=${JSON.stringify(errors)} short=${JSON.stringify(short)} chars=${words}`);
    await page.close();
  }
};
await Promise.all(Array.from({ length: 6 }, worker));
await browser.close();
lines.sort();
lines.push(`CASES ${cases.length} BAD ${bad}`);
console.log(lines.join('\n'));
if (!filter) fs.writeFileSync(path.join(shots, 'walk-results.txt'), lines.join('\n') + '\n');
process.exit(bad ? 1 : 0);
