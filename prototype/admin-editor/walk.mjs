// node walk.mjs <outDir>: Dell only. Walks every case of every screens/<group>/cases.json at 390x844 and 320x640.
// Per case (all optional): "taps" = steps in order. A string is a selector; a plain word (no CSS/text prefix) is
// clicked as text=<word>. An object {"type":[selector,text]} types text into a field.
// "shows" = words that must be on screen. "gone" = words that must NOT be on screen (a saved or hidden thing).
// Screenshots go to <outDir>/shots/ as jpeg files (the log only names them, so it stays readable).
// Last line: "WALK DONE cases=<case runs> failed=<n>" (one run = one case at one width).
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const html = path.join(out, 'page.html');
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const here = import.meta.dirname;
const groupsDir = path.join(here, 'screens');
const cases = fs.readdirSync(groupsDir)
  .map((g) => path.join(groupsDir, g, 'cases.json'))
  .filter((f) => fs.existsSync(f))
  .flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).map((c) => ({ ...c, file: path.relative(here, f) })));

// A plain word is a visible text label; anything with a selector prefix or CSS syntax is passed through as is.
const SELECTOR = /^(text=|css=|role=|xpath=|\[|#|\.)|^(button|a|input|select|div|span|label|li)(\[|\.|#|\s|$)|>>/;
const toSelector = (t) => (SELECTOR.test(t) ? t : `text=${t}`);

const browser = await chromium.launch();
let failed = 0;
let runs = 0;
const fail = (msg) => { failed += 1; console.log(`FAIL ${msg}`); };
const shot = async (page, name) => {
  const file = path.join(shots, `${name}.jpg`);
  fs.writeFileSync(file, await page.screenshot({ type: 'jpeg', quality: 55 }));
  console.log(`SHOT ${file}`);
};
// The page and every open sheet: a sheet is fixed on top, so the page width alone does not see it.
const spill = (page) => page.evaluate(() => Math.max(
  document.documentElement.scrollWidth - innerWidth,
  ...[...document.querySelectorAll('.ev2-sheet-panel')].map((p) => p.scrollWidth - p.clientWidth),
));

let pickerChecked = false;
for (const [w, h] of [[1280, 800], [390, 844], [320, 640]]) {
  for (const c of cases) {
    runs += 1;
    const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900 });
    page.on('pageerror', (e) => fail(`page error ${w} ${c.id}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') console.log(`CONSOLE ${w} ${c.id} ${m.text().slice(0, 300)}`); });
    try {
      // One page per case: the drawing reads the case from the hash once, when it loads.
      await page.goto(`${pathToFileURL(html).href}#${encodeURIComponent(c.id)}`);
      await page.waitForTimeout(1500);
      if (!pickerChecked) {
        // The picker must list exactly the ids in the cases.json files, or a case is silently not walked.
        const picker = await page.$$eval('select[aria-label="Which case to show"] option', (os) => os.map((o) => o.value));
        const want = cases.map((x) => x.id);
        const extra = picker.filter((id) => !want.includes(id));
        const missing = want.filter((id) => !picker.includes(id));
        console.log(`PICKER ${picker.length} options, ${want.length} cases; extra=[${extra}] missing=[${missing}]`);
        if (extra.length || missing.length) fail('picker ids do not match cases.json');
        pickerChecked = true;
      }
      for (const step of c.taps ?? []) {
        if (step && typeof step === 'object' && step.type) {
          const [sel, text] = step.type;
          try { await page.fill(toSelector(sel), text, { timeout: 3000 }); await page.waitForTimeout(300); } catch (e) { fail(`TYPE ${w} ${c.id} ${sel}: ${e.message.split('\n')[0]}`); }
          continue;
        }
        const sel = toSelector(step);
        try { await page.click(sel, { timeout: 3000 }); await page.waitForTimeout(400); } catch (e) { fail(`TAP ${w} ${c.id} ${step}: ${e.message.split('\n')[0]}`); }
      }
      await page.waitForTimeout(1500);
      const sp = await spill(page);
      if (sp > 0) fail(`spill ${w} ${c.id}: ${sp}px sideways`);
      console.log(`CASE ${w} ${c.id} [${c.file}] spill=${sp} height=${await page.evaluate(() => document.body.scrollHeight)}`);
      const text = await page.evaluate(() => document.body.innerText);
      if (c.id === 'admin-ended') console.log('TEXT ' + w + ' ' + text.replace(/\n+/g, ' | ').slice(0, 600));
      for (const word of c.shows ?? []) {
        const ok = text.includes(word);
        console.log(`SHOWS ${w} ${c.id} ${ok ? 'found' : 'MISSING'}: ${word}`);
        if (!ok) fail(`missing ${w} ${c.id}: ${word}`);
      }
      for (const word of c.gone ?? []) {
        const there = text.includes(word);
        console.log(`GONE ${w} ${c.id} ${there ? 'PRESENT' : 'absent'}: ${word}`);
        if (there) fail(`still shown ${w} ${c.id}: ${word}`);
      }
      await shot(page, `${w}-${c.as ?? c.id}-top`);
      for (const [i, y] of [[1, h - 120], [2, 2 * (h - 120)]]) {
        // With a sheet open, scroll the top sheet (the page behind does not move it).
        await page.evaluate((top) => {
          const sheet = [...document.querySelectorAll('.ev2-sheet-panel')].pop();
          if (sheet) sheet.scrollTop = top; else scrollTo(0, top);
        }, y);
        await page.waitForTimeout(500);
        await shot(page, `${w}-${c.as ?? c.id}-${i}`);
      }
    } catch (e) {
      fail(`case crashed ${w} ${c.id}: ${e.message.split('\n')[0]}`);
    } finally {
      await page.close();
    }
  }
}
await browser.close();
console.log(`WALK DONE cases=${runs} failed=${failed}`);
