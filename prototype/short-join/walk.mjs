// Drawing check, run on a laptop: node prototype/short-join/walk.mjs <dir with page.html>
// Taps the teacher case through at 390x844 and prints each screen as a line "SHOT <n> <base64 jpeg>".
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import('playwright').catch(() => import('@playwright/test'));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.setDefaultTimeout(10000);
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
await p.goto(pathToFileURL(path.resolve(process.argv[2], 'page.html')).href);
let i = 0;
const shot = async () => {
  await p.waitForTimeout(600);
  const j = await p.screenshot({ type: 'jpeg', quality: 50 });
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  console.log(`SHOT ${++i} ${j.toString('base64')}`);
  console.log(`WIDTH ${i} ${wide}`);
};
const btn = (n) => p.getByRole('button', { name: n, exact: true });
try {
  await shot();
  await p.selectOption('select', 'half');
  await shot();
  await btn('Start').click();
  await shot();
  await p.selectOption('select', 'pro');
  await shot();
  await p.getByRole('textbox').first().fill('Sam');
  await btn('Continue').click();
  await p.getByRole('radio', { name: 'London' }).click();
  await shot();
  await btn('Continue').click();
  await p.getByRole('radio').nth(1).click();
  await shot();
  await btn('Continue').click();
  await shot();
  await btn('Drawing only: use a made-up photo').click();
  await shot();
  await btn('Use this photo').click();
  await btn('Spain').click();
  await shot();
  await btn('Continue').click();
  await p.locator('.spf .scroll button').nth(2).click();
  await shot();
  await btn('Continue').click();
  await btn('Yes').click();
  for (const n of ['Social dancing', 'Either', 'Any']) await btn(n).click();
  await shot();
  await btn('Continue').click();
  await p.locator('.spf input').fill('07700900123');
  await shot();
  await btn('Continue').click();
  await shot();
  await btn('Skip').click();
  await shot();
  await p.getByRole('checkbox', { name: 'Bachata sensual' }).click();
  await shot();
  await btn('Skip the rest').click();
  await shot();
} catch (e) {
  console.log('STOPPED', e.message.slice(0, 300));
  await shot();
}
console.log('ERRORS', JSON.stringify(errs.slice(0, 5)));
await b.close();
