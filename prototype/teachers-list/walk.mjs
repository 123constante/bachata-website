// node walk.mjs <outDir>: open page.html at phone sizes, report spills and errors, print screenshots into the log.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const html = path.join(out, 'walk.html');
fs.writeFileSync(html, '<!doctype html><meta charset="utf-8">' + fs.readFileSync(path.join(out, 'page.html'), 'utf8'));
const browser = await chromium.launch();
const errors = [];
const shot = async (page, name) => console.log(`SHOT ${name} ${(await page.screenshot({ type: 'jpeg', quality: 55 })).toString('base64')}`);
for (const [w, h] of [[390, 844], [320, 640]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log(`CASE error ${w}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') console.log(`CASE console ${m.text().slice(0, 300)}`); });
  for (const c of ['ok', 'loading', 'failed', 'notlive', 'empty', 'othererr']) {
    await page.goto(`${pathToFileURL(html)}?case=${c}`);
    await page.waitForTimeout(c === 'ok' ? 6000 : 900);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(`CASE ${w} ${c} spill=${spill} cards=${await page.locator('.cm-grid .cm-card').count()}`);
    if (w === 390 || c === 'ok') await shot(page, `${w}-${c}`);
    if (c !== 'ok') continue;
    await page.mouse.wheel(0, 900); await page.waitForTimeout(900); await shot(page, `${w}-scrolled`);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(700); await shot(page, `${w}-end`);
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(700);
    await page.getByRole('button', { name: 'Search by name' }).click(); await page.locator('#q').fill('mar'); await page.waitForTimeout(700); await shot(page, `${w}-search`);
    await page.locator('.sb-done').click(); await page.getByRole('button', { name: 'Clear search' }).click();
    await page.getByRole('button', { name: /Dance style/ }).click(); await page.waitForTimeout(600); await shot(page, `${w}-styles`);
    await page.getByRole('button', { name: 'Footwork' }).click(); await page.waitForTimeout(700); await shot(page, `${w}-picked`);
    console.log(`CASE ${w} picked spill=${await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)} cards=${await page.locator('.cm-grid .cm-card').count()}`);
    await page.getByRole('button', { name: 'Clear style' }).click();
    await page.getByRole('button', { name: /Change city/ }).click(); await page.waitForTimeout(600); await shot(page, `${w}-city`);
    await page.getByRole('button', { name: 'Birmingham' }).click(); await page.waitForTimeout(3500); await shot(page, `${w}-birmingham`);
  }
  await page.close();
}
await browser.close();
console.log('ERRORS ' + JSON.stringify(errors));
