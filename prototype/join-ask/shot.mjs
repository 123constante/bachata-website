// node shot.mjs <page.html>: every design at 390 and 320 wide, on home and classes (plus parties and
// Monday once), with a spill check and page errors. Prints full screenshots and one sheet per width/page.
import { chromium } from '@playwright/test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const N = 10;
const b = await chromium.launch();
const errors = [];
const measure = () => {
  const el = document.querySelector('[data-testid=join-ask]');
  if (!el) return null;
  el.scrollIntoView({ block: 'center' });
  const r = el.getBoundingClientRect();
  let inner = 0;
  let small = 0;
  for (const c of el.querySelectorAll('*')) {
    const q = c.getBoundingClientRect();
    if (q.right > r.right + 1 || q.left < r.left - 1) inner++;
    if ((c.tagName === 'A' || c.tagName === 'BUTTON') && (q.height < 44 || q.width < 40)) small++;
  }
  return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), spill: document.documentElement.scrollWidth - window.innerWidth, inner, small };
};
for (const width of [390, 320]) {
  const p = await b.newPage({ viewport: { width, height: 844 } });
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  await p.goto(pathToFileURL(path.resolve(process.argv[2])).href);
  const pages = width === 390 ? ['home', 'classes', 'parties', 'monday'] : ['home', 'classes'];
  for (const page of pages) {
    await p.click('[data-k=menu]');
    await p.click(`[data-k=${page}]`);
    await p.waitForTimeout(2500);
    const clips = [];
    for (let v = 1; v <= (page === 'home' || page === 'classes' ? N : 1); v++) {
      await p.click('[data-k=menu]');
      await p.click(`[data-k=v${v}]`);
      await p.waitForTimeout(350);
      const info = await p.evaluate(measure);
      console.log('INFO', width, page, v, JSON.stringify(info));
      const name = `${width}-${page}-${String(v).padStart(2, '0')}`;
      await p.evaluate(() => window.scrollTo(0, 0));
      console.log(`SHOT ${name} ${(await p.screenshot({ type: 'jpeg', quality: 60 })).toString('base64')}`);
      if (info) {
        await p.evaluate(measure);
        const again = await p.evaluate(measure);
        const y = Math.max(0, again.top - 14);
        clips.push([v, (await p.screenshot({ type: 'jpeg', quality: 80, clip: { x: 0, y, width, height: Math.min(844 - y, again.h + 28) } })).toString('base64')]);
        await p.evaluate(() => window.scrollTo(0, 0));
      }
    }
    if (clips.length > 1) {
      const s = await b.newPage({ viewport: { width: width * 2 + 30, height: 600 } });
      await s.setContent(`<body style="margin:0;background:#666;font:14px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:${width}px ${width}px;gap:10px;padding:10px">${clips.map(([v, d]) => `<div><div>${v} @ ${width} ${page}</div><img src="data:image/jpeg;base64,${d}" style="display:block;width:${width}px"></div>`).join('')}</div>`);
      console.log(`SHOT sheet-${width}-${page} ${(await s.screenshot({ type: 'jpeg', quality: 80, fullPage: true })).toString('base64')}`);
      await s.close();
    }
  }
  await p.click('[data-k=menu]');
  await p.waitForTimeout(300);
  console.log(`SHOT ${width}-menu ${(await p.screenshot({ type: 'jpeg', quality: 60 })).toString('base64')}`);
  await p.close();
}
console.log('ERRORS', JSON.stringify([...new Set(errors)].slice(0, 5)));
await b.close();
