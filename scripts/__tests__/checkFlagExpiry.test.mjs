// Run with: node --test scripts/__tests__/checkFlagExpiry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'check-flag-expiry.mjs');
const FLAGS = [
  'export const flags = {',
  "  oldOne: import.meta.env.VITE_ENABLE_OLD === 'true',",
  "  newOne: import.meta.env.VITE_ENABLE_NEW === 'true',",
  '} as const;',
  '',
].join('\n');

function run(registry, extra = []) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'flag-expiry-'));
  writeFileSync(path.join(dir, 'flags.ts'), FLAGS);
  writeFileSync(path.join(dir, 'reg.json'), JSON.stringify(registry));
  return spawnSync(
    process.execPath,
    [SCRIPT, '--flags', path.join(dir, 'flags.ts'), '--registry', path.join(dir, 'reg.json'), ...extra],
    { encoding: 'utf8' },
  );
}

test('new key without a date fails and names the key', () => {
  const r = run({ grandfathered: ['oldOne'], expires: {} });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /newOne: has no expiry/);
});

test('dated key passes', () => {
  assert.equal(run({ grandfathered: ['oldOne'], expires: { newOne: '2027-03-01' } }).status, 0);
});

test('bad date fails', () => {
  const r = run({ grandfathered: ['oldOne'], expires: { newOne: '2027-02-30' } });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not a real YYYY-MM-DD/);
});

test('stale entry fails and says delete it', () => {
  const r = run({ grandfathered: ['oldOne', 'newOne', 'gone'], expires: {} });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /gone: stale entry.*delete/);
});

test('--list-expired --today splits a past date from a future date', () => {
  const r = run(
    { grandfathered: ['oldOne'], expires: { newOne: '2026-06-01', later: '2030-01-01' } },
    ['--list-expired', '--today', '2026-12-15'],
  );
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout.trim()), {
    today: '2026-12-15',
    expired: [{ key: 'newOne', expires: '2026-06-01' }],
    undated: 1,
  });
});
