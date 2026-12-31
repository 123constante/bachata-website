// node prototype/cities-pages/walk.mjs: every case at 390x844 and 320x640. Saves shots/, reports spill and page errors,
// and prints the pictures as base64 so they can come back from the test machine.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
mkdirSync(path.join(here, 'shots'), { recursive: true });
const server = await createServer({ configFile: path.join(here, 'vite.config.mjs'), server: { port: 4319 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
let bad = 0;
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of ['home', 'zoom', 'search', 'nomatch', 'loading', 'error', 'many', 'mumbai', 'mappage', 'cluster', 'picked']) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    await page.route((u) => !u.href.startsWith(base) && u.host !== 'server.arcgisonline.com', (r) => r.abort());
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}?case=${c === 'cluster' || c === 'picked' ? 'zoom' : c}`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="city-chip"]', { state: 'attached', timeout: 120000 }).catch(() => errors.push('city button did not appear'));
    if (c === 'search') await page.getByLabel('Search city or country').fill('mum');
    if (c === 'nomatch') await page.getByLabel('Search city or country').fill('Paris');
    if (c === 'cluster' || c === 'picked') await page.waitForTimeout(2000);
    if (c === 'cluster') await page.getByTestId('city-map').click({ position: { x: 190, y: 90 } }).catch(() => errors.push('map tap failed'));
    if (c === 'picked') {
      await page.getByLabel('Search city or country').fill('mum');
      await page.getByRole('button', { name: /Mumbai.*India/ }).click().catch(() => errors.push('no Mumbai row'));
    }
    await page.waitForTimeout(4000);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (spill > 0 || errors.length) bad++;
    console.log(`${w} ${c} spill=${Math.max(spill, 0)} errors=${errors.join(' | ') || 0}`);
    const file = path.join(here, 'shots', `${c}${w === 320 ? '-320' : ''}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 60 });
    if (w === 390) console.log(`SHOT ${c} ${readFileSync(file).toString('base64')}`);
    await page.close();
  }
}
console.log(`done, ${bad} with a problem`);
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
