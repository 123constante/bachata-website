// node shoot.mjs <outDir>: open page.html at phone sizes, report spills, heading lines, footprints and errors,
// and print the screenshots into the log (SHOT <name> <base64 jpeg>) so they can be read back from the build machine.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const html = path.join(out, 'walk.html');
fs.writeFileSync(html, '<!doctype html><meta charset="utf-8">' + fs.readFileSync(path.join(out, 'page.html'), 'utf8'));
const url = (q) => `${pathToFileURL(html)}?${q}`;
const browser = await chromium.launch();
const shot = async (page, name, full = false) => console.log(`SHOT ${name} ${(await page.screenshot({ type: 'jpeg', quality: 55, fullPage: full })).toString('base64')}`);
const facts = (page) => page.evaluate(() => {
  const lines = (el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; };
  const h1 = document.querySelector('.vl-h1');
  const first = h1.firstChild; const r = document.createRange(); r.selectNode(first);
  // A footprint mark is "alone" when it sits lower than the last word it belongs to.
  const alone = [...document.querySelectorAll('.vl .wl')].filter((w) => { const a = w.getClientRects(); return a.length > 1 && Math.abs(a[0].top - a[a.length - 1].top) > 8; }).length;
  const small = [...document.querySelectorAll('.vl button, .vl a')].filter((b) => { const x = b.getBoundingClientRect(); return x.width > 0 && x.height < 43.5; }).map((b) => `${b.className || b.textContent}:${Math.round(b.getBoundingClientRect().height)}`);
  return { spill: document.documentElement.scrollWidth - innerWidth, h1Top: r.getClientRects().length, h1Lines: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)), h1Font: getComputedStyle(h1).fontSize, font: getComputedStyle(h1).fontFamily.slice(0, 30),
    cards: document.querySelectorAll('.vl-card').length, feet: document.querySelectorAll('.vl .ic').length, feetAlone: alone, small: small.slice(0, 8), header: getComputedStyle(document.documentElement).getPropertyValue('--app-header-h') };
});
for (const [w, h] of [[390, 844], [320, 640]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log(`CASE error ${w}: ${e.message.slice(0, 300)}`));
  page.on('console', (m) => { if (m.type() === 'error') console.log(`CASE console ${w}: ${m.text().slice(0, 300)}`); });
  const open = async (q, wait = 1200) => { await page.goto(url(q)); await page.waitForTimeout(wait); };
  for (const c of ['ok', 'tonight', 'loading', 'failed', 'empty', 'soon', 'city']) {
    await open(`case=${c}`, c === 'ok' ? 5000 : 1200);
    console.log(`CASE ${w} ${c} ${JSON.stringify(await facts(page))}`);
    if (w === 390 || c === 'ok') await shot(page, `${w}-${c}`);
    if (c === 'ok') await shot(page, `${w}-ok-full`, true);
    if (c === 'soon') { await page.getByRole('button', { name: 'Tell us' }).click(); await page.waitForTimeout(900); console.log(`CASE ${w} soon-form ${JSON.stringify(await facts(page))}`); if (w === 390) await shot(page, `${w}-soon-form`, true); }
  }
  await open('case=ok');
  // Scrolled: only the date strip is pinned under the site header.
  await page.evaluate(() => scrollTo(0, 1100)); await page.waitForTimeout(900);
  console.log(`CASE ${w} pinned copies=${await page.locator('.vl-pinned').count()} ${JSON.stringify(await facts(page))}`);
  await shot(page, `${w}-pinned`);
  // A date tapped on the pinned strip.
  await page.locator('.vl-pinned .vl-day').nth(1).click(); await page.waitForTimeout(900); await shot(page, `${w}-pinned-tomorrow`);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Clear' }).click();
  // Area West and Thursday: nothing that day, then "Usually dances Thursdays".
  await page.getByRole('button', { name: 'West London' }).click();
  await page.getByRole('button', { name: /Thursday 31 Dec/ }).first().click(); await page.waitForTimeout(700);
  console.log(`CASE ${w} west-thu ${JSON.stringify(await facts(page))}`);
  await page.evaluate(() => document.querySelector('.vl-chips').scrollIntoView()); await page.evaluate(() => scrollBy(0, -130)); await page.waitForTimeout(500);
  await shot(page, `${w}-west-thu`);
  await page.getByRole('button', { name: 'Clear' }).click(); await page.waitForTimeout(400);
  // Show more, then the quiet venues list, then the end of the page.
  await page.getByRole('button', { name: 'Show more venues' }).click(); await page.waitForTimeout(500);
  await page.getByRole('button', { name: /Quiet venues/ }).click(); await page.waitForTimeout(700);
  console.log(`CASE ${w} quiet-open ${JSON.stringify(await facts(page))}`);
  await page.evaluate(() => document.querySelector('.vl-fold').scrollIntoView()); await page.evaluate(() => scrollBy(0, -200)); await page.waitForTimeout(700);
  await shot(page, `${w}-quiet`);
  await page.evaluate(() => document.querySelector('.vl-about').scrollIntoView()); await page.evaluate(() => scrollBy(0, -300)); await page.waitForTimeout(700);
  await shot(page, `${w}-end`);
  // A venue tap leaves the page.
  await page.locator('.vl-row').first().click(); await page.waitForTimeout(500);
  console.log(`CASE ${w} venue-tap ${await page.getByText(/opens \/venue-entity\//).count()}`);
  await page.close();
}
await browser.close();
console.log('SHOOT DONE');
