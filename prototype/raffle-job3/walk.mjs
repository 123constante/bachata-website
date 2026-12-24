// node prototype/raffle-job3/walk.mjs <outDir> (after build.mjs <outDir>): every case at two phone sizes; spill, errors, screenshots.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const html = path.join(out, 'walk.html');
fs.writeFileSync(html, '<!doctype html><meta charset="utf-8">' + fs.readFileSync(path.join(out, 'page.html'), 'utf8'));
const shots = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });
const CASES = ['list-none', 'list-one', 'list-many', 'list-cancelled', 'switch-ask', 'switch-locked-winner', 'switch-admin', 'switch-hand-set', 'switch-failed', 'switch-nothing', 'unreachable-sheet', 'unreachable-raffles', 'cantcome-unsure', 'past-running', 'past-noshow'];
const browser = await chromium.launch();
let bad = 0;
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of CASES) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^https?:/, (r) => r.abort()); // nothing leaves the machine
    await page.goto(`${pathToFileURL(html)}?case=${c}`);
    await page.waitForTimeout(2500);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    // Bring the new words into view before the picture.
    const target = page.locator('[data-testid="r4-raffle-nights"]:visible, [data-testid^="raffle-series-"][role="alertdialog"], [data-testid="raffle-series-held"], [data-testid="raffle-series-locked-on"], [data-testid="raffle-series-error"]');
    if (c.startsWith('switch') && c !== 'switch-nothing') await target.last().evaluate((el) => el.closest('[data-testid="raffle-series-card"]')?.scrollIntoView({ block: 'center' })).catch(() => {});
    if (c === 'switch-nothing') await page.locator('[data-testid="raffle-series-card"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    if (c.startsWith('list') && c !== 'list-none') await page.locator('[data-testid="r4-raffle-nights"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    // The whole page too, so the header and footer show (cases under an open sheet have only the screen).
    if (!c.startsWith('past') && !c.startsWith('unreachable')) {
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(shots, `${w}-${c}-page.jpg`), type: 'jpeg', quality: 45, fullPage: true });
    }
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(shots, `${w}-${c}.jpg`), type: 'jpeg', quality: 60 });
    if (spill > 0 || errors.length) bad++;
    console.log(`CASE ${w} ${c} spill=${spill} errors=${JSON.stringify(errors)}`);
    await page.close();
  }
}
await browser.close();
console.log(`BAD ${bad}`);
