// node shots.mjs <outDir>: builds, then every case at 390 and 320 wide, printed for the machine that asked.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
execFileSync('node', [path.join(import.meta.dirname, 'build.mjs'), process.argv[2]], { stdio: 'inherit' });
const url = pathToFileURL(path.resolve(process.argv[2], 'page.html')).href;
const browser = await chromium.launch();
let spills = 0;
for (const width of [390, 320]) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 200)));
  await page.goto(`${url}?shot`);
  const cases = await page.evaluate(() => window.__cases);
  for (const c of cases) {
    await page.goto(`${url}?shot&case=${c}`);
    await page.waitForTimeout(1500);
    // Anything wider than the screen, or poking out of it, is a spill.
    const size = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const out = [...document.querySelectorAll('#root *')].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > w + 1 && !el.closest('.cm-car') && getComputedStyle(el).position !== 'fixed';
      }).length;
      return { wide: document.documentElement.scrollWidth, tall: document.documentElement.scrollHeight, out };
    });
    if (size.wide > width) spills += 1;
    console.log('SIZE', width, c, `wide=${size.wide} tall=${size.tall} out=${size.out}`);
    const full = c.startsWith('list-') || c === 'back-list' || c === 'back-done';
    console.log(`SHOT ${width}-${c} ${(await page.screenshot({ type: 'jpeg', quality: 60, fullPage: full && width === 390 })).toString('base64')}`);
  }
  await page.close();
}
await browser.close();
console.log(spills ? `SPILLS ${spills}` : 'NO SPILLS');
process.exit(spills ? 1 : 0);
