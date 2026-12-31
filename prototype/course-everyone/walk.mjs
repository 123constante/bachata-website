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
    await page.waitForTimeout(150);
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
  const tap = (t) => page.getByRole('button', { name: t }).first().click();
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
    await on('live'); await tap('See page');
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
