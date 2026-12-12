#!/usr/bin/env node
/**
 * STAY-CLEAN GUARD -- a PR that adds unused code goes red (Knip).
 *
 * WHAT IT DOES. Runs Knip (pinned) over the repo with knip.json, turns every
 * finding into a stable key -- kind|file|name, no line or column, so an edit
 * above a finding does not move it -- and compares the set with the committed
 * baseline (scripts/knip-baseline.json).
 *
 *   key in the run, not in the baseline   NEW unused code -> exit 1, each named
 *   key in the baseline, not in the run   cleaned up -> still a pass, count printed
 *
 * Today's findings are the baseline and do not fail. To accept a REAL exception
 * (something knip cannot see is used), run `--update` and say why in the PR. A
 * false positive belongs in knip.json, not in the baseline.
 *
 * HOW IT REFUSES TO GO BLIND (exit 2, never 0):
 *   - knip exits non-zero despite --no-exit-code (a config failed to load,
 *     a crash), or prints no parseable JSON report;
 *   - the report has no `issues` array;
 *   - the run found NOTHING while the baseline is non-empty. A repo does not go
 *     from hundreds of findings to zero in one PR; an empty report is far more
 *     likely to be a knip that analysed nothing. If it really happened, run
 *     --update and the baseline becomes empty too;
 *   - the baseline file is missing or unreadable.
 *
 * KNIP_ENV. knip LOADS some config files to find their entries. Two Playwright
 * configs throw at load time without env (they refuse to run without a target),
 * and app/routes.ts registers the people/legal list routes only behind build
 * flags -- unset, those route modules read as unused files. The env below is
 * fixed here, not inherited, so CI and a laptop see the same graph. None of it
 * is a secret: the E2E "key" is an unsigned placeholder carrying only the E2E
 * project ref the config insists on; nothing is started and nothing connects.
 *
 * Local:  node scripts/check-knip.mjs              (check)
 *         node scripts/check-knip.mjs --update     (rewrite the baseline)
 *         node scripts/check-knip.mjs --self-test  (canary, no knip run)
 * CI:     .github/workflows/knip-guard.yml
 *
 * Exit: 0 pass, 1 new unused code (contract violated), 2 could not measure.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isEntryPoint } from './lib/entry-point.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASELINE_PATH = path.join(ROOT, 'scripts', 'knip-baseline.json');
const KNIP_VERSION = '6.48.0';

const E2E_REF = 'srrpvuxldthwumzrngla';
const placeholderJwt = () =>
  'knip.' + Buffer.from(JSON.stringify({ ref: E2E_REF })).toString('base64url') + '.placeholder';

export const KNIP_ENV = {
  VITE_ENABLE_PEOPLE_SSR: 'true',
  VITE_ENABLE_SITE_HEADS_SSR: 'true',
  INSPECT_BASE_URL: 'http://127.0.0.1:9',
  INSPECT_STATE: 'knip-placeholder.json',
  E2E_SUPABASE_URL: `https://${E2E_REF}.supabase.co`,
  E2E_SUPABASE_ANON_KEY: placeholderJwt(),
};

/** The guard could not measure what it promised. Exit 2, never 0. */
class CannotMeasure extends Error {}

/**
 * Report -> sorted unique keys. Every array-valued field of an issue row is a
 * finding kind; each item is an object with `name`, or (duplicates) an array of
 * such objects. `kind|file|name` -- the file is the row's file (package.json for
 * dependency kinds), so a key never carries a line number.
 */
export function toKeys(report) {
  if (!report || !Array.isArray(report.issues)) {
    throw new CannotMeasure('knip report has no "issues" array');
  }
  const keys = new Set();
  for (const row of report.issues) {
    if (!row || typeof row.file !== 'string') {
      throw new CannotMeasure('knip issue row without a "file": ' + JSON.stringify(row).slice(0, 200));
    }
    for (const [kind, items] of Object.entries(row)) {
      if (kind === 'owners' || !Array.isArray(items)) continue;
      for (const item of items) {
        let name;
        if (Array.isArray(item)) {
          name = item.map((d) => d && d.name).filter(Boolean).sort().join('=');
        } else if (item && typeof item.name === 'string') {
          const parent = item.namespace || item.parentSymbol;
          name = parent ? `${parent}.${item.name}` : item.name;
        }
        if (!name) {
          throw new CannotMeasure(`knip ${kind} finding without a name in ${row.file}: ${JSON.stringify(item).slice(0, 200)}`);
        }
        keys.add(`${kind}|${row.file}|${name}`);
      }
    }
  }
  return [...keys].sort();
}

/** Pure comparison. */
export function compare(found, baseline) {
  const base = new Set(baseline);
  const now = new Set(found);
  return {
    added: found.filter((k) => !base.has(k)),
    gone: baseline.filter((k) => !now.has(k)),
  };
}

/** Sorted, one key per line, so a diff of the baseline reads as a list. */
export function formatBaseline(keys) {
  const sorted = [...new Set(keys)].sort();
  if (sorted.length === 0) return '[]\n';
  return '[\n' + sorted.map((k) => '  ' + JSON.stringify(k)).join(',\n') + '\n]\n';
}

export function parseBaseline(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new CannotMeasure('baseline is not valid JSON: ' + error.message);
  }
  if (!Array.isArray(parsed) || !parsed.every((k) => typeof k === 'string')) {
    throw new CannotMeasure('baseline must be a JSON array of strings');
  }
  return parsed;
}

function defaultRunKnip() {
  const res = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['--yes', `knip@${KNIP_VERSION}`, '--reporter', 'json', '--no-exit-code'],
    { cwd: ROOT, shell: process.platform === 'win32', env: { ...process.env, ...KNIP_ENV }, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  );
  return { status: res.status, error: res.error, stdout: res.stdout || '', stderr: res.stderr || '' };
}

/** Run -> parsed report, or CannotMeasure. */
export function readReport(run) {
  if (run.error) throw new CannotMeasure('could not start knip: ' + run.error.message);
  if (run.status !== 0) {
    throw new CannotMeasure(`knip exited ${run.status} (with --no-exit-code, so it failed, not found issues):\n${run.stderr.trim()}`);
  }
  const text = run.stdout.trim();
  if (!text) throw new CannotMeasure('knip printed no JSON report');
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new CannotMeasure('knip output is not JSON: ' + error.message + '\n' + text.slice(0, 300));
  }
}

const DEFAULT_DEPS = {
  runKnip: defaultRunKnip,
  readBaseline: () => readFileSync(BASELINE_PATH, 'utf8'),
  writeBaseline: (text) => writeFileSync(BASELINE_PATH, text),
  out: (line) => console.log(line),
  err: (line) => console.error(line),
};

/** The exit owner. Returns 0 / 1 / 2; never calls process.exit. */
export async function main(argv, deps = {}) {
  const d = { ...DEFAULT_DEPS, ...deps };
  if (argv.includes('--self-test')) return selfTest(d);
  try {
    const found = toKeys(readReport(d.runKnip()));

    if (argv.includes('--update')) {
      d.writeBaseline(formatBaseline(found));
      d.out(`knip baseline rewritten: ${found.length} keys -> scripts/knip-baseline.json`);
      return 0;
    }

    let raw;
    try {
      raw = d.readBaseline();
    } catch (error) {
      throw new CannotMeasure('cannot read scripts/knip-baseline.json: ' + error.message);
    }
    const baseline = parseBaseline(raw);
    if (found.length < 1 && baseline.length > 0) {
      throw new CannotMeasure(
        `knip reported NO findings against a baseline of ${baseline.length}: treating as a run that analysed nothing. ` +
          'If the repo really is clean, run --update.',
      );
    }

    const { added, gone } = compare(found, baseline);
    d.out(`knip: ${found.length} findings, baseline ${baseline.length}.`);
    if (gone.length > 0) {
      d.out(`${gone.length} baseline finding(s) no longer present (cleaned up). Run --update to shrink the baseline.`);
    }
    if (added.length > 0) {
      d.err(`FAIL: ${added.length} new unused-code finding(s) (kind | file | name):`);
      for (const k of added) d.err('  ' + k.split('|').join('  |  '));
      d.err('Remove the unused code. A false positive: fix knip.json. A real exception: run');
      d.err('`node scripts/check-knip.mjs --update` and say why in the PR.');
      return 1;
    }
    d.out('PASS: no new unused code.');
    return 0;
  } catch (error) {
    if (error instanceof CannotMeasure) {
      d.err('CANNOT MEASURE (exit 2): ' + error.message);
      return 2;
    }
    d.err('CANNOT MEASURE (exit 2), unexpected error: ' + (error && error.stack ? error.stack : error));
    return 2;
  }
}

// ---------------------------------------------------------------------------
// Canary: drives main() with an injected knip run and baseline. No knip, no
// network, no filesystem.
// ---------------------------------------------------------------------------
function selfTest(d) {
  const row = (file, extra) => ({
    file, owners: [], files: [], exports: [], types: [], dependencies: [], duplicates: [], ...extra,
  });
  const OLD = { issues: [row('src/a.ts', { exports: [{ name: 'oldThing', line: 3, col: 1, pos: 9 }] })] };
  const OLD_MOVED = { issues: [row('src/a.ts', { exports: [{ name: 'oldThing', line: 40, col: 7, pos: 900 }] })] };
  const NEW = {
    issues: [
      row('src/a.ts', { exports: [{ name: 'oldThing', line: 3 }] }),
      row('src/throwaway.ts', { files: [{ name: 'src/throwaway.ts' }] }),
    ],
  };
  const DUPES = { issues: [row('src/b.ts', { duplicates: [[{ name: 'default' }, { name: 'B' }]] })] };
  const ok = (report) => () => ({ status: 0, stdout: JSON.stringify(report), stderr: '' });
  const BASE = formatBaseline(['exports|src/a.ts|oldThing']);

  const run = (argv, runKnip, baselineText, sink) =>
    main(argv, {
      runKnip,
      readBaseline: () => {
        if (baselineText === null) throw new Error('ENOENT');
        return baselineText;
      },
      writeBaseline: (t) => sink && sink.push(t),
      out: (l) => sink && sink.push(l),
      err: (l) => sink && sink.push(l),
    });

  const cases = [
    // THE EXIT-CODE CONTRACT ITSELF, each case pinned to the branch that produced it.
    ['an old finding passes (0)', async () => (await run([], ok(OLD), BASE)) === 0],
    ['an old finding on a moved line still passes (0): keys carry no line', async () => (await run([], ok(OLD_MOVED), BASE)) === 0],
    [
      'a new unused file fails (1) and is named',
      async () => {
        const lines = [];
        const code = await run([], ok(NEW), BASE, lines);
        return code === 1 && lines.some((l) => l.includes('files') && l.includes('src/throwaway.ts'));
      },
    ],
    [
      'a cleaned-up finding passes (0) and is counted',
      async () => {
        const lines = [];
        const code = await run([], ok({ issues: [row('src/z.ts', { types: [{ name: 'T' }] })] }), formatBaseline(['exports|src/a.ts|oldThing', 'types|src/z.ts|T']), lines);
        return code === 0 && lines.some((l) => l.startsWith('1 baseline finding'));
      },
    ],
    ['knip non-zero exit is 2 (config failed to load)', async () => (await run([], () => ({ status: 2, stdout: '{"issues":[]}', stderr: 'ERROR: Error loading x' }), BASE)) === 2],
    ['knip could not start is 2', async () => (await run([], () => ({ error: new Error('ENOENT npx'), status: null, stdout: '', stderr: '' }), BASE)) === 2],
    ['no JSON output is 2', async () => (await run([], () => ({ status: 0, stdout: '', stderr: '' }), BASE)) === 2],
    ['garbage output is 2', async () => (await run([], () => ({ status: 0, stdout: 'Segmentation fault', stderr: '' }), BASE)) === 2],
    ['report without issues array is 2', async () => (await run([], () => ({ status: 0, stdout: '{"files":[]}', stderr: '' }), BASE)) === 2],
    ['empty result against a non-empty baseline is 2, never a pass', async () => (await run([], ok({ issues: [] }), BASE)) === 2],
    ['empty result against an empty baseline is 0', async () => (await run([], ok({ issues: [] }), '[]\n')) === 0],
    ['missing baseline is 2', async () => (await run([], ok(OLD), null)) === 2],
    ['corrupt baseline is 2', async () => (await run([], ok(OLD), '{"not":"array"}')) === 2],
    ['a nameless finding is 2, not silently dropped', async () => (await run([], ok({ issues: [row('src/a.ts', { exports: [{ line: 1 }] })] }), BASE)) === 2],
    [
      '--update writes a sorted one-key-per-line baseline and exits 0',
      async () => {
        const sink = [];
        const code = await run(['--update'], ok(NEW), BASE, sink);
        const written = sink.find((s) => s.startsWith('['));
        return (
          code === 0 &&
          written === '[\n  "exports|src/a.ts|oldThing",\n  "files|src/throwaway.ts|src/throwaway.ts"\n]\n'
        );
      },
    ],
    ['duplicates key is order-independent', async () => toKeys(DUPES)[0] === 'duplicates|src/b.ts|B=default'],
  ];

  return (async () => {
    let failed = 0;
    for (const [name, fn] of cases) {
      let pass = false;
      try {
        pass = (await fn()) === true;
      } catch (error) {
        d.err(`  threw: ${error.message}`);
      }
      d.out(`${pass ? 'ok  ' : 'FAIL'} ${name}`);
      if (!pass) failed += 1;
    }
    if (failed > 0) {
      d.err(`self-test: ${failed} of ${cases.length} cases failed`);
      return 1;
    }
    d.out(`self-test: all ${cases.length} cases passed`);
    return 0;
  })();
}

// Realpath-to-realpath (scripts/lib/entry-point.mjs), never a raw argv compare.
if (isEntryPoint(import.meta.url)) {
  // process.exitCode, never process.exit(): exit truncates buffered stdout on CI.
  process.exitCode = await main(process.argv.slice(2));
}
