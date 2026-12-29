// node prototype/courses-r2-labels/walk.mjs <outDir>: laptop only. Every case, Today and New, at 390x844; sideways check at 320.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const url = pathToFileURL(path.join(out, 'page.html')).href;
const browser = await chromium.launch();
let failed = 0;
const fail = (m) => { failed += 1; console.log(`FAIL ${m}`); };
const probe = await browser.newPage();
await probe.goto(url);
await probe.waitForSelector('select[aria-label="Which case to show"]');
const cases = await probe.$$eval('select[aria-label="Which case to show"] option', (os) => os.map((o) => ({ id: o.value, label: o.textContent })));
await probe.close();
const made = [];
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of cases) {
    let tops = [0];
    for (const mode of ['new', 'today']) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, locale: 'en-GB', timezoneId: 'Europe/London', isMobile: true, hasTouch: true });
      page.on('pageerror', (e) => fail(`page error ${w} ${c.id} ${mode}: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') console.log(`CONSOLE ${w} ${c.id} ${m.text().slice(0, 200)}`); });
      await page.goto(`${url}#${c.id}/${mode}`);
      await page.addStyleTag({ content: '[data-picker] { display: none !important }' });
      await page.waitForTimeout(1800);
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
      await page.waitForTimeout(300);
      if (mode === 'new') {
        const info = await page.evaluate(() => ({
          rows: [...document.querySelectorAll('[data-rowlines], .rpop, iframe')].map((e) => Math.round(e.getBoundingClientRect().top + scrollY)),
          max: document.documentElement.scrollHeight - innerHeight,
        }));
        // One picture per screenful of rows, at most three.
        tops = [];
        for (const r of info.rows.sort((a, b) => a - b)) {
          const t = Math.max(0, Math.min(info.max, r - 220));
          if (!tops.length || r > tops[tops.length - 1] + h - 160) tops.push(t);
          if (tops.length === 3) break;
        }
        if (!tops.length) { tops = [0]; if (!c.id.startsWith('share')) fail(`no lines on ${w} ${c.id}`); }
      }
      const sp = await page.evaluate(() => Math.max(
        document.documentElement.scrollWidth - innerWidth,
        ...[...document.querySelectorAll('[data-rowlines]')].map((e) => Math.ceil(e.getBoundingClientRect().right - innerWidth)),
        ...[...document.querySelectorAll('iframe')].map((f) => f.contentDocument.documentElement.scrollWidth - f.clientWidth),
      ));
      if (sp > 0) fail(`spill ${w} ${c.id} ${mode}: ${sp}px`);
      console.log(`CASE ${w} ${c.id} ${mode} spill=${sp}`);
      if (w === 390) {
        for (let i = 0; i < tops.length; i += 1) {
          await page.evaluate((t) => scrollTo(0, t), tops[i]);
          await page.waitForTimeout(500);
          const jpg = await page.screenshot({ type: 'jpeg', quality: 70 });
          const name = `${c.id}-${mode}-${i + 1}`;
          made.push({ name, label: `${c.label} - ${mode === 'new' ? 'NEW' : 'today'} ${i + 1}`, c: c.id, i, mode, jpg: jpg.toString('base64') });
          console.log(`SHOT ${name} ${jpg.toString('base64')}`);
        }
      }
      await page.close();
    }
  }
}
// Contact sheet: each pair side by side, Today then New, two pairs across.
made.sort((a, b) => cases.findIndex((c) => c.id === a.c) - cases.findIndex((c) => c.id === b.c) || a.i - b.i || (a.mode === 'today' ? -1 : 1));
const sheet = await browser.newPage({ viewport: { width: 1340, height: 900 } });
await sheet.setContent(`<body style="margin:0;background:#ddd;font:700 14px sans-serif;display:grid;grid-template-columns:repeat(4,325px);gap:8px;padding:8px">${made.map((m) => `<div><div style="padding:4px 0;color:#111">${m.label}</div><img style="width:325px;display:block;border:2px solid ${m.mode === 'new' ? '#e08a00' : '#777'};box-sizing:border-box" src="data:image/jpeg;base64,${m.jpg}"></div>`).join('')}</body>`);
const png = await sheet.screenshot({ type: 'jpeg', quality: 70, fullPage: true });
console.log(`SHOT contact-sheet ${png.toString('base64')}`);
await browser.close();
console.log(`WALK DONE cases=${cases.length} failed=${failed}`);
