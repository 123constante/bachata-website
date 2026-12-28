// node prototype/venue-lookup/walk.mjs [case ...]: every case at 390x844 and 320x640 (sideways spill, cut text, page errors),
// then every case with a text box again as `-kb`: 390x500 with that box focused. A `-kb` case FAILS when the focused box or
// the sheet's main button is not fully on screen. The same is checked with a full-height page whose visualViewport is 500 tall,
// which is how an iPhone reports its keyboard.
// `--push-down` first shoves one box down on purpose, to prove the check can fail.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { availableParallelism } from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const pushDown = args.includes('--push-down');
const only = args.filter((a) => !a.startsWith('--'));
const here = import.meta.dirname;
const KB = 500;
const server = await createServer({ configFile: path.join(here, 'vite.config.mjs'), server: { port: 4317 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();
// A page opened by URL shows the browser's focus ring on the sheet's Close word; a person who tapped to get here never sees it.
const shot = async (page, name) => {
  await page.evaluate(() => { if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); });
  await page.screenshot({ path: path.join(here, 'shots', `${name}.jpg`), type: 'jpeg', quality: 70 });
};
const show = async (c, w, h, iphone = false) => {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  if (iphone) await page.addInitScript((kb) => Object.defineProperty(window.visualViewport, 'height', { get: () => kb }), KB);
  // No real network call from the drawing.
  await page.route((u) => !u.href.startsWith(base), (r) => r.abort());
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(c ? `${base}?case=${c}` : base, { waitUntil: 'load' });
  await page.waitForSelector('ol a, [data-testid="venue-find"], [data-testid="p3-sheet"], a[href*="/venue-entity/"], .va-bento h1', { timeout: 120000 }).catch(() => errors.push('screen did not appear'));
  await page.waitForTimeout(1000);
  return { page, errors };
};
const index = await show(null, 390, 844);
const all = await index.page.$$eval('ol a', (a) => a.map((x) => x.getAttribute('href').split('=')[1]));
await index.page.close();
const cases = only.length ? all.filter((c) => only.includes(c)) : all;
const TEXT = '[data-testid="venue-find"] input, .vam-box input';

/** Where the focused box and the main button sit; `ok` only when both are fully between 0 and `h`. */
const keyboardCheck = (page, h) => page.evaluate(({ h, TEXT }) => {
  const box = document.activeElement;
  const typing = !!box?.matches(TEXT);
  const main = document.querySelector('.vam-box .vam-main, .vf-kb .vf-main');
  const at = (e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
  const inside = (r) => r.top >= 0 && r.bottom <= h;
  const input = typing ? at(box) : null;
  const button = main && at(main);
  const font = typing ? parseFloat(getComputedStyle(box).fontSize) : 0;
  return { ok: typing && inside(input) && (!button || inside(button)) && font >= 16, input, button, font };
}, { h, TEXT });
const say = (r) => `input ${r.input ? `${r.input.top}-${r.input.bottom}` : 'NOT FOCUSED'}, button ${r.button ? `${r.button.top}-${r.button.bottom}` : 'none on this step'}, font ${r.font}px, room 0-${KB}`;

let bad = 0;
// A few pages at a time; lines print in the order they finish.
const pool = async (jobs, run) => {
  const left = [...jobs];
  await Promise.all(Array.from({ length: Math.max(2, Math.min(6, availableParallelism())) }, async () => { while (left.length) await run(left.shift()); }));
};
if (pushDown) {
  const { page } = await show('box-postcode', 390, KB);
  await page.addStyleTag({ content: '.vam-box { margin-top: 200px; } .p3-scrim .p3-sheet { max-height: none !important; margin-bottom: -200px; }' });
  const r = await keyboardCheck(page, KB);
  console.log(`push-down box-postcode-kb ${r.ok ? 'PASSED, SO THE CHECK IS BROKEN' : 'FAIL as it should'}: ${say(r)}`);
  if (r.ok) bad++;
  await page.close();
}
const typed = [];
await pool([[390, 844], [320, 640]].flatMap(([w, h]) => cases.map((c) => [c, w, h])), async ([c, w, h]) => {
  const { page, errors } = await show(c, w, h);
  const { spill, cut, main, tight } = await page.evaluate(() => {
    const panels = [document.documentElement, ...document.querySelectorAll('.ev2-sheet-panel, .p3-sheet')];
    const cut = [...document.querySelectorAll('.ev2-sheet-panel *, .p3-sheet *, .va-bento *, [data-testid="venue-facts-tile"] *, [data-testid="top-venue"] *')]
      .filter((e) => !e.matches('input, select, .vam-chips, .leaflet-container') && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')
      .map((e) => e.className);
    // A row label wider than its column runs into the value beside it.
    const tight = [...document.querySelectorAll('.vam-row-l')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `${e.textContent} ${e.scrollWidth}>${e.clientWidth}`);
    // The event page's venue box has a fixed height and hides what does not fit.
    const box = document.querySelector('[data-testid="top-venue"]');
    if (box) for (const e of box.querySelectorAll('div, img')) if (e.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom + 1) tight.push(`venue box: ${e.textContent || 'picture'}`);
    const m = document.querySelector('.p3-sheet .vam-main');
    return { cut, tight, main: m && Math.round(m.getBoundingClientRect().bottom - innerHeight), spill: Math.max(...panels.map((p) => p.scrollWidth - (p === document.documentElement ? innerWidth : p.clientWidth))) };
  });
  if (spill > 0 || cut.length || tight.length || errors.length) bad++;
  console.log(`${w} ${c} spill=${Math.max(spill, 0)} cut=${[...cut, ...tight].join('|') || 0} errors=${errors.join(' | ') || 0}${main > 0 ? ` main button ${main}px below the first screen` : ''}`);
  if (w === 390) {
    if (await page.$(TEXT)) typed.push(c);
    await shot(page, c);
    // Taller than one screen: a second picture shows the end of the page or card.
    const more = await page.evaluate(() => {
      const s = document.querySelector('.p3-sheet, .ev2-sheet-panel') ?? document.scrollingElement;
      const long = s.scrollHeight > s.clientHeight + 1;
      s.scrollTo(0, s.scrollHeight);
      // On the public pages the end is only the footer: show the venue facts instead (clear of the 160px of sticky bars).
      const facts = document.querySelector('[data-testid="venue-facts-tile"], .va-bento-every .va-bento-directions');
      if (facts) s.scrollTo(0, facts.getBoundingClientRect().top + s.scrollTop - 160);
      return long;
    });
    // The public pages are longer than two screens: the whole page as well.
    if (c.startsWith('public-')) await page.screenshot({ path: path.join(here, 'shots', `${c}-page.jpg`), type: 'jpeg', quality: 60, fullPage: true });
    if (more && !c.startsWith('s6-')) { await page.waitForTimeout(500); await shot(page, `${c}-more`); }
  } else if (/^(live|public|s[1235])-/.test(c)) await shot(page, `${c}-320`);
  await page.close();
});
let kbOk = 0;
await pool(typed, async (c) => {
  let ok = true;
  for (const iphone of [false, true]) {
    const { page, errors } = await show(c, 390, iphone ? 844 : KB, iphone);
    // A small box focuses its own field. The find box is tapped, as a person would.
    if (await page.$('.vf-kb input')) await page.tap('.vf-kb input');
    await page.waitForTimeout(200);
    const r = await keyboardCheck(page, KB);
    if (!r.ok || errors.length) ok = false;
    console.log(`${c}-kb ${iphone ? 'iPhone-style' : '390x500'} ${r.ok ? 'ok' : 'FAIL'}: ${say(r)}${errors.length ? ` errors=${errors.join(' | ')}` : ''}`);
    if (!iphone) await shot(page, `${c}-kb`);
    await page.close();
  }
  if (ok) kbOk++; else bad++;
});
console.log(`${cases.length} cases, ${kbOk} of ${typed.length} keyboard cases pass, ${bad} with a problem`);
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
