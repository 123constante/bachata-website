// node shot.mjs <page.html>: 390x844 screenshots of each page in both looks, plus page errors.
import { chromium } from '@playwright/test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
await p.goto(pathToFileURL(path.resolve(process.argv[2])).href);
for (const look of ['bar', 'card']) {
  for (const page of ['home', 'classes', 'parties', 'monday']) {
    await p.click('[data-k=menu]');
    await p.click(`[data-k=${look}]`);
    await p.click(`[data-k=${page}]`);
    await p.waitForTimeout(2500);
    const info = await p.evaluate(() => {
      const el = document.querySelector('[data-testid=join-ask]');
      const r = el?.getBoundingClientRect();
      return { join: r ? [Math.round(r.top), Math.round(r.height)] : null, wide: document.documentElement.scrollWidth };
    });
    console.log('INFO', look, page, JSON.stringify(info));
    console.log(`SHOT ${look}-${page} ${(await p.screenshot({ type: 'jpeg', quality: 60 })).toString('base64')}`);
  }
}
console.log('ERRORS', JSON.stringify([...new Set(errors)].slice(0, 5)));
await b.close();
