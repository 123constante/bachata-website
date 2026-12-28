// node shoot.mjs <page.html> <outDir>: screenshots of every screen and main situation at 390x844
// and 320 wide, plus the tappable journeys. Fails on a console error or a sideways spill.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [page0, outDir] = [path.resolve(process.argv[2]), path.resolve(process.argv[3])];
fs.mkdirSync(outDir, { recursive: true });
const SHOTS = {
  dancer: ['dancerOnly', 'teacher', 'all4', 'loading', 'error', 'signedOut'],
  home: ['many', 'one', 'empty', 'hidden', 'new', 'max', 'nopage', 'slow', 'lineupError', 'detailsError', 'loading', 'error', 'signedOut', 'noProfile', 'notAdded', 'saidNo'],
  details: ['most', 'none', 'fromDancer', 'one', 'twenty', 'full', 'saveFail', 'oldBoxes', 'returnTo', 'loading', 'error', 'signedOut', 'noProfile'],
  areas: ['teacher', 'dancerOnly', 'all4', 'saidNo', 'loading', 'error', 'signedOut', 'noProfile'],
};
const problems = [];
const browser = await chromium.launch();
for (const width of [390, 320]) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const asked = [];
  let lookNow = 'pale';
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${width} console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`${width} pageerror: ${e.message}`));
  page.on('request', (r) => { if (/^https?:/.test(r.url())) asked.push(r.url()); });
  await page.goto(pathToFileURL(page0).href);
  await page.waitForSelector('#stage');
  const check = async (name) => {
    const spill = await page.evaluate(() => {
      const w = window.innerWidth;
      const bad = [...document.querySelectorAll('.th-col *, .th-bar *, .th-sheet *')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > w + 0.5 || r.left < -0.5); });
      return { doc: document.documentElement.scrollWidth, w, bad: bad.slice(0, 3).map((el) => `${el.tagName}.${String(el.className).slice(0, 40)}`) };
    });
    if (spill.doc > spill.w || spill.bad.length) problems.push(`${width} spill ${name}: doc ${spill.doc} > ${spill.w} ${spill.bad.join(' | ')}`);
    const low = await page.evaluate(() => {
      const rgba = (c) => { const m = (c.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number); return [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; };
      const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3])).concat(1);
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
      const backOf = (el) => { const layers = []; for (let n = el; n; n = n.parentElement) { const b = rgba(getComputedStyle(n).backgroundColor); if (b[3] > 0) { layers.push(b); if (b[3] === 1) break; } } let base = [255, 255, 255, 1]; for (const l of layers.reverse()) base = over(l, base); return base; };
      const out = new Set();
      for (const el of document.querySelectorAll('#stage .th-bar *, #stage .th-col *, .th-sheet *, .th-toast *')) {
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const box = el.getBoundingClientRect(); if (!box.width || !box.height) continue;
        if (el.closest(':disabled')) continue;
        let faded = false; for (let n = el; n; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 1) faded = true; if (faded) continue;
        const cs = getComputedStyle(el); const bg = backOf(el); const fg = over(rgba(cs.color), bg);
        const a = lum(fg), b = lum(bg); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const size = parseFloat(cs.fontSize); const big = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
        if (ratio < (big ? 3 : 4.5)) out.add(`${el.tagName}.${String(el.className).slice(0, 30)} ${ratio.toFixed(2)}`);
      }
      return [...out].slice(0, 4);
    });
    if (low.length) problems.push(`${width} ${lookNow} contrast ${name}: ${low.join(' | ')}`);
  };
  const snap = async (name, full = true) => { await page.waitForTimeout(120); await check(name); await page.screenshot({ path: path.join(outDir, `${width}-${name}.jpg`), type: 'jpeg', quality: 60, fullPage: full }); };
  const pick = async (screen, kase, words) => {
    await page.selectOption('[data-testid=screen]', screen);
    if (words) await page.selectOption('[data-testid=words]', words);
    await page.selectOption('[data-testid=case]', kase);
  };
  for (const [screen, cases] of Object.entries(SHOTS)) {
    for (const kase of cases) {
      await pick(screen, kase);
      await snap(`${screen}-${kase}`);
      if (screen === 'details' && kase === 'most') {
        const box = await page.locator('[data-testid=photo]').boundingBox();
        if (!box || box.y + box.height > 844) problems.push(`${width} first field is not on the first screen (bottom at ${box && Math.round(box.y + box.height)})`);
        await page.screenshot({ path: path.join(outDir, `${width}-details-most-first-screen.jpg`), type: 'jpeg', quality: 60 });
      }
      if (screen === 'home' && kase === 'many') await page.screenshot({ path: path.join(outDir, `${width}-home-many-first-screen.jpg`), type: 'jpeg', quality: 60 });
      if (kase !== 'signedOut' && !(await page.locator('[data-testid=area-bar] [data-testid=dancer-bell] button').count())) problems.push(`${width} the bell is missing on ${screen}-${kase}`);
      if (await page.locator('header, [data-testid=nav-v3]').filter({ hasText: 'Raffles' }).count()) problems.push(`${width} the site header shows on ${screen}-${kase}`);
      if ((screen === 'dancer' || screen === 'home') && (kase === 'teacher' || kase === 'many')) {
        { await page.click('[data-testid=switch-hint] button', { timeout: 500 }).catch(() => {}); await page.click('[data-testid=dancer-bell] button'); await snap(`${screen}-bell-open`, false); await page.keyboard.press('Escape'); }
      }
      if (screen === 'dancer' && ['dancerOnly', 'teacher', 'all4'].includes(kase)) { await page.click('[data-testid=switch]'); await snap(`${screen}-${kase}-sheet`, false); }
    }
  }
  // DJ words (D1)
  await pick('home', 'many', 'dj'); await snap('dj-home-many');
  await pick('details', 'most', 'dj'); await snap('dj-details-most');
  await pick('details', 'none', 'dj'); await snap('dj-details-none');
  await pick('home', 'notAdded', 'dj'); await snap('dj-home-notAdded');
  await page.selectOption('[data-testid=words]', 'teacher');

  // Journey 1: a dancer adds the teacher area, lands on details, saves, goes home.
  await pick('dancer', 'dancerOnly');
  await page.click('[data-testid=switch]');
  await page.click('[data-testid=add-teacher]'); await snap('j1-do-you', false);
  await page.click('[data-testid=do-you-yes]'); await snap('j1-details-after-yes', false);
  await page.click('[data-testid=save]'); await page.waitForSelector('.th-toast'); await snap('j1-saved', false);
  await page.click('[data-testid=back]'); await page.waitForSelector('[data-testid=teacher-home]'); await snap('j1-home');
  // Journey 2: dancer area to teacher home by the Switch button, share, show all.
  await pick('dancer', 'teacher');
  await page.click('[data-testid=switch]'); await page.click('[data-testid=go-teacher]'); await page.waitForSelector('[data-testid=teacher-home]');
  await page.click('[data-testid=main]'); await snap('j2-share', false);
  await page.click('[data-testid=share-copy]'); await page.waitForSelector('.th-toast'); await snap('j2-copied', false);
  await page.click('[data-testid=show-all]'); await snap('j2-show-all');
  // Journey 3: home to details, type, back asks, keep, back, discard.
  await page.click('[data-testid=edit]'); await page.waitForSelector('[data-testid=teacher-details]');
  await page.fill('[data-testid=in-years_teaching]', '99'); await page.click('[data-testid=save]'); await snap('j3-years-error', false);
  await page.fill('[data-testid=in-years_teaching]', '9');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('[data-testid=back]'); await snap('j3-discard', false);
  await page.click('[data-testid=keep-editing]');
  if ((await page.inputValue('[data-testid=in-years_teaching]')) !== '9') problems.push(`${width} typed input lost after Keep editing`);
  await page.click('[data-testid=switch]'); await page.click('[data-testid=go-dancer]'); await page.waitForSelector('[data-testid=discard]');
  await page.click('[data-testid=discard-yes]'); await snap('j3-after-discard', false);
  // Journey 4: a failed save keeps what was typed.
  await pick('details', 'saveFail');
  await page.fill('[data-testid=in-city]', 'Leeds'); await page.click('[data-testid=save]'); await page.waitForSelector('[data-testid=save-error]');
  if ((await page.inputValue('[data-testid=in-city]')) !== 'Leeds') problems.push(`${width} typed input lost after failed save`);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await snap('j4-save-failed', false);
  // Journey 5: signed out, sign in, same screen.
  await pick('details', 'signedOut'); await page.click('[data-testid=blocked] button'); await page.waitForSelector('[data-testid=savebar]'); await snap('j5-signed-in', false);
  // Journey 6: Your areas to the teacher area and back.
  await pick('areas', 'teacher'); await page.click('[data-testid=area-teacher]'); await page.waitForSelector('[data-testid=teacher-home]');
  await page.click('[data-testid=switch]'); await page.click('[data-testid=all-areas]'); await page.waitForSelector('[data-testid=your-areas]'); await snap('j6-areas-from-teacher');
  await page.click('[data-testid=area-dj]'); await snap('j6-do-you-dj', false);
  // The dancer bar is the live one: no look may reach it. Same styles and same picture with the looks taken off.
  await pick('dancer', 'teacher', 'teacher');
  await page.click('[data-testid=switch-hint] button', { timeout: 500 }).catch(() => {});
  const sig = () => page.evaluate(() => [...document.querySelectorAll('[data-testid=area-bar], [data-testid=area-bar] *')].map((el) => { const c = getComputedStyle(el); const b = el.getBoundingClientRect(); return [el.tagName, Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height), c.color, c.backgroundColor, c.backgroundImage, c.border, c.borderRadius, c.boxShadow, c.font, c.transition, c.transform, c.opacity, c.filter].join('~'); }).join('\n'));
  const barShot = async (name) => { const box = await page.locator('[data-testid=area-bar]').boundingBox(); return page.screenshot({ path: path.join(outDir, `${width}-${name}.png`), clip: box }); };
  if (await page.locator('[data-testid=area-bar]').evaluate((el) => !!el.closest('.th'))) problems.push(`${width} the dancer bar sits inside the drawing's styles`);
  const sigPale = await sig(); const picPale = await barShot('dancer-bar-pale');
  await page.selectOption('[data-testid=look]', 'dark'); const sigDark = await sig(); const picDark = await barShot('dancer-bar-dark');
  await page.evaluate(() => { document.querySelectorAll('[data-look]').forEach((el) => el.removeAttribute('data-look')); for (const sheet of document.styleSheets) { try { for (let i = sheet.cssRules.length - 1; i >= 0; i--) if (/\.th\b|\.th-/.test(sheet.cssRules[i].selectorText || '')) sheet.deleteRule(i); } catch { /* not ours */ } } });
  const sigBare = await sig(); const picBare = await barShot('dancer-bar-unthemed');
  if (sigPale !== sigBare || sigDark !== sigBare) problems.push(`${width} a look changes the dancer bar's styles`);
  if (!picPale.equals(picBare) || !picDark.equals(picBare)) problems.push(`${width} the dancer bar picture differs from the unthemed one`);
  await page.reload(); await page.waitForSelector('[data-testid=look]');
  // The dark look: the same screens again, same checks (spill, console, contrast).
  await page.waitForTimeout(3200);
  lookNow = 'dark';
  await page.selectOption('[data-testid=look]', 'dark');
  for (const [screen, kase, words] of [['dancer', 'teacher'], ['home', 'many'], ['home', 'hidden'], ['home', 'new'], ['home', 'empty'], ['home', 'error'], ['home', 'notAdded'], ['details', 'most'], ['details', 'none'], ['details', 'saveFail'], ['areas', 'teacher'], ['areas', 'all4'], ['home', 'many', 'dj'], ['details', 'most', 'dj']]) {
    await pick(screen, kase, words || 'teacher');
    await snap(`dark-${words === 'dj' ? 'dj-' : ''}${screen}-${kase}`);
    if (screen === 'home' && kase === 'many' && !words) await page.screenshot({ path: path.join(outDir, `${width}-dark-home-many-first-screen.jpg`), type: 'jpeg', quality: 60 });
    if (screen === 'details' && kase === 'most' && !words) await page.screenshot({ path: path.join(outDir, `${width}-dark-details-most-first-screen.jpg`), type: 'jpeg', quality: 60 });
    if (screen === 'dancer') { await page.click('[data-testid=switch]'); await snap('dark-dancer-teacher-sheet', false); await page.keyboard.press('Escape'); }
  }
  await pick('details', 'saveFail'); await page.fill('[data-testid=in-city]', 'Leeds'); await page.click('[data-testid=save]'); await page.waitForSelector('[data-testid=save-error]');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await snap('dark-j4-save-failed', false);
  await pick('home', 'many'); await page.click('[data-testid=main]'); await snap('dark-j2-share', false); await page.keyboard.press('Escape');
  await page.selectOption('[data-testid=words]', 'teacher');
  if (asked.length) problems.push(`${width} network: ${[...new Set(asked)].slice(0, 5).join(' ')}`);
  await ctx.close();
}
await browser.close();
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'NO PROBLEMS');
console.log(`shots: ${fs.readdirSync(outDir).length}`);
