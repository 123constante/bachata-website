import { expect, test } from '@playwright/test';
import { runAllChecks } from '../live/lib/pageChecks';

// CANARY for the inspector: a planted-BAD page must trip every rule the walk
// relies on, and a GOOD twin must stay quiet. A miss here means the detectors
// are blind and any "clean" inspector run cannot be trusted. Offline only.

const shell = (body: string) => `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title></head><body style="margin:0;background:#fff">${body}</body></html>`;

const BAD = shell(`<main><h1>Planted</h1>
<button style="width:24px;height:24px;padding:0">x</button>
<p>Tap the Save draft button when you are done.</p>
<div><button disabled>Send</button></div>
<p style="color:#bbb;background:#fff;font-size:12px">Faint small print</p>
<div style="width:600px;height:10px">wide</div></main>`);

const GOOD = shell(`<main><h1>Clean</h1>
<button style="width:44px;height:44px">Save draft</button>
<p>Tap the Save draft button when you are done.</p>
<div><button disabled title="Add a title first" style="min-height:44px">Send</button></div>
<p style="color:#333;background:#fff;font-size:14px">Readable print</p>
<div style="width:100%;height:10px">fits</div></main>`);

const RULES = ['tap-target', 'dangling-control-ref', 'disabled-no-reason', 'axe', 'overflow'];

test.describe('inspector canary (offline)', () => {
  test('planted-bad page trips every rule', async ({ page }) => {
    await page.setContent(BAD);
    const rules = new Set((await runAllChecks(page)).map((f) => f.rule));
    const missing = RULES.filter((r) => !rules.has(r as never));
    expect(missing, `CANARY MISS: detectors blind to: ${missing.join(', ')}`).toEqual([]);
  });

  test('known-good twin returns zero findings', async ({ page }) => {
    await page.setContent(GOOD);
    expect(await runAllChecks(page)).toEqual([]);
  });
});
