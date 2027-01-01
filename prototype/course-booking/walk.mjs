// node walk.mjs <outDir>: open page.html at phone sizes, report spills and errors, print screenshots into the log.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const html = path.join(out, 'walk.html');
fs.writeFileSync(html, fs.readFileSync(path.join(out, 'page.html'), 'utf8'));
const browser = await chromium.launch();
const shot = async (page, name) => console.log(`SHOT ${name} ${(await page.screenshot({ type: 'jpeg', quality: 55 })).toString('base64')}`);
// Sideways spill of the page, and of the full-page price screen when it is open.
const spill = (page) => page.evaluate(() => { const p = document.querySelector('.cb-page .ev2-sheet-panel'); return Math.max(document.documentElement.scrollWidth - innerWidth, p ? p.scrollWidth - p.clientWidth : 0); });
const CASES = ['open', 'running', 'last', 'closed', 'closedone', 'anytime', 'nolink', 'dropin', 'nothing', 'org', 'orgnew', 'orgfilled', 'orgbad', 'orgfail', 'orgdropin', 'orglocked'];
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of CASES) {
    // One page per case: the drawing reads the case once, when it loads.
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => console.log(`CASE error ${w} ${c}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') console.log(`CASE console ${w} ${c} ${m.text().slice(0, 300)}`); });
    await page.goto(`${pathToFileURL(html)}#${c}`);
    await page.waitForTimeout(5000);
    if (c === 'orgbad' || c === 'orgfail') { await page.click('[data-testid=cb-save]'); await page.waitForTimeout(1500); }
    console.log(`CASE ${w} ${c} spill=${await spill(page)} height=${await page.evaluate(() => document.body.scrollHeight)}`);
    await shot(page, `${w}-${c}-top`);
    for (const [i, y] of [[1, h - 120], [2, 2 * (h - 120)]]) {
      await page.evaluate((top) => { const p = document.querySelector('.cb-page .ev2-sheet-panel'); if (p) p.scrollTop = top; else scrollTo(0, top); }, y);
      await page.waitForTimeout(500);
      await shot(page, `${w}-${c}-${i}`);
    }
    await page.close();
  }
}
// The whole journey in one page: the organiser types and saves, then the dancer page shows it.
for (const [w, h] of [[390, 844], [320, 640]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log(`CASE error ${w} journey: ${e.message}`));
  await page.goto(`${pathToFileURL(html)}#org`);
  await page.waitForTimeout(5000);
  await page.click('[data-testid=fact-price] button');
  await page.fill('#cb-course', '72');
  await page.fill('#cb-one', '9.50');
  await page.click('text=Yes, at any class');
  await page.click('[data-testid=v2-sheet-close]');
  await page.click('[data-testid=fact-price] button');
  console.log(`JOURNEY ${w} draft-kept=${await page.inputValue('#cb-course') === '72'}`);
  await page.click('[data-testid=cb-save]');
  await page.waitForTimeout(1200);
  await shot(page, `${w}-journey-after-save`);
  await page.selectOption('select[aria-label="Which case to show"]', 'saved');
  await page.waitForTimeout(3000);
  const text = await page.evaluate(() => document.body.innerText);
  console.log(`JOURNEY ${w} page-shows-saved=${text.includes('£72') && text.includes('£9.50') && text.includes('You can join at any class.')} spill=${await spill(page)}`);
  await shot(page, `${w}-journey-dancer`);
  await page.close();
}
await browser.close();
