const { chromium } = require('C:/dev/fast-home-row-draw/node_modules/@playwright/test');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: +process.env.W || 390, height: 844 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file:///' + process.argv[2] + '/page.html'); await p.waitForTimeout(2500);
  for (const step of process.argv.slice(4)) { await p.getByRole('button', { name: step }).first().click(); await p.waitForTimeout(700); }
  await p.waitForTimeout(+process.env.WAIT || 0);
  await p.screenshot({ path: process.argv[3] });
  console.log('spill', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), errs.slice(0, 3));
  await b.close();
})();
