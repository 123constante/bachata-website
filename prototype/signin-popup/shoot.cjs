// Prototype only: one 390x844 shot per case of page.html, plus sideways-spill checks at 390 and 320.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('@playwright/test');

const shots = path.join(__dirname, 'page.shots');
const url = pathToFileURL(path.join(__dirname, 'page.html')).href;

(async () => {
  fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  const checks = [];
  for (const width of [390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(url);
    await page.waitForSelector('#kinds button');
    const keys = await page.$$eval('#kinds button', (b) => b.map((x) => x.dataset.k));
    await page.addStyleTag({ content: '#kinds{display:none!important}' });
    for (const k of keys) {
      await page.evaluate((key) => document.querySelector(`#kinds button[data-k="${key}"]`).click(), k);
      await page.waitForTimeout(k === 'finishing' ? 300 : 1500);
      await page.evaluate(() => document.querySelector('[data-testid="rsvp-block"]')?.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(200);
      const spill = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const dialog = await page.evaluate(() => {
        const d = document.querySelector('[role="dialog"]');
        return d ? { spill: d.scrollWidth - d.clientWidth, text: d.innerText.replace(/\s+/g, ' ').slice(0, 200) } : null;
      });
      if (width === 390) await page.screenshot({ path: path.join(shots, `${k}.png`) });
      checks.push({ width, k, spill, dialog, errors: errors.splice(0) });
    }
    // The real taps, start to end: "I'm going", email, code, back on the event as going.
    await page.evaluate(() => document.querySelector('#kinds button[data-k="page"]').click());
    try {
      await page.click('[data-testid="rsvp-going"]', { timeout: 5000 });
      await page.fill('input[type="email"]', 'maria.gonzalez@example.com', { timeout: 5000 });
      await page.click('[role="dialog"] button[type="submit"]', { timeout: 5000 });
      await page.locator('input[aria-label="Digit 1"]').fill('12345678', { timeout: 5000 });
      await page.waitForSelector('[data-testid="rsvp-done"]', { timeout: 8000 });
      console.log(`CHECK tap ${width} ok`);
    } catch (e) {
      console.log(`CHECK tap ${width} FAILED ${String(e).split('\n')[0]}`);
    }
    await page.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(__dirname, 'page.checks.json'), JSON.stringify(checks, null, 1));
  for (const c of checks) {
    if (c.spill > 0 || (c.dialog && c.dialog.spill > 0) || c.errors.length) console.log('CHECK', JSON.stringify(c));
  }
  console.log(`${checks.length} cases checked`);
})().catch((e) => { console.error(e); process.exit(1); });
