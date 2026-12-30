// node prototype/cities-venue/walk.mjs [case ...]: every case at 390x844 and 320x640. Reports sideways spill, cut text,
// page errors, and words that should or should not be on the screen. Saves shots/<case>.jpg (390) and <case>-320.jpg.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import path from 'node:path';

const only = process.argv.slice(2);
const here = import.meta.dirname;
const server = await createServer({ configFile: path.join(here, 'vite.config.mjs'), server: { port: 4318 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const { CASES } = await server.ssrLoadModule('/data.ts');
const cases = only.length ? only : Object.keys(CASES);
let bad = 0;

// Six pages at a time: one after another took over two minutes.
const jobs = [[390, 844], [320, 640]].flatMap(([w, h]) => ['', ...cases].map((c) => [w, h, c]));
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [w, h, c] = job;
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    // No real network call from the drawing.
    await page.route((u) => !u.href.startsWith(base), (r) => r.abort());
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(c ? `${base}?case=${c}` : base, { waitUntil: 'load' });
    await page.waitForSelector('ol a, [data-testid="venue-find"], [data-testid="p3-sheet"], .p3-ob', { timeout: 120000 }).catch(() => errors.push('screen did not appear'));
    await page.waitForTimeout(1500);
    const { spill, cut, words } = await page.evaluate(() => {
      const panels = [document.documentElement, ...document.querySelectorAll('.p3-sheet, .ev2-sheet-panel, .p3-ob, .p3-ob *')];
      const spill = Math.max(...panels.filter((p) => p === document.documentElement || getComputedStyle(p).overflowX !== 'visible')
        .filter((p) => !p.matches('.vam-chips, .leaflet-container, input, .p3-ob-sr, .sr-only'))
        .map((p) => p.scrollWidth - (p === document.documentElement ? innerWidth : p.clientWidth)));
      const cut = [...document.querySelectorAll('.p3-sheet *, .ev2-sheet-panel *, .p3-ob *')]
        .filter((e) => !e.matches('input, select, .vam-chips, .leaflet-container, .leaflet-container *, .p3-ob-sr') && e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')
        .map((e) => `${e.className || e.tagName}:${e.textContent.slice(0, 30)}`);
      // The screen's own words: the sheet when one is open, else the screen. Never the site header or footer.
      const root = document.querySelector('.p3-sheet, .ev2-sheet-panel') ?? document.querySelector('.p3-ob') ?? document.querySelector('main');
      const words = `${root?.innerText ?? ''} ${[...(root?.querySelectorAll('input') ?? [])].map((i) => `${i.value} ${i.placeholder}`).join(' ')}`;
      return { spill, cut, words };
    });
    const spec = CASES[c];
    const has = (s) => words.toLowerCase().includes(s.toLowerCase());
    const missing = (spec?.see ?? []).filter((s) => !has(s));
    const wrong = (spec?.no ?? []).filter(has);
    if (spill > 0 || cut.length || errors.length || missing.length || wrong.length) bad++;
    console.log(`${w} ${c || 'index'} spill=${Math.max(spill, 0)} cut=${cut.join('|') || 0} errors=${errors.join(' | ') || 0}${missing.length ? ` MISSING=${missing.join('|')}` : ''}${wrong.length ? ` SHOULD-NOT-SHOW=${wrong.join('|')}` : ''}`);
    const name = `${c || 'index'}${w === 320 ? '-320' : ''}`;
    await page.evaluate(() => { if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); });
    await page.screenshot({ path: path.join(here, 'shots', `${name}.jpg`), type: 'jpeg', quality: 70 });
    // A sheet or screen taller than the phone: a second picture of its end.
    const more = await page.evaluate(() => {
      const s = document.querySelector('.p3-sheet, .ev2-sheet-panel, .p3-ob-body');
      if (!s || s.scrollHeight <= s.clientHeight + 1) return false;
      s.scrollTo(0, s.scrollHeight);
      return true;
    });
    if (more) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(here, 'shots', `${name}-more.jpg`), type: 'jpeg', quality: 70 }); }
    await page.close();
  }
}));
console.log(`${cases.length} cases, ${bad} with a problem`);
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
