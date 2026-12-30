// node prototype/event-top/shot-schedule.mjs: the Schedule list alone, 390 wide, for before/after pictures.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import path from 'node:path';

const out = process.env.SHOTS;
const server = await createServer({ configFile: path.join(import.meta.dirname, 'vite.config.mjs'), server: { port: 4319 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
for (const c of ['normal', 'odd-rows']) {
  const page = await browser.newPage({ viewport: { width: 390, height: 2400 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.route((u) => !u.href.startsWith(base), (r) => r.abort());
  await page.goto(`${base}?case=${c}`, { waitUntil: 'load' });
  const list = page.locator('[aria-label$=" section"]').first().locator('xpath=..');
  await list.waitFor({ timeout: 120000 });
  await page.waitForTimeout(1500);
  // Sticky bars would cover the list.
  await page.evaluate(() => document.querySelectorAll('body *').forEach((e) => {
    if (['fixed', 'sticky'].includes(getComputedStyle(e).position)) e.style.visibility = 'hidden';
  }));
  await list.screenshot({ path: path.join(out, `schedule-${c}.png`) });
  await page.close();
}
await browser.close();
await server.close();
