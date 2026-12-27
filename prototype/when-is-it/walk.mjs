// node walk.mjs <outDir>: Dell only. Walks every case of every screens/<group>/cases.json at 390x844 and 320x640.
// Prints: picker check (picker ids vs cases.json ids), per case spill, height, page errors, taps, shows, and jpeg
// screenshots (top + two scrolls). Optional per case: "taps" (selectors clicked in order) and "shows" (words that must be on screen).
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const html = path.join(out, 'page.html');
const here = import.meta.dirname;
const groupsDir = path.join(here, 'screens');
const cases = fs.readdirSync(groupsDir)
  .map((g) => path.join(groupsDir, g, 'cases.json'))
  .filter((f) => fs.existsSync(f))
  .flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).map((c) => ({ ...c, file: path.relative(here, f) })));

const browser = await chromium.launch();
const shot = async (page, name) => console.log(`SHOT ${name} ${(await page.screenshot({ type: 'jpeg', quality: 55 })).toString('base64')}`);
const spill = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

let pickerChecked = false;
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of cases) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => console.log(`CASE error ${w} ${c.id}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') console.log(`CASE console ${w} ${c.id} ${m.text().slice(0, 300)}`); });
    // One page per case: the drawing reads the case from the hash once, when it loads.
    await page.goto(`${pathToFileURL(html).href}#${encodeURIComponent(c.id)}`);
    await page.waitForTimeout(5000);
    if (!pickerChecked) {
      // The picker must list exactly the ids in the cases.json files, or a case is silently not walked.
      const picker = await page.$$eval('select[aria-label="Which case to show"] option', (os) => os.map((o) => o.value));
      const want = cases.map((x) => x.id);
      const extra = picker.filter((id) => !want.includes(id));
      const missing = want.filter((id) => !picker.includes(id));
      console.log(`PICKER ${picker.length} options, ${want.length} cases; extra=[${extra}] missing=[${missing}]`);
      pickerChecked = true;
    }
    for (const sel of c.taps ?? []) {
      try { await page.click(sel, { timeout: 3000 }); await page.waitForTimeout(400); } catch (e) { console.log(`TAP FAIL ${w} ${c.id} ${sel}: ${e.message.split('\n')[0]}`); }
    }
    if (c.taps?.length) await page.waitForTimeout(800);
    console.log(`CASE ${w} ${c.id} [${c.file}] spill=${await spill(page)} height=${await page.evaluate(() => document.body.scrollHeight)}`);
    const text = await page.evaluate(() => document.body.innerText);
    for (const word of c.shows ?? []) console.log(`SHOWS ${w} ${c.id} ${text.includes(word) ? 'found' : 'MISSING'}: ${word}`);
    await shot(page, `${w}-${c.id}-top`);
    for (const [i, y] of [[1, h - 120], [2, 2 * (h - 120)]]) {
      await page.evaluate((top) => scrollTo(0, top), y);
      await page.waitForTimeout(500);
      await shot(page, `${w}-${c.id}-${i}`);
    }
    await page.close();
  }
}
await browser.close();
