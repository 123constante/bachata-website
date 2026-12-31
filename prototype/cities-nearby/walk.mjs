// node prototype/cities-nearby/walk.mjs: every case at 390x844 and 320x640. Saves shots/, reports spill and page errors.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
mkdirSync(path.join(here, 'shots'), { recursive: true });
const server = await createServer({ configFile: path.join(here, 'vite.config.mjs'), server: { port: 4320 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
let bad = 0;
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of ['madrid', 'mumbai', 'quiet', 'nothing', 'london', 'picker', 'picked', 'tap']) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    await page.route((u) => !u.href.startsWith(base) && u.host !== 'server.arcgisonline.com', (r) => r.abort());
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const which = ['picker', 'picked', 'tap'].includes(c) ? 'madrid' : c;
    await page.goto(`${base}?case=${which}`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="city-chip"]', { state: 'attached', timeout: 120000 }).catch(() => errors.push('city button did not appear'));
    await page.waitForTimeout(4000);
    if (c === 'picker') await page.getByTestId('city-chip').click().catch(() => errors.push('button tap failed'));
    if (c === 'picked') await page.getByRole('button', { name: /London, United Kingdom/ }).click().catch(() => errors.push('no London row'));
    if (c === 'tap') await page.getByRole('button', { name: /AB International/ }).click().catch(() => errors.push('no festival row'));
    if (['picker', 'picked', 'tap'].includes(c)) await page.waitForTimeout(4000);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (spill > 0 || errors.length) bad++;
    console.log(`${w} ${c} spill=${Math.max(spill, 0)} errors=${errors.join(' | ') || 0}`);
    const tag = w === 320 ? '-320' : '';
    await page.screenshot({ path: path.join(here, 'shots', `${c}${tag}.jpg`), type: 'jpeg', quality: 60 });
    if (w === 390 && ['madrid', 'mumbai', 'quiet', 'nothing'].includes(c)) await page.screenshot({ path: path.join(here, 'shots', `${c}-full.jpg`), type: 'jpeg', quality: 60, fullPage: true });
    await page.close();
  }
}
console.log(`done, ${bad} with a problem`);
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
