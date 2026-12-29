// node walk.mjs <outDir>: laptop only. Calendar rows and day popup, today and with labels, at 390x844 and 320x640.
// Pictures are printed as base64 lines ("SHOT <name> <data>") so they can be read back from the log.
import { chromium } from '@playwright/test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const out = path.resolve(process.argv[2]);
const url = pathToFileURL(path.join(out, 'page.html')).href;
const browser = await chromium.launch();
const shots = {};
let failed = 0;
const fail = (m) => { failed += 1; console.log(`FAIL ${m}`); };
const emit = (name, png) => { shots[name] = png.toString('base64'); console.log(`SHOT ${name} ${shots[name]}`); };

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const which of ['today', 'new']) {
    for (const view of ['rows', 'popup']) {
      const name = `${w}-${view}-${which}`;
      const page = await browser.newPage({ viewport: { width: w, height: h }, locale: 'en-GB', timezoneId: 'Europe/London', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      page.on('pageerror', (e) => fail(`page error ${name}: ${e.message}`));
      // Sunday 3 January 2027, so the drawn Tuesday is in two days.
      await page.clock.setFixedTime(new Date('2027-01-03T12:00:00Z'));
      await page.addInitScript((v) => localStorage.setItem('bachata-calendar-view', v), view === 'rows' ? 'list' : 'calendar');
      try {
        await page.goto(`${url}#${which}`);
        await page.waitForTimeout(2500);
        if (view === 'rows') {
          const head = page.locator('section section').filter({ hasText: 'Harbour Lights' }).first();
          await head.waitFor({ timeout: 8000 });
          await head.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 68));
        } else {
          await page.locator('button').filter({ hasText: /^\s*5\s*$/ }).first().click({ timeout: 8000 });
          await page.getByRole('dialog').getByText('Harbour Lights', { exact: false }).waitFor({ timeout: 8000 });
        }
        await page.waitForTimeout(1500);
        const facts = await page.evaluate(() => {
          const scope = document.querySelector('[role=dialog]') ?? document.body;
          const spill = Math.max(
            document.documentElement.scrollWidth - innerWidth,
            ...[...scope.querySelectorAll('a[href*="made-up"], [data-label], [data-line]')].map((e) => Math.ceil(e.getBoundingClientRect().right - innerWidth)),
            ...[...scope.querySelectorAll('a[href*="made-up"]')].map((e) => e.scrollWidth - e.clientWidth),
          );
          const wrapped = [...scope.querySelectorAll('[data-line]')]
            .filter((e) => e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight) * 1.5)
            .map((e) => e.textContent);
          const nav = scope === document.body ? 70 : 0;
          const whole = [...scope.querySelectorAll('a[href*="made-up"]')]
            .filter((a) => a.getBoundingClientRect().top >= 0 && a.getBoundingClientRect().bottom <= innerHeight - nav).length;
          return { spill, wrapped, whole, labels: scope.querySelectorAll('[data-label]').length };
        });
        console.log(`CHECK ${name} spill=${facts.spill} whole=${facts.whole}/4 labels=${facts.labels} wrapped=${JSON.stringify(facts.wrapped)}`);
        if (facts.spill > 0) fail(`${name} spills sideways by ${facts.spill}px`);
        if (facts.labels !== (which === 'new' ? 4 : 0)) fail(`${name} has ${facts.labels} labels`);
        emit(name, await page.screenshot());
      } catch (e) {
        fail(`${name}: ${e.message.split('\n')[0]}`);
        emit(`broken-${name}`, await page.screenshot());
      }
      await page.close();
    }
  }
}

// One side-by-side picture: today on the left, with labels on the right.
if (['rows', 'popup'].every((v) => shots[`390-${v}-today`] && shots[`390-${v}-new`])) {
  const img = (n) => `<img src="data:image/png;base64,${shots[n]}">`;
  const block = (title, v) => `<h2>${title}</h2><div class="r"><figure><figcaption>Today</figcaption>${img(`390-${v}-today`)}</figure><figure><figcaption>With labels</figcaption>${img(`390-${v}-new`)}</figure></div>`;
  const page = await browser.newPage({ viewport: { width: 828, height: 900 }, deviceScaleFactor: 2 });
  await page.setContent(`<style>body{margin:0;padding:16px;width:796px;background:#fff;color:#111;font:16px sans-serif}h1{font-size:20px;margin:0 0 6px}h2{font-size:17px;margin:18px 0 8px}p{margin:0}.r{display:flex;gap:12px}figure{margin:0}figcaption{font-weight:700;margin-bottom:4px}img{width:390px;height:844px;display:block;outline:1px solid #999}</style>
    <h1>Should the calendar say what each event is, in plain words?</h1><p>Left: the calendar as it is today. Right: the same made-up day with two plain lines on each event.</p>
    ${block('Calendar list', 'rows')}${block('Day popup', 'popup')}`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  emit('calendar-labels', await page.screenshot({ fullPage: true }));
  await page.close();
}
await browser.close();
console.log(`WALK DONE failed=${failed}`);
process.exit(failed ? 1 : 0);
