// node selftest.mjs <page.html>: types and saves in the mockup at 320 wide, prints what each screen then says.
// prove.cjs taps are clicks only, so the screens behind "Jump to" or a typed code are walked here.
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
const url = pathToFileURL(process.argv[2]).href;
const b = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const p = await b.newPage({ viewport: { width: 320, height: 700 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const next = '.p3-ob-foot .p3-ob-btn:not(.p3-ob-btn-line)';
const back = '[data-testid=p3-ob-back]';
const codeBox = '[data-testid=email-code-input]';
const tap = async (s) => { await p.click(s); await p.waitForTimeout(700); };
const box = (label) => p.locator(`input[aria-label="${label}"]`);
const say = async (tag) => console.log(tag + ':', await p.evaluate(() => `${(document.querySelector('[data-testid=p3-ob-screen]') ?? document.body).innerText.replace(/\s+/g, ' ').slice(0, 170)} | width ${document.documentElement.scrollWidth}`));
const toCode = async () => { await p.goto(url); await tap('button:has-text("Add your events")'); await box('Your email').fill('sam@example.com'); await tap(next); };
const code = async () => { await p.fill(codeBox, '123456'); await tap('[data-testid=email-code-verify]'); };

await toCode();
await say('CODE');
await code();
await box('Name').fill('Salsa Sundays');
await tap('.d-pick:has-text("Birmingham")');
await tap(next);
await tap(next);
await say('NO PHOTO');
await tap(back);
console.log('BACK KEEPS:', await box('Name').inputValue(), '/', await box('Town or city').inputValue());
await tap(next);
await tap('.p3-ob-foot .p3-ob-btn-line');
await tap(next);
await box('Event name').fill('Sunday Social');
await tap(next);
await tap(next);
await say('NO VENUE');
await box('Find it by name or area').fill('zzz');
await say('VENUE NOT FOUND');
await box('Find it by name or area').fill('');
await tap('.d-pick');
for (let i = 0; i < 3; i++) await tap(next);
await say('LIVE');
for (const k of ['match', 'managed', 'mine', 'pubpage', 'pubsigned', 'sent', 'deadlink', 'owner']) { await p.selectOption('#bar select', k); await p.waitForTimeout(700); await say(k); }
await toCode();
await tap('#bar button');
await code();
await say('WRONG CODE');
console.log('CODE BOX KEEPS:', await p.inputValue(codeBox, { timeout: 2000 }).catch(() => 'no box'), '| ERRORS:', errors.join('; ') || 'none');
await b.close();
