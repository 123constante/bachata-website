// node build.mjs out && node shots.mjs out: every case at 390 and 320 wide, printed for the machine that asked.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
const page_ = pathToFileURL(path.resolve(process.argv[2], 'page.html')).href;
const browser = await chromium.launch();
for (const width of [390, 320]) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 200)));
  await page.goto(page_);
  for (const [screen, cases] of [['Name step', ['2 letters', '3 letters', 'Too long']], ['Dancers page', ['Today', 'After']]]) {
    await page.getByRole('button', { name: screen, exact: true }).click();
    for (const c of cases) {
      await page.getByRole('button', { name: c, exact: true }).click();
      await page.waitForTimeout(1200);
      console.log('SIZE', width, c, await page.evaluate(() => `wide=${document.documentElement.scrollWidth} tall=${document.documentElement.scrollHeight}`));
      if (width === 390) console.log(`SHOT ${c.replace(/ /g, '-')} ${(await page.screenshot({ type: 'jpeg', quality: 60, fullPage: screen === 'Dancers page' })).toString('base64')}`);
    }
  }
}
await browser.close();
