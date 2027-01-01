// node prototype/course-everyone/walk.mjs [shotsDir] : opens every case of cases.json at 390x844 and 320x640, taps one link
// through the whole journey, fails on page errors, anything spilling sideways, or the word "price"; writes spec/.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const here = import.meta.dirname;
const shots = process.argv[2];
if (shots) fs.mkdirSync(shots, { recursive: true });
const cases = JSON.parse(fs.readFileSync(path.join(here, 'cases.json'), 'utf8'));
const url = pathToFileURL(path.join(here, 'app.html')).href;
const browser = await chromium.launch();
let failed = 0;
const fail = (m) => { failed += 1; console.log(`FAIL ${m}`); };

/** Until nothing slides or fades any more: a sheet measured half way up gives a different place each time. Looping ones (loading, the header) do not count. */
const settled = async (page) => {
  await page.waitForTimeout(150);
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => undefined))));
};
const look = (page) => page.evaluate(() => ({
  spill: Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('#main-content button, #main-content input, .p3-ob-layer button, .p3-ob-layer input')].map((b) => Math.floor(b.getBoundingClientRect().right - innerWidth))),
  text: (document.querySelector('#main-content')?.innerText ?? '') + (document.querySelector('.p3-ob-layer')?.innerText ?? ''),
}));

// One entry per element of the screen (and its open sheet): tag.class "own text" @x,y,w,h S<n>; styles are shared in spec/styles.md.
const styles = new Map();
const spec = (page) => page.evaluate(() => [...document.querySelectorAll('#main-content *, .p3-ob-layer *')].flatMap((el) => {
  if (el.closest('svg') && el.tagName !== 'svg') return [];
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return [];
  const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim() || el.getAttribute('placeholder') || el.value || '';
  const c = getComputedStyle(el);
  const css = [`font ${c.fontSize}/${c.lineHeight} ${c.fontWeight}`, `color ${c.color}`];
  if (c.backgroundColor !== 'rgba(0, 0, 0, 0)') css.push(`bg ${c.backgroundColor}`);
  if (c.borderTopWidth !== '0px') css.push(`border ${c.borderTopWidth} ${c.borderTopStyle} ${c.borderTopColor}`);
  if (c.borderTopLeftRadius !== '0px') css.push(`radius ${c.borderTopLeftRadius}`);
  if (c.padding !== '0px') css.push(`pad ${c.padding}`);
  if (c.margin !== '0px') css.push(`margin ${c.margin}`);
  if (c.gap !== 'normal') css.push(`gap ${c.gap}`);
  css.push(`display ${c.display}`);
  const cls = typeof el.className === 'string' ? el.className.split(' ').filter((x) => /^(p3-|ce-|org-|r4-|nv3-)/.test(x)).join('.') : '';
  return [{ el: `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ''}`, text: own.slice(0, 90), box: [r.x, r.y, r.width, r.height].map(Math.round).join(','), css: css.join('; ') }];
}));

const groups = new Map();
for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const c of cases) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, locale: 'en-GB', isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => fail(`${c.k} ${w}: ${e.message}`));
    await page.goto(`${url}#${c.k}`);
    await page.waitForSelector('#main-content [data-screen]', { timeout: 15000 }).catch(() => fail(`${c.k} ${w}: nothing drawn`));
    await settled(page);
    const seen = await look(page);
    if (seen.spill > 0) fail(`${c.k} ${w}: spills ${seen.spill}px`);
    if (/\bprice/i.test(seen.text)) fail(`${c.k} ${w}: says price`);
    if (shots && w === 390) await page.screenshot({ path: path.join(shots, `${c.k}.jpg`), type: 'jpeg', quality: 50 });
    if (w === 390) {
      const lines = (await spec(page)).map((e) => {
        if (!styles.has(e.css)) styles.set(e.css, `S${styles.size + 1}`);
        return `${e.el}${e.text ? ` "${e.text.replace(/\s+/g, ' ')}"` : ''} @${e.box} ${styles.get(e.css)}`;
      });
      const g = c.cell.split(' / ')[0].replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      groups.set(g, [...(groups.get(g) ?? []), `## ${c.k} (${c.cell})\n${lines.join(' | ')}`]);
    }
    await page.close();
  }
}

// One check for each defect of the screen review (fix-brief.md). Each failed on the screens before the fix.
const REVIEW = {
  '1 edit after live: by way of Pick the days': ['edit', async ({ tap, on, page }) => {
    await tap(/^Days and times/); await on('first'); await tap('Tue'); await tap('Back'); await on('edit'); await tap(/^Classes/); await on('many');
    await tap('Pick the days'); await on('first'); await tap('Thu'); await tap('Save'); await page.waitForSelector('#main-content [data-screen="edit"]', { timeout: 5000 });
  }],
  '9 a new answer is not replaced by the unticked one': ['account-new', async ({ tap, on, has }) => {
    await tap('Leave out Venue'); await tap('Publish'); await on('venue'); await tap(/Example Hall/); await tap('Next'); await on('check');
    await tap('Leave out Venue'); await tap('Put Venue back'); await has('Example Hall');
  }],
  '8 found nothing leaves the venue list alone': ['read-empty', async ({ tap, on, page }) => {
    await tap('Type it in'); await on('name'); await page.getByLabel('Course name').fill('Sunday Steps'); await tap('Next');
    await on('first'); await tap('Tue'); await page.getByLabel('Start time').fill('19:00'); await page.getByLabel('End time').fill('20:00'); await tap('Next');
    await on('many'); await tap('6'); await page.getByLabel('First class').fill('2027-01-12'); await tap('Next');
    await on('venue'); await tap(/Example Hall/);
  }],
  '1 edit after live returns to Edit': ['edit', async ({ tap, on }) => { await on('edit'); await tap(/^Name/); await on('name'); await tap('Save'); await on('edit'); }],
  '2 live course is done, the next starts blank': ['account-one-page', async ({ tap, on, page, no, has }) => {
    await tap('Publish'); await on('live'); await has('Bachata for Beginners'); await tap('Edit'); await on('edit'); await has('Example Dance Studio'); await tap('Back');
    await tap('My events'); await on('events'); await has('Bachata for Beginners'); await tap('Add'); await on('type'); await tap('Back'); await on('events'); await has('Bachata for Beginners');
    await tap(/Bachata for Beginners/); await on('live'); await tap(/Home/); await on('home'); await no('Carry on with your course');
    await tap('Add event'); await tap(/^Course/); await tap(/Type it in yourself/); await on('name');
    if (await page.getByLabel('Course name').inputValue()) throw new Error('second course opens the old one');
  }],
  '3 classes follow the chosen days and times': ['dates-two-times', async ({ tap, on, has }) => {
    await tap('Save'); await on('check'); await tap(/^Classes/); await on('many');
    await has('Class 2 \u00b7 Thu 14 Jan'); await has('9:00pm to 10:00pm'); await has('Class 3 \u00b7 Tue 19 Jan');
    await tap('Every 2 weeks'); await has('Class 3 \u00b7 Tue 26 Jan'); await tap('Every 4 weeks'); await has('Class 3 \u00b7 Tue 9 Feb');
  }],
  '4 bad answers do not count': ['check-bad-answers', async ({ page }) => {
    for (const k of ['first', 'price', 'link']) if (!(await page.locator(`.ce-f.gap[data-line="${k}"]`).count())) throw new Error(`${k} counts as done`);
  }],
  '4 amount of 0 is refused': ['money-one', async ({ page }) => {
    await page.getByLabel('\u00a3 amount', { exact: true }).fill('0');
    if ((await page.getByRole('button', { name: 'Save' }).getAttribute('aria-disabled')) !== 'true') throw new Error('0 counts as done');
  }],
  '5 no dancer profile first': ['page-name-signed', async ({ no }) => { await no('dancer profile'); }],
  '6 one class: day, times, put it back, put the week back': ['one-class-sheet', async ({ tap, page, has, no }) => {
    await page.getByLabel('This class day').fill('2027-01-27'); await page.getByLabel('This class starts').fill('18:00'); await tap('Save this class');
    await has('Wed 27 Jan'); await has('Changed: 6:00pm to 8:30pm');
    await tap(/Class 3 /); await tap('Put it back'); await no('Changed:'); await has('Class 3 \u00b7 Tue 26 Jan');
    await page.getByRole('button', { name: 'Skip this week' }).first().click(); await has('No classes this week.'); await has('Class 6 \u00b7 Tue 23 Feb');
    await tap('Put back'); await no('No classes this week.');
  }],
  '7 the note does not fill the search boxes': ['my-events', async ({ tap, on, page }) => {
    await tap('Money'); await tap('Close'); await tap(/Bachata for Beginners/); await on('live'); await tap(/Who teaches/); await on('teacher');
    if (await page.getByLabel('Search for another teacher by name').inputValue()) throw new Error('note is in the search box');
  }],
  '8 failed read keeps the photo': ['read-refused-kept', async ({ tap, on, has }) => { await tap('Type it in'); await on('check'); await has('Added'); }],
  '8 found nothing has two ways on': ['read-empty', async ({ tap, on }) => { await tap('Try another'); await on('start'); }],
  '9 untick a line, put it back, try another': ['check-link-gaps', async ({ tap, on, has, no }) => {
    await tap('Leave out Name'); await has('left out'); await tap('Put Name back'); await no('left out'); await tap('Try another link'); await on('start');
  }],
  '9 only the end time missing': ['check-one', async ({ has, no }) => { await has('Tuesdays 7:30pm'); await has('Add the end time'); await no('Add days and times'); }],
  '10 signed in: the way to Not finished yet': ['type-signed-draft', async ({ tap, on }) => { await tap(/Not finished yet/); await on('drafts'); }],
  '10 one page goes straight on': ['code-one-page', async ({ tap, on, page }) => { await page.getByLabel('6 numbers').fill('123456'); await tap('Next'); await on('live'); }],
  '10 two pages pick': ['code-two-pages', async ({ tap, on, page }) => { await page.getByLabel('6 numbers').fill('123456'); await tap('Next'); await on('pick'); }],
};
for (const [name, [key, run]] of Object.entries(REVIEW)) {
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, locale: 'en-GB', isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => fail(`${name} ${w}: ${e.message}`));
    const said = async () => { await page.waitForTimeout(100); return (await look(page)).text.replace(/\s+/g, ' '); };
    try {
      await page.goto(`${url}#${key}`);
      await page.waitForSelector('#main-content [data-screen]', { timeout: 15000 });
      await run({
        page,
        tap: (t) => page.getByRole(t === 'Add event' ? 'link' : 'button', { name: t }).first().click({ timeout: 5000 }),
        on: (s) => page.waitForSelector(`#main-content [data-screen="${s}"]`, { timeout: 5000 }).catch(() => { throw new Error(`not on ${s}`); }),
        has: async (t) => { if (!(await said()).includes(t)) throw new Error(`missing "${t}"`); },
        no: async (t) => { if ((await said()).includes(t)) throw new Error(`still says "${t}"`); },
      });
      const seen = await look(page);
      if (seen.spill > 0) fail(`${name} ${w}: spills ${seen.spill}px`);
    } catch (e) {
      fail(`${name} ${w}: ${e.message.split('\n')[0]}`);
    }
    await page.close();
  }
}

// The whole journey through one link: a new person, flyer first, to a live course, See page, Edit, My events.
for (const [w, h] of [[390, 844], [320, 640]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, locale: 'en-GB', isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => fail(`journey ${w}: ${e.message}`));
  await page.goto(url);
  const on = async (screen) => {
    await page.waitForSelector(`#main-content [data-screen="${screen}"]`, { timeout: 8000 }).catch(() => { throw new Error(`not on ${screen}`); });
    const seen = await look(page);
    if (seen.spill > 0) fail(`journey ${w} ${screen}: spills ${seen.spill}px`);
    if (/\bprice/i.test(seen.text)) fail(`journey ${w} ${screen}: says price`);
  };
  const tap = (t) => page.getByRole(t === 'Add event' ? 'link' : 'button', { name: t }).first().click();
  const fill = (l, t) => page.getByLabel(l, { exact: true }).fill(t);
  try {
    await on('home'); await tap('Add event');
    await on('type'); await tap(/^Course/);
    await on('start'); await tap('Pick your flyer photo');
    await on('gate'); await fill('Your email', 'maria@example.com'); await tap('Email me a code');
    await on('gcode'); await fill('6 numbers', '123456'); await tap('Next');
    await on('read'); await page.locator('[data-act="found"]').click();
    await on('check'); await tap('Publish');
    await on('first'); await fill('End time', '20:30'); await tap('Next');
    await on('check'); await tap('Publish');
    await on('page'); await fill('Your name or school name', 'Maria'); await fill('Town or city', 'London'); await tap('Next');
    await on('match'); await tap('Use another name');
    await on('page'); await fill('Your name or school name', 'Maria Silva'); await tap('Next');
    await on('pic'); await tap('+ Add your photo'); await tap('Publish my course');
    await on('live'); await tap('See the page');
    await on('seepage'); await tap('Back');
    await on('live'); await tap('Edit');
    await on('edit'); await tap('Done');
    await on('live'); await tap('My events');
    await on('events');
    console.log(`journey ${w}: flyer to live ok`);
    // Typed, with Back keeping every answer.
    await page.goto(`${url}`); await page.reload();
    await on('home'); await tap('Add event'); await tap(/^Course/); await tap(/Type it in yourself/);
    await on('name'); await fill('Course name', 'Sunday Steps'); await tap('Next');
    await on('first'); await tap('Back');
    await on('name');
    if ((await page.getByLabel('Course name').inputValue()) !== 'Sunday Steps') fail(`journey ${w}: Back lost the name`);
    await tap('Next'); await tap('Sun'); await fill('Start time', '18:00'); await fill('End time', '19:00'); await tap('Next');
    await on('many'); await tap('6'); await fill('First class', '2027-01-10'); await tap('Next');
    await on('venue'); await tap(/Example Hall/); await tap('Next');
    await on('price'); await fill('\u00a3 amount', '50'); await tap('Next');
    await on('pay'); await tap('Cash'); await tap('Next');
    await on('photo'); await tap('+ Add a photo'); await tap('Next');
    await on('check'); await tap('Publish');
    await on('email'); await fill('Your email', 'maria@example.com'); await tap('Email me a code');
    await on('code'); await fill('6 numbers', '123456'); await tap('Next');
    await on('page');
    console.log(`journey ${w}: typed ok`);
  } catch (e) {
    fail(`journey ${w}: ${e.message.split('\n')[0]}`);
  }
  await page.close();
}
await browser.close();

const dir = path.join(here, 'spec');
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir);
const head = 'Spec of app.html at 390x844 (written by walk.mjs). Per element: tag.class "text" @x,y,w,h (CSS px) then its style in styles.md.\n';
const bundle = { 'start-and-reading': /^(home|type|flyer|journey|reading|situation|account)/, 'questions': /^(check|name|venue|dates|level|price)/, 'publish-and-after': /./ };
const done = new Set();
for (const [file, re] of Object.entries(bundle)) {
  const own = [...groups].filter(([g]) => !done.has(g) && re.test(g));
  own.forEach(([g]) => done.add(g));
  fs.writeFileSync(path.join(dir, `${file}.md`), `# ${file}\n${head}${own.flatMap(([, v]) => v).join('\n')}\n`);
}
fs.writeFileSync(path.join(dir, 'styles.md'), `# Styles used by the spec\n${[...styles].map(([css, id]) => `${id}: ${css}`).join('\n')}\n`);
console.log(`WALK DONE cases=${cases.length} widths=2 failed=${failed}`);
process.exitCode = failed ? 1 : 0;
