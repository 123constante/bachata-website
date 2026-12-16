#!/usr/bin/env node
/**
 * Years-dancing formatter guard (years-dancing W1, S8). ONE module owns the
 * public "how long have you been dancing" text: src/lib/yearsDancing.ts. This
 * fails when any other src file (tests excluded) builds that text itself:
 *   - the literal 'Under 1 year'
 *   - `years === 1 ? 'year'`
 *   - plural(..., 'year') on a line that says "dancing"
 *   - `currentYear - ...dance_started_year`
 *   - `getFullYear() - ...years` (a display subtraction)
 * Files in DEBT print it today and W4 migrates them; the list can only
 * shrink: a NEW file fails, and a DEBT file that no longer matches fails
 * (stale: delete it from the list).
 *
 *   node scripts/check-years-dancing-formatter.mjs
 *   node scripts/check-years-dancing-formatter.mjs --self-test
 *
 * Exit: 0 pass, 1 contract violated, 2 the guard could not run.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isEntryPoint } from './lib/entry-point.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OWNER = 'src/lib/yearsDancing.ts';

/** debt: W4 migrated the dancerPublicProfile printer behind flags.yearsLadder (flag-OFF branch still prints old text); W4b migrated public-page/model.ts and DancerPageM1.tsx behind the flag too, but their OFF branches still offend, so entries stay; delete each entry with its OFF branch when the flag is removed. W4d (DancerCards) added no entry: it prints through the lib. */
const DEBT = [
  'src/modules/profile/dancerPublicProfile.ts', // :231
  'src/modules/dancer-app/public-page/model.ts', // :363
  'src/modules/dancer-app/public-page/DancerPageM1.tsx', // :77,138
  'src/modules/person-page/facts/index.ts', // :78
  'src/components/profile/DancerProfileGrid.tsx', // :24
  'src/modules/dancer-app/screens/onboarding/modelV3.ts', // :14
];

const PATTERNS = [
  { name: "'Under 1 year' literal", re: /['"`]Under 1 year/ },
  { name: "n === 1 ? 'year'", re: /\w+\s*===\s*1\s*\?\s*['"`]years?\b/ },
  { name: "plural(.., 'year') near dancing", re: /plural\(.*'year'.*dancing|dancing.*plural\(.*'year'/ },
  { name: 'currentYear - dance_started_year', re: /[\w.()]+\s*-\s*[\w.]*dance_started_year\b(?!['"`])/ },
  { name: 'getFullYear() - years (display)', re: /getFullYear\(\)\s*-\s*[\w.]*years/ },
  { name: '`N years dancing` template', re: /\}\s*years?\s+dancing/ },
];

class CannotRun extends Error {}

const isComment = (line) => /^\s*(\/\/|\*|\/\*)/.test(line);
const isTest = (p) => /(^|\/)__tests__\//.test(p) || /\.test\.[tj]sx?$/.test(p);

/** files: [{ path (posix, repo-relative), text }] -> { offenders, stale } */
function scan(files, debt = DEBT) {
  const hits = new Map();
  for (const f of files) {
    if (f.path === OWNER || isTest(f.path)) continue;
    const lines = f.text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (isComment(lines[i])) continue;
      for (const p of PATTERNS) {
        if (p.re.test(lines[i])) {
          if (!hits.has(f.path)) hits.set(f.path, []);
          hits.get(f.path).push(f.path + ':' + (i + 1) + ' ' + p.name);
        }
      }
    }
  }
  const offenders = [];
  for (const [file, list] of hits) if (!debt.includes(file)) offenders.push(...list);
  const stale = debt.filter((d) => !hits.has(d));
  return { offenders, stale };
}

function walk(dir, out) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(full);
  }
}

function readTree(root) {
  try {
    const abs = [];
    walk(path.join(root, 'src'), abs);
    return abs.map((a) => ({ path: path.relative(root, a).split(path.sep).join('/'), text: readFileSync(a, 'utf8') }));
  } catch (error) {
    throw new CannotRun('cannot read src: ' + error.message);
  }
}

/** Owns the exit code: 0 pass, 1 violated, 2 could not run. */
export async function main(argv = [], deps = {}) {
  const { out = console.log, err = console.error, canary = selfTest, readFiles = () => readTree(ROOT), debt = DEBT } = deps ?? {};
  for (const a of argv) {
    if (a !== '--self-test') {
      err('Unknown argument: ' + a + '. Known: --self-test');
      return 2;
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
  let files;
  try {
    files = readFiles();
  } catch (error) {
    err('Years-dancing guard COULD NOT RUN: ' + error.message);
    return 2;
  }
  if (!files.some((f) => f.path === OWNER)) {
    err('Years-dancing guard COULD NOT RUN: ' + OWNER + ' not found (measured nothing).');
    return 2;
  }
  const { offenders, stale } = scan(files, debt);
  if (offenders.length > 0 || stale.length > 0) {
    err('Years-dancing guard FAILED. Use src/lib/yearsDancing.ts instead of formatting years yourself:');
    for (const o of offenders) err('  - ' + o);
    for (const s of stale) err('  - stale DEBT entry (no longer prints years itself), delete it: ' + s);
    return 1;
  }
  out('Years-dancing guard passed (' + files.length + ' files, ' + debt.length + ' debt files).');
  return 0;
}

async function selfTest() {
  const cases = [];
  const add = (name, fn, expected) => cases.push({ name, fn, expected });
  const f = (p, text) => ({ path: p, text });
  const owner = f(OWNER, "return 'Under 1 year';");
  const debt = ['src/old.ts'];
  const bad = (text, p = 'src/new.tsx') => scan([owner, f(p, text)], debt).offenders.length;

  add('clean file passes', () => bad('const a = 1;'), 0);
  add("'Under 1 year' in a new file FAILS", () => bad("const t = 'Under 1 year';"), 1);
  add("years === 1 ? 'year' FAILS", () => bad("x = years === 1 ? 'year' : 'years'"), 1);
  add('plural near dancing FAILS', () => bad("`${plural(n, 'year')} dancing`"), 1);
  add('plural for teaching passes', () => bad("`${plural(n, 'year')} teaching`"), 0);
  add('currentYear - dance_started_year FAILS', () => bad('currentYear - p.dance_started_year'), 1);
  add('unspaced currentYear-dance_started_year FAILS', () => bad('currentYear-p.dance_started_year'), 1);
  add('a hyphenated test id passes', () => bad('<div data-testid="field-dance_started_year">'), 0);
  add('getFullYear() - years FAILS', () => bad('new Date().getFullYear() - exp.years'), 1);
  add('comment lines are ignored', () => bad("// 'Under 1 year' is the wording"), 0);
  add('tests are ignored', () => bad("expect(t).toBe('Under 1 year')", 'src/a/__tests__/x.test.ts'), 0);
  add('the owner module is exempt', () => scan([owner], debt).offenders.length, 0);
  add('a DEBT file may still print', () => scan([owner, f('src/old.ts', "'Under 1 year'")], debt).offenders.length, 0);
  add('a DEBT file that stopped printing is stale', () => scan([owner, f('src/old.ts', 'ok')], debt).stale.join(), 'src/old.ts');

  const silent = { out: () => {}, err: () => {} };
  add('exit: unknown argument is 2', () => main(['--nope'], silent), 2);
  add('exit: unreadable tree is 2', () => main([], { ...silent, readFiles: () => { throw new CannotRun('boom'); } }), 2);
  add('exit: tree without the owner module is 2', () => main([], { ...silent, readFiles: () => [f('src/a.ts', '')] }), 2);
  add('exit: the live tree passes with 0', () => main([], silent), 0);
  const dbt = ['src/old.ts'];
  const tree = (extra) => () => [owner, f('src/old.ts', "'Under 1 year'"), ...extra];
  add('exit: clean tree with its debt file is 0', () => main([], { ...silent, debt: dbt, readFiles: tree([]) }), 0);
  add('exit: planted violation in a new file is 1', () => main([], { ...silent, debt: dbt, readFiles: tree([f('src/planted.tsx', "const t = 'Under 1 year';")]) }), 1);
  add('thisYear - row.dance_started_year FAILS', () => bad('thisYear - row.dance_started_year'), 1);
  add('Date().getFullYear() - p.dance_started_year FAILS', () => bad('new Date().getFullYear() - p.dance_started_year'), 1);
  add("n === 1 ? \"year\" FAILS", () => bad('n === 1 ? "year" : "years"'), 1);
  add('${n} years dancing FAILS', () => bad('`${n} years dancing`'), 1);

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
