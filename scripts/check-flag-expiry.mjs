#!/usr/bin/env node
/**
 * Flag-expiry guard. Every key of `flags` in src/lib/featureFlags.ts must be in
 * scripts/flag-expiry.json: either `grandfathered` (the keys that existed when
 * the registry was made) or `expires` (key -> YYYY-MM-DD). New switches need a
 * date. A weekly task runs --list-expired and cleans up.
 *
 *   node scripts/check-flag-expiry.mjs                       guard
 *   node scripts/check-flag-expiry.mjs --list-expired [--today YYYY-MM-DD]
 *   node scripts/check-flag-expiry.mjs --self-test
 *   (test seams: --flags <file> --registry <file>)
 *
 * Exit: 0 pass, 1 contract violated, 2 the guard could not run.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isEntryPoint } from './lib/entry-point.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FLAGS_PATH = path.join(ROOT, 'src/lib/featureFlags.ts');
const REGISTRY_PATH = path.join(ROOT, 'scripts/flag-expiry.json');

/** The canary could not be RUN: infrastructure, exit 2. */
export class CannotRun extends Error {}

/** Keys of the `flags` object, read by text (the TS file is never imported). */
export function parseFlagKeys(text) {
  const keys = [];
  let inside = false;
  for (const line of text.split(/\r?\n/)) {
    if (!inside) {
      if (/^export const flags\s*=\s*\{/.test(line)) inside = true;
      continue;
    }
    if (/^\}/.test(line)) break;
    const m = /^ {2}([A-Za-z_$][\w$]*)\s*:\s*import\.meta\.env\./.exec(line);
    if (m) keys.push(m[1]);
  }
  return keys;
}

export function isRealDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Problems with the registry against the live keys. Empty = ok. */
export function findProblems(keys, registry) {
  const grand = Array.isArray(registry?.grandfathered) ? registry.grandfathered : [];
  const exp = registry?.expires && typeof registry.expires === 'object' ? registry.expires : {};
  const live = new Set(keys);
  const problems = [];
  for (const key of keys) {
    const g = grand.includes(key);
    const e = Object.prototype.hasOwnProperty.call(exp, key);
    if (g && e) problems.push(key + ': is in both grandfathered and expires; keep only expires');
    else if (!g && !e) {
      problems.push(key + ': has no expiry; add "' + key + '": "YYYY-MM-DD" to expires in scripts/flag-expiry.json');
    }
  }
  for (const [key, date] of Object.entries(exp)) {
    if (!isRealDate(date)) problems.push(key + ': expires date ' + JSON.stringify(date) + ' is not a real YYYY-MM-DD');
  }
  for (const key of [...grand, ...Object.keys(exp)]) {
    if (!live.has(key)) problems.push(key + ': stale entry, no longer in flags; delete it from scripts/flag-expiry.json');
  }
  return problems;
}

export function listExpired(registry, today) {
  const exp = registry?.expires ?? {};
  const expired = Object.entries(exp)
    .filter(([, d]) => isRealDate(d) && d < today)
    .map(([key, expires]) => ({ key, expires }))
    .sort((a, b) => a.expires.localeCompare(b.expires) || a.key.localeCompare(b.key));
  const grand = Array.isArray(registry?.grandfathered) ? registry.grandfathered : [];
  return { today, expired, undated: grand.length };
}

function readOrThrow(file, label) {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    throw new CannotRun('cannot read ' + label + ' (' + file + '): ' + error.message);
  }
}

function optionValue(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

/** Owns the exit code: 0 pass, 1 violated, 2 could not run. */
export async function main(argv = [], deps = {}) {
  const { out = console.log, err = console.error, canary = selfTest } = deps ?? {};
  const KNOWN = ['--self-test', '--list-expired', '--today', '--flags', '--registry'];
  const VALUED = new Set(['--today', '--flags', '--registry']);
  for (let i = 0; i < argv.length; i++) {
    if (!KNOWN.includes(argv[i])) {
      err('Unknown argument: ' + argv[i] + '. Known: ' + KNOWN.join(', '));
      return 2;
    }
    if (VALUED.has(argv[i])) {
      if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) {
        err(argv[i] + ' needs a value');
        return 2;
      }
      i++;
    }
  }

  if (argv.includes('--self-test')) {
    let passed;
    try {
      passed = await canary();
    } catch (error) {
      if (!(error instanceof CannotRun)) throw error;
      err('The canary could not RUN: ' + error.message);
      return 2;
    }
    if (typeof passed !== 'boolean') {
      err('The canary returned a non-boolean; exit 2.');
      return 2;
    }
    return passed ? 0 : 1;
  }

  const today = optionValue(argv, '--today') ?? new Date().toISOString().slice(0, 10);
  if (!isRealDate(today)) {
    err('--today must be a real YYYY-MM-DD, got ' + JSON.stringify(today));
    return 2;
  }
  let keys;
  let registry;
  try {
    keys = parseFlagKeys(readOrThrow(optionValue(argv, '--flags') ?? FLAGS_PATH, 'the flags file'));
    registry = JSON.parse(readOrThrow(optionValue(argv, '--registry') ?? REGISTRY_PATH, 'the registry'));
  } catch (error) {
    err('Flag-expiry guard COULD NOT RUN: ' + error.message);
    return 2;
  }
  if (keys.length === 0) {
    err('Flag-expiry guard COULD NOT RUN: found no keys in `flags`; the parser no longer matches the file.');
    return 2;
  }

  if (argv.includes('--list-expired')) {
    out(JSON.stringify(listExpired(registry, today)));
    return 0;
  }

  const problems = findProblems(keys, registry);
  if (problems.length > 0) {
    err('Flag-expiry guard FAILED:');
    for (const p of problems) err('  - ' + p);
    return 1;
  }
  out('Flag-expiry guard passed (' + keys.length + ' flags).');
  return 0;
}

async function selfTest() {
  const cases = [];
  const add = (name, fn, expected) => cases.push({ name, fn, expected });
  const keys = ['alpha', 'beta'];
  const reg = (g, e) => ({ grandfathered: g, expires: e });
  const probs = (r, k = keys) => findProblems(k, r).map((p) => p.split(':')[0] + ':' + p.split(':')[1].split(',')[0].trim().split(' ').slice(0, 3).join(' '));

  add('parse: reads keys and ignores comments', () => parseFlagKeys('export const flags = {\n  // x: import.meta.env.A\n  one: import.meta.env.A === \'true\',\n  two:   import.meta.env.B !== \'false\',\n} as const;').join(','), 'one,two');
  add('clean registry passes', () => findProblems(keys, reg(['alpha'], { beta: '2027-01-31' })).length, 0);
  add('new key without a date FAILS and names the key', () => findProblems(keys, reg(['alpha'], {})).join('|').startsWith('beta: has no expiry'), true);
  add('bad date FAILS (not a calendar day)', () => findProblems(keys, reg(['alpha'], { beta: '2027-02-30' })).length, 1);
  add('bad date FAILS (wrong shape)', () => findProblems(keys, reg(['alpha'], { beta: '31/01/2027' })).length, 1);
  add('key in both lists FAILS', () => findProblems(keys, reg(['alpha', 'beta'], { beta: '2027-01-31' })).join('|').includes('both'), true);
  add('stale grandfathered entry FAILS', () => findProblems(keys, reg(['alpha', 'beta', 'gone'], {})).join('|').includes('gone: stale'), true);
  add('stale expires entry FAILS', () => findProblems(keys, reg(['alpha', 'beta'], { gone: '2027-01-31' })).join('|').includes('gone: stale'), true);
  add('list-expired splits past from future and counts undated', () => JSON.stringify(listExpired(reg(['alpha'], { beta: '2026-01-01', gamma: '2099-01-01' }), '2026-12-15')), '{"today":"2026-12-15","expired":[{"key":"beta","expires":"2026-01-01"}],"undated":1}');
  add('list-expired: a date equal to today is not yet expired', () => listExpired(reg([], { beta: '2026-12-15' }), '2026-12-15').expired.length, 0);
  add('probs helper is wired', () => probs(reg(['alpha'], {})).length, 1);

  // Drive main() for the exit codes, with real files nowhere near the tree.
  const silent = { out: () => {}, err: () => {} };
  add('exit: unknown argument is 2', () => main(['--nope'], silent), 2);
  add('exit: missing flags file is 2, not 1', () => main(['--flags', '/nonexistent/x.ts'], silent), 2);
  add('exit: the live tree passes with 0', () => main([], silent), 0);
  add('exit: bad --today is 2', () => main(['--list-expired', '--today', 'soon'], silent), 2);

  let failed = 0;
  for (const c of cases) {
    let got;
    try {
      got = await c.fn();
    } catch (error) {
      got = 'threw: ' + error.message;
    }
    const ok = got === c.expected;
    if (!ok) failed++;
    console.log((ok ? 'ok  ' : 'FAIL') + '  ' + c.name + (ok ? '' : '  (expected ' + JSON.stringify(c.expected) + ', got ' + JSON.stringify(got) + ')'));
  }
  if (failed > 0) {
    console.error('FAIL self-test -- ' + failed + ' of ' + cases.length);
    return false;
  }
  console.log('PASS self-test -- ' + cases.length + ' cases.');
  return true;
}

if (isEntryPoint(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
