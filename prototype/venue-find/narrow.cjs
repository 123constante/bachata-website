// Read only: open the built mockup page at a given width, pick one frame, report anything wider than the screen, save a shot.
// usage: node narrow.cjs <frame key> <width> <out.png> [tap selector ...]
// The tap selectors are tapped in order after the frame opens (for a step that is not a frame of its own).
const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/dev/lead-website/node_modules/playwright-core');
const [key, width, out] = [process.argv[2], Number(process.argv[3]), process.argv[4]];
const taps = process.argv.slice(5);
const wrapped = path.join(require('os').tmpdir(), 'venue-find-wrapped.html');
fs.writeFileSync(wrapped, '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>[hidden]{display:none!important}body{margin:0}</style>'
  + fs.readFileSync('C:/dev/fast-venue-mock/prototype/venue-find/page.html', 'utf8'));
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width, height: 844 } });
  await p.goto('file:///' + wrapped.replace(/\\/g, '/'));
  await p.click(`button[data-k="${key}"]`);
  await p.waitForTimeout(2000);
  for (const sel of taps) { await p.click(sel); await p.waitForTimeout(1500); }
  const spill = await p.evaluate(() => {
    const w = window.innerWidth, bad = [];
    const box = document.querySelector('#app-box') || document.body;
    for (const el of box.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && (r.right > w + 0.5 || r.left < -0.5)) {
        bad.push(`${el.tagName.toLowerCase()}.${String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).slice(0, 50)} [${Math.round(r.left)}..${Math.round(r.right)}] "${(el.textContent || '').trim().slice(0, 30)}"`);
      }
    }
    return { screen: w, pageWidth: document.documentElement.scrollWidth, boxWidth: box.scrollWidth, wider: bad.length, first: bad.slice(0, 10) };
  });
  console.log(JSON.stringify(spill, null, 1));
  await p.screenshot({ path: out });
  await b.close();
})().catch((e) => { console.error(String(e)); process.exit(1); });
