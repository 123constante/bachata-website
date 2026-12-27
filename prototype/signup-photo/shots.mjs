// Prototype only. Screenshots the drawing at both phone sizes and says whether the main button is on screen.
import { chromium } from '@playwright/test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const page = pathToFileURL(fileURLToPath(new URL('./page.html', import.meta.url))).href;
const out = fileURLToPath(new URL('./shots.jpg', import.meta.url));
const browser = await chromium.launch();
const shots = [];
for (const [w, h] of [[390, 844], [320, 568]]) {
  for (const state of ['start', 'replace', 'adjust', 'ok', 'savefail', 'turned']) {
    const tab = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    await tab.goto(`${page}#step/${state}/bare`);
    // The made-up save only fails after the check, upload and save waits.
    await tab.waitForTimeout(state === 'savefail' ? 12000 : 3500);
    const facts = await tab.evaluate(() => {
      const main = document.querySelector('.poster-signup-go');
      const box = main?.getBoundingClientRect();
      return { main: main?.textContent, top: box && Math.round(box.top), bottom: box && Math.round(box.bottom), wide: document.documentElement.scrollWidth, tall: document.documentElement.scrollHeight };
    });
    console.log(`FACT ${w}x${h} ${state} ${JSON.stringify(facts)}${errors.length ? ' ERR ' + errors[0].slice(0, 150) : ''}`);
    shots.push({ w, h, state, data: (await tab.screenshot({ type: 'jpeg', quality: 60 })).toString('base64') });
    await tab.close();
  }
}
const sheet = await browser.newPage({ viewport: { width: 2400, height: 1500 } });
const row = (w) => shots.filter((s) => s.w === w).map((s) => `<figure style="margin:0 6px 6px 0;display:inline-block;vertical-align:top"><img src="data:image/jpeg;base64,${s.data}" width="${s.w}" style="border:2px solid #000"><figcaption>${s.state} ${s.w}x${s.h}</figcaption></figure>`).join('');
await sheet.setContent(`<body style="margin:0;background:#999;white-space:nowrap;font:14px sans-serif">${row(390)}<br>${row(320)}</body>`);
await sheet.screenshot({ path: out, type: 'jpeg', quality: 70, fullPage: true });
await browser.close();
