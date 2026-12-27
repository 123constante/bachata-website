// node walk.mjs <outDir>: open every case at phone sizes, report sideways spill and page errors, save a picture per case in shots/.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const page_ = pathToFileURL(path.join(path.resolve(process.argv[2]), 'page.html')).href;
const shots = path.join(import.meta.dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });
const CASES = ['index', 'ticket-email', 'ticket-code', 'invite-email', 'invite-code', 'claim-confirm', 'claim-confirm-no-name', 'claim-working'];
const READY = {
  'ticket-email': '[data-testid="auth-consent"]', 'ticket-code': '[data-testid="auth-consent"]',
  'invite-email': '[data-testid="auth-consent"]', 'invite-code': '[data-testid="auth-consent"]',
  'claim-confirm': '[data-screen^="confirm"]', 'claim-confirm-no-name': '[data-screen^="confirm"]', 'claim-working': '[data-screen^="wait"]',
};
const browser = await chromium.launch();
let bad = 0;
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of CASES) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^https?:/, (r) => r.abort());
    await page.goto(c === 'index' ? page_ : `${page_}?case=${c}`);
    if (READY[c]) await page.locator(READY[c]).first().waitFor({ timeout: 8000 }).catch(() => errors.push(`never showed ${READY[c]}`));
    await page.waitForTimeout(900);
    // The page, and any fixed layer over it, must not scroll or stick out sideways.
    const spill = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth,
      ...[...document.querySelectorAll('[data-testid="ticket-picker-b1"] *, .p3-ob-main, .p3-ob-foot button, [data-testid="signin-panel"] *, [data-testid="auth-consent"]')].map((e) => Math.ceil(e.getBoundingClientRect().right - innerWidth))));
    console.log(`${w} ${c} spill=${Math.max(0, spill)} errors=${errors.length ? errors.join(' | ') : 'none'}`);
    if (spill > 0 || errors.length) bad += 1;
    await page.screenshot({ path: path.join(shots, `${w}-${c}.jpg`), type: 'jpeg', quality: 70 });
    await page.close();
  }
}
await browser.close();
process.exit(bad ? 1 : 0);
