// node walk.mjs <outDir>: open page.html at phone sizes, report spills and errors, print screenshots into the log.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const html = path.join(out, 'walk.html');
fs.writeFileSync(html, '<!doctype html><meta charset="utf-8">' + fs.readFileSync(path.join(out, 'page.html'), 'utf8'));
const browser = await chromium.launch();
const shot = async (page, name) => console.log(`SHOT ${name} ${(await page.screenshot({ type: 'jpeg', quality: 55 })).toString('base64')}`);
const spill = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of ['new', 'running', 'cancelled', 'nolink', 'finished', 'long', 'search', 'classes']) {
    // One page per case: the drawing reads the case once, when it loads.
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => console.log(`CASE error ${w} ${c}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') console.log(`CASE console ${w} ${c} ${m.text().slice(0, 300)}`); });
    await page.goto(`${pathToFileURL(html)}#case=${c}`);
    await page.waitForTimeout(5000);
    console.log(`CASE ${w} ${c} spill=${await spill(page)} height=${await page.evaluate(() => document.body.scrollHeight)}`);
    await shot(page, `${w}-${c}-top`);
    for (const [i, y] of [[1, h - 120], [2, 2 * (h - 120)]]) {
      await page.evaluate((top) => scrollTo(0, top), y);
      await page.waitForTimeout(500);
      await shot(page, `${w}-${c}-${i}`);
    }
    await page.close();
  }
}
await browser.close();
