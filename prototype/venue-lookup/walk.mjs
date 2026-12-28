// node prototype/venue-lookup/walk.mjs: every case at 390x844 and 320x640; reports sideways spill, cut text and page errors.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import path from 'node:path';

const here = import.meta.dirname;
const server = await createServer({ configFile: path.join(here, 'vite.config.mjs'), server: { port: 4317 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const open = async (w, h) => {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  // No real network call from the drawing.
  await page.route((u) => !u.href.startsWith(base), (r) => r.abort());
  return page;
};
const index = await open(390, 844);
await index.goto(base);
await index.waitForSelector('ol a', { timeout: 120000 });
const cases = await index.$$eval('ol a', (a) => a.map((x) => x.getAttribute('href').split('=')[1]));
await index.close();
let bad = 0;
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of cases) {
    const page = await open(w, h);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}?case=${c}`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="venue-find"], [data-testid="p3-sheet"], a[href*="/venue-entity/"], .va-bento', { timeout: 60000 }).catch(() => errors.push('screen did not appear'));
    await page.waitForTimeout(1000);
    const { spill, cut } = await page.evaluate(() => {
      const panels = [document.documentElement, ...document.querySelectorAll('.ev2-sheet-panel, .p3-sheet')];
      const cut = [...document.querySelectorAll('.ev2-sheet-panel *, .p3-sheet *')]
        .filter((e) => !e.matches('input, select, .vam-chips') && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')
        .map((e) => e.className);
      return { spill: Math.max(...panels.map((p) => p.scrollWidth - (p === document.documentElement ? innerWidth : p.clientWidth))), cut };
    });
    if (spill > 0 || cut.length || errors.length) bad++;
    console.log(`${w} ${c} spill=${Math.max(spill, 0)} cut=${cut.join('|') || 0} errors=${errors.join(' | ') || 0}`);
    if (w === 390) await page.screenshot({ path: path.join(here, 'shots', `${c}.jpg`), type: 'jpeg', quality: 70 });
    // The venue page is long: a second picture shows parking, wheelchair, website and phone.
    if (w === 390 && c.startsWith('s7-')) {
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(here, 'shots', `${c}-more.jpg`), type: 'jpeg', quality: 70 });
    }
    else if (/^s[12]-/.test(c)) await page.screenshot({ path: path.join(here, 'shots', `${c}-320.jpg`), type: 'jpeg', quality: 70 });
    await page.close();
  }
}
console.log(`${cases.length} cases, ${bad} with a problem`);
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
