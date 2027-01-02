// node shots.mjs <outDir>: every case at 390 and 1280, plus any sideways spill at 320.
import { chromium } from '@playwright/test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const out = path.resolve(process.argv[2]);
const b = await chromium.launch();
for (const [w, h] of [[390, 844], [1280, 800], [320, 700]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  for (const k of ['new', 'kept', 'out', 'today']) {
    await p.goto(`${pathToFileURL(path.join(out, 'page.html')).href}?bare=1&case=${k}`);
    await p.waitForTimeout(1500);
    const spill = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log('SHOT', w, k, 'spill', spill, 'errors', errors.length, errors[0] ?? '');
    if (w !== 320) await p.screenshot({ path: path.join(out, `${k}-${w}.png`) });
  }
  await p.close();
}
await b.close();
