// node shot.cjs <dir with page.html> : screenshots of home and event cases at phone and computer widths.
const path = require('node:path');
const { chromium } = require(path.resolve(__dirname, '../../node_modules/playwright'));
const dir = path.resolve(process.argv[2]);
const SHOTS = [['', 390], ['', 1280]];
(async () => {
  const b = await chromium.launch();
  for (const [hash, w] of SHOTS) {
    const p = await b.newPage({ viewport: { width: w, height: w > 500 ? 800 : 844 } });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
    await p.goto('file://' + dir + '/page.html' + (hash ? '#' + hash : ''));
    await p.waitForTimeout(3000);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await p.screenshot({ path: `${dir}/${hash || 'home'}-${w}.png` });
    await p.screenshot({ path: `${dir}/${hash || 'home'}-${w}-full.png`, fullPage: true });
    console.log(hash || 'home', w, 'over', over, 'errors', errs.slice(0, 3).join(' | '));
    await p.close();
  }
  await b.close();
})();
