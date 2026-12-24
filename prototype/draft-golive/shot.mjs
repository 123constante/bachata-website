// Prototype only: 390x844 pictures of page.html, printed as base64.
import { chromium } from '@playwright/test';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto(new URL('./page.html', import.meta.url).href);
await p.waitForTimeout(800);
const shot = async (name, full) => {
  const png = await p.screenshot({ fullPage: full });
  console.log(`SHOT ${name} ${png.toString('base64')}`);
};
const info = async (name) => console.log(`INFO ${name} ${await p.evaluate(() => `${document.querySelector('[data-testid="golive-btn"]')?.textContent} | ${document.querySelector('[data-testid="golive-reason"]')?.textContent} | red: ${[...document.querySelectorAll('[data-left]')].map((e) => e.dataset.left + '=' + e.textContent).join('; ')} | wide ${document.documentElement.scrollWidth}`)}`);
for (const [i, name] of ['weekly', 'oneoff', 'ready'].entries()) {
  await p.locator('.proto-bar button').nth(i).click();
  await p.waitForTimeout(500);
  await info(name);
  await shot(name, true);
}
await p.locator('[data-testid="golive-btn"]').click();
await p.waitForTimeout(1500);
await info('tapped');
await shot('tapped', false);
console.log('ERRORS ' + JSON.stringify(errors.slice(0, 5)));
await b.close();
