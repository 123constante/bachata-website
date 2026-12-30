// node walk.mjs <outDir>: Dell only. Walks every case of every screens/<group>/cases.json at 390x844 and 320x640.
// Per case (all optional): "taps" = steps in order. A string is a selector; a plain word (no CSS/text prefix) is
// clicked as text=<word>. An object {"type":[selector,text]} types text into a field; {"file":selector} picks a made-up photo.
// "shows" = words that must be on screen. "gone" = words that must NOT be on screen (a saved or hidden thing).
// "focus" = selector of the field that must hold the cursor, whole on screen and clear of the bar at the bottom.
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
const SELECTOR = /^(text=|css=|role=|xpath=|\[|#|\.)|^(button|a|input|select|div|span|label|li)(\[|\.|#|:|\s|$)|>>/;
const toSelector = (t) => (SELECTOR.test(t) ? t : `text=${t}`);

const browser = await chromium.launch();
let failed = 0;
let runs = 0;
const fail = (msg) => { failed += 1; console.log(`FAIL ${msg}`); };
const shot = async (page, name) => {
  const file = path.join(shots, `${name}.jpg`);
  const jpg = await page.screenshot({ type: 'jpeg', quality: 60 });
  fs.writeFileSync(file, jpg);
  // Printed so the pictures can be read back from the build machine's log.
  console.log(`SHOT ${name} ${jpg.toString('base64')}`);
};
// The page and every open sheet: a sheet is fixed on top, so the page width alone does not see it.
const spill = (page) => page.evaluate(() => Math.max(
  document.documentElement.scrollWidth - innerWidth,
  ...[...document.querySelectorAll('.p3-frame, .p3-main, .ev2-page, .cm-look-in, .cm-look-bar')].map((p) => p.scrollWidth - p.clientWidth),
  // A row can be cut off without the page growing: no control may end past the edge.
  ...[...document.querySelectorAll('.p3-frame button, .p3-frame input, .p3-frame select, .cm-look-top button, .cm-look-bar button')].map((b) => Math.floor(b.getBoundingClientRect().right - innerWidth)),
  ...[...document.querySelectorAll('.ev2-sheet-panel')].map((p) => p.scrollWidth - p.clientWidth),
));

let pickerChecked = false;
const jobs = [[390, 844], [320, 640]].flatMap(([w, h]) => cases.map((c) => ({ w, h, c })));
// Four pages at a time: one by one the walk is longer than the build machine allows.
await Promise.all([0, 1, 2, 3].map(async () => {
  while (jobs.length) {
    const { w, h, c } = jobs.shift();
    runs += 1;
    const page = await browser.newPage({ viewport: { width: w, height: h }, locale: 'en-GB', isMobile: w < 900, hasTouch: w < 900 });
    page.on('pageerror', (e) => fail(`page error ${w} ${c.as ?? c.id}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/WebSocket/.test(m.text())) console.log(`CONSOLE ${w} ${c.as ?? c.id} ${m.text().slice(0, 300)}`); });
    try {
      // One page per case: the drawing reads the case from the hash once, when it loads.
      await page.goto(`${pathToFileURL(html).href}#${encodeURIComponent(c.id)}`);
      await page.addStyleTag({ content: 'select[aria-label="Which case to show"] { display: none !important }' });
      await page.waitForTimeout(1200);
      if (!pickerChecked) {
        pickerChecked = true;
        // The picker must list exactly the ids in the cases.json files, or a case is silently not walked.
        const picker = await page.$$eval('select[aria-label="Which case to show"] option', (os) => os.map((o) => o.value));
        const want = [...new Set(cases.map((x) => x.id))];
        const extra = picker.filter((id) => !want.includes(id));
        const missing = want.filter((id) => !picker.includes(id));
        console.log(`PICKER ${picker.length} options, ${want.length} cases; extra=[${extra}] missing=[${missing}]`);
        if (extra.length || missing.length) fail('picker ids do not match cases.json');
      }
      for (const step of c.taps ?? []) {
        if (step && typeof step === 'object' && step.file) {
          try { await page.setInputFiles(step.file, { name: 'flyer.png', mimeType: 'image/png', buffer: Buffer.from('made-up') }); await page.waitForTimeout(2500); } catch (e) { fail(`FILE ${w} ${c.as ?? c.id} ${step.file}: ${e.message.split('\n')[0]}`); }
          continue;
        }
        if (step && typeof step === 'object' && step.type) {
          const sel = step.type[0];
          // '@FIRST' = a day 20 days from now, so the walk never types an old date.
          const text = step.type[1] === '@FIRSTNEXT' ? new Date(Date.now() + 45 * 864e5).toISOString().slice(0, 10) : step.type[1] === '@FIRST' ? new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10) : step.type[1];
          try { await page.fill(toSelector(sel), text, { timeout: 3000 }); await page.waitForTimeout(300); } catch (e) { fail(`TYPE ${w} ${c.as ?? c.id} ${sel}: ${e.message.split('\n')[0]}`); }
          continue;
        }
        const sel = toSelector(step);
        try { await page.click(sel, { timeout: 3000 }); await page.waitForTimeout(900); } catch (e) { fail(`TAP ${w} ${c.as ?? c.id} ${step}: ${e.message.split('\n')[0]}`); }
      }
      await page.waitForTimeout(1500);
      const sp = await spill(page);
      if (sp > 0) fail(`spill ${w} ${c.as ?? c.id}: ${sp}px sideways`);
      console.log(`CASE ${w} ${c.as ?? c.id} [${c.file}] spill=${sp} `);
      // A create screen lies over the whole site: read only that screen and the sheets on it.
      const text = await page.evaluate(() => {
        const look = document.querySelector('.cm-look');
        if (look) return look.innerText;
        const over = [...document.querySelectorAll('.p3-frame, .p3-portal, .pm-picker, .ev2-sheet-panel')];
        return over.length ? over.filter((el) => !over.some((o) => o !== el && o.contains(el))).map((el) => el.innerText).join('\n') : document.body.innerText;
      });
      for (const word of c.shows ?? []) {
        const ok = text.includes(word);
        console.log(`SHOWS ${w} ${c.as ?? c.id} ${ok ? 'found' : 'MISSING'}: ${word}`);
        if (!ok) fail(`missing ${w} ${c.as ?? c.id}: ${word}`);
      }
      for (const word of c.gone ?? []) {
        const there = text.includes(word);
        console.log(`GONE ${w} ${c.as ?? c.id} ${there ? 'PRESENT' : 'absent'}: ${word}`);
        if (there) fail(`still shown ${w} ${c.as ?? c.id}: ${word}`);
      }
      if (c.focus) {
        const at = await page.evaluate((sel) => {
          const el = document.querySelector(sel);
          const on = document.activeElement;
          if (!el || !(el === on || el.contains(on))) return `cursor is in ${on?.id || on?.tagName}`;
          const b = (on.closest('.nb-add') ?? on).getBoundingClientRect();
          const floor = document.querySelector('.p3-tray')?.getBoundingClientRect().top ?? innerHeight;
          return b.top >= 0 && b.bottom <= floor ? 'ok' : `off screen: ${Math.round(b.top)} to ${Math.round(b.bottom)}, bar at ${Math.round(floor)}`;
        }, c.focus);
        console.log(`FOCUS ${w} ${c.as ?? c.id} ${c.focus} ${at}`);
        if (at !== 'ok') fail(`focus ${w} ${c.as ?? c.id} ${c.focus}: ${at}`);
      }
      await shot(page, `${w}-${c.as ?? c.id}-top`);
      // The rest of a long page, one phone screen at a time (390 only: 320 is the sideways check).
      const tall = await page.evaluate(() => {
        const box = document.querySelector('.cm-look-in') ?? [...document.querySelectorAll('.p3-frame, .p3-frame *')].find((el) => el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY));
        window.__scroller = box ?? document.scrollingElement;
        return document.querySelector('.p3-frame') && !box ? 0 : window.__scroller.scrollHeight;
      });
      for (let i = 1; w === 390 && i <= (c.pages ?? 1) && i * (h - 220) < tall - 220; i += 1) {
        await page.evaluate((top) => window.__scroller.scrollTo(0, top), i * (h - 220));
        await page.waitForTimeout(400);
        await shot(page, `${w}-${c.as ?? c.id}-${i}`);
      }
    } catch (e) {
      fail(`case crashed ${w} ${c.as ?? c.id}: ${e.message.split('\n')[0]}`);
    } finally {
      await page.close();
    }
  }
}));
await browser.close();
console.log(`WALK DONE cases=${runs} failed=${failed}`);
