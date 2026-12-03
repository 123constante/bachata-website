import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { runAllChecks } from '../live/lib/pageChecks';
import { parseSteps, runStep, type Step } from './lib/steps';
import { assertTestAccount } from './lib/walkGuard';

// Signed-in, write-allowed walk. Deliberately NOT visit()/guardPage (they block
// writes). One test per step file named in INSPECT_STEPS (comma separated).
const OUT = 'test-results/inspect';
const FINDINGS = path.join(OUT, 'findings.ndjson');
const stepFiles = (process.env.INSPECT_STEPS ?? '').split(',').map((f) => f.trim()).filter(Boolean);

test.describe('inspector walk', () => {
  test.beforeAll(() => {
    assertTestAccount();
    if (!stepFiles.length) throw new Error('INSPECT_STEPS is required (path to a steps JSON file).');
    fs.mkdirSync(OUT, { recursive: true });
  });

  for (const file of stepFiles) {
    test(`walk ${path.basename(file)}`, async ({ page }) => {
      const steps: Step[] = parseSteps(JSON.parse(fs.readFileSync(file, 'utf8')));
      let hardFail: string | null = null;
      await page.context().route(/stripe\.com/, (r) => r.abort());
      page.on('pageerror', (e) => { hardFail ??= `uncaught exception: ${e.message}`; });
      page.on('response', (r) => {
        if (r.status() >= 500 && r.request().method() !== 'GET') hardFail ??= `HTTP ${r.status()} on ${r.request().method()} ${r.url()}`;
      });
      const shotPath = (name: string) => path.join(OUT, `${path.basename(file, '.json')}-${name.replace(/[^\w-]/g, '_')}.png`);

      for (const [i, step] of steps.entries()) {
        let note: string | undefined;
        try {
          note = (await runStep(page, step, shotPath)).note;
        } catch (e) {
          hardFail ??= `step failed: ${(e as Error).message}`;
        }
        const shot = shotPath(`step${i}`);
        await page.screenshot({ path: shot }).catch(() => undefined);
        const findings = hardFail ? [] : await runAllChecks(page).catch(() => []);
        const rows = findings.map((f) => ({ finding: f })).concat(note ? [{ finding: { rule: 'note', sig: 'note', detail: note } as never }] : []);
        for (const r of rows) {
          fs.appendFileSync(FINDINGS, JSON.stringify({ step: i, stepJson: step, url: page.url(), ...r, screenshot: shot }) + '\n');
        }
        if (hardFail) {
          await page.screenshot({ path: path.join(OUT, 'FAIL.png') }).catch(() => undefined);
          throw new Error(`hard failure at step ${i}: ${hardFail}`);
        }
      }
    });
  }
});
