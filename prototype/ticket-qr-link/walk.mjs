// node prototype/ticket-qr-link/walk.mjs <outDir> (after build.mjs <outDir>): every case at two phone sizes; spill, errors, screenshots.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const html = path.join(out, 'walk.html');
fs.writeFileSync(html, '<!doctype html><meta charset="utf-8">' + fs.readFileSync(path.join(out, 'page.html'), 'utf8'));
const shots = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });
const CASES = ['ready', 'ready-noname', 'already', 'not-yet', 'other-night', 'checking', 'helper-one', 'helper-two', 'helper-none', 'public-out', 'public-out-doorsoff', 'public-in', 'let-in', 'used', 'not-valid', 'wrong-night', 'no-signal', 'cannot-check', 'loading', 'load-error'];
const browser = await chromium.launch();
let bad = 0;
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of CASES) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^https?:/, (r) => r.abort()); // nothing leaves the machine
    await page.goto(`${pathToFileURL(html)}?case=${c}`);
    await page.waitForTimeout(2000);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await page.screenshot({ path: path.join(shots, `${w}-${c}.jpg`), type: 'jpeg', quality: 60 });
    if (spill > 0 || errors.length) bad++;
    console.log(`CASE ${w} ${c} spill=${spill} errors=${JSON.stringify(errors)}`);
    await page.close();
  }
}
// The sign-in box only shows after a tap: open it in both sign-in states.
for (const c of ['public-out', 'public-out-doorsoff']) {
  for (const w of [390, 320]) {
    const page = await browser.newPage({ viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true });
    await page.route(/^https?:/, (r) => r.abort());
    await page.goto(`${pathToFileURL(html)}?case=${c}`);
    await page.waitForTimeout(2000);
    await page.getByRole('button', { name: 'I am door staff' }).click();
    await page.waitForTimeout(1500);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (spill > 0) bad++;
    console.log(`CASE ${w} ${c}-asked spill=${spill}`);
    await page.screenshot({ path: path.join(shots, `${w}-${c}-asked.jpg`), type: 'jpeg', quality: 60 });
    await page.close();
  }
}
// The second look for the owner to compare: the same page with no site header or footer.
for (const c of ['ready', 'let-in', 'not-valid', 'public-out']) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.route(/^https?:/, (r) => r.abort());
  await page.goto(`${pathToFileURL(html)}?case=${c}&bare=1`);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(shots, `bare-390-${c}.jpg`), type: 'jpeg', quality: 60 });
  await page.close();
}
await browser.close();
console.log(`BAD ${bad}`);
