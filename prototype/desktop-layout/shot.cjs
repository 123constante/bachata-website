// node shot.cjs <dir with page.html> : screenshots of home and event cases at phone and computer widths.
const path = require('node:path');
const { chromium } = require(path.resolve(__dirname, '../../node_modules/playwright'));
const dir = path.resolve(process.argv[2]);
const SHOTS = [['', 390], ['', 1280], ['', 1280, 'popup'], ['', 1280, 'pick'], ['', 1280, 'city']];
(async () => {
  const b = await chromium.launch();
  for (const [hash, w, moment] of SHOTS) {
    const name = moment || hash || 'home';
    const p = await b.newPage({ viewport: { width: w, height: w > 500 ? 800 : 844 } });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
    await p.goto('file://' + dir + '/page.html' + (hash ? '#' + hash : ''));
    await p.waitForTimeout(moment === 'popup' ? 7000 : 3000);
    if (moment === 'pick') await p.getByRole('tab', { name: 'Pick date' }).click();
    if (moment === 'city') await p.getByText('Change city').first().click();
    if (moment) await p.waitForTimeout(1000);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await p.screenshot({ path: `${dir}/${name}-${w}.png` });
    await p.screenshot({ path: `${dir}/${name}-${w}-full.png`, fullPage: true });
    console.log(name, w, 'over', over, 'errors', errs.slice(0, 3).join(' | '));
    await p.close();
  }
  await b.close();
})();
