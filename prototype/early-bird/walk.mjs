// node walk.mjs <outDir>: Dell only. Shots of the list, the sheet and a refused early-bird price.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();
let failed = 0;
for (const [w, h] of [[390, 844], [320, 640]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => { failed += 1; console.log(`FAIL ${e.message}`); });
  await page.goto(pathToFileURL(path.join(out, 'page.html')).href);
  const shot = async (n) => {
    await page.waitForTimeout(600);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) { failed += 1; console.log(`FAIL sideways ${n} ${w}`); }
    await page.screenshot({ path: path.join(shots, `${n}-${w}.jpg`), type: 'jpeg', quality: 60 });
  };
  await page.getByText('early-bird, full').waitFor();
  await shot('1-list');
  await page.getByText('Full Pass').click();
  await page.locator('#fp-early').scrollIntoViewIfNeeded();
  await shot('2-sheet');
  await page.locator('#fp-early').fill('170');
  await page.getByText('Early-bird must be less than the price.').scrollIntoViewIfNeeded();
  await shot('3-too-high');
  await page.locator('#fp-early').fill('');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Full Pass \u00B7 \u00A3160').waitFor();
  await shot('4-ended');
  await page.close();
}
await browser.close();
console.log(`WALK DONE failed=${failed}`);
process.exit(failed ? 1 : 0);
