// node prototype/event-top/walk.mjs [case ...]: every case at 390x844 and 320x640, full-page shots, sideways spill and page errors.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const only = process.argv.slice(2);
const here = import.meta.dirname;
const out = process.env.SHOTS || path.join(here, 'shots');
mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: path.join(here, 'vite.config.mjs'), server: { port: 4318 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const show = async (c, w, h) => {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  await page.route((u) => !u.href.startsWith(base), (r) => r.abort());
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(c ? `${base}?case=${c}` : base, { waitUntil: 'load' });
  await page.waitForSelector('ol a, .va-bento h1', { timeout: 120000 }).catch(() => errors.push('screen did not appear'));
  await page.waitForTimeout(1500);
  return { page, errors };
};
const index = await show(null, 390, 844);
const all = await index.page.$$eval('ol a', (a) => a.map((x) => x.getAttribute('href').split(/[=#]/).pop()));
await index.page.close();
let bad = 0;
for (const c of only.length ? all.filter((x) => only.includes(x)) : all) {
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const { page, errors } = await show(c, w, h);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: path.join(out, `${c}-${w}.jpg`), type: 'jpeg', quality: 60, fullPage: true });
    if (spill > 0 || errors.length) bad++;
    console.log(`${c} ${w}: spill=${spill} errors=${errors.join(' | ').slice(0, 300) || 'none'}`);
    // What a phone shows without scrolling, then what a tap or a scroll does.
    const view = (name) => page.screenshot({ path: path.join(out, `${c}-${w}-${name}.jpg`), type: 'jpeg', quality: 60 });
    await view('view');
    if (c === 'normal') {
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(600);
      await view('down');
      await page.mouse.wheel(0, -80);
      await page.waitForTimeout(600);
      await view('up');
      const lever = page.getByRole('button', { name: 'Pull the lever to enter the raffle' });
      await lever.click();
      await page.waitForTimeout(700);
      await view('spin');
      await page.waitForTimeout(2500);
      await view('entry');
    }
    if (c === 'long-about') {
      await page.getByRole('button', { name: 'Read more' }).click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(out, `${c}-${w}-open.jpg`), type: 'jpeg', quality: 60, fullPage: true });
    }
    await page.close();
  }
}
await browser.close();
await server.close();
console.log(bad ? `FAIL: ${bad} case view(s)` : 'PASS');
process.exit(bad ? 1 : 0);
