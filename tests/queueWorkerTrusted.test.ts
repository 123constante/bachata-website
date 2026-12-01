// P144 R4: queue-worker.yml's trusted job must run the runner script from main, never the queue branch.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

type Step = { name?: string; run?: string; uses?: string; env?: Record<string, string> };

const SRC = readFileSync('.github/workflows/queue-worker.yml', 'utf8');
const RUNNER = readFileSync('scripts/queue-sdk-worker.mjs', 'utf8');

const lines = (run?: string) => (run ?? '').split('\n').map((l) => l.trim());
const hasSecret = (s: Step) => Object.values(s.env ?? {}).some((v) => /secrets\./.test(String(v)));

// Every relative import of the runner ('./lib/entry-point.mjs') must be copied next to it.
function localImports(runner: string): string[] {
  return [...runner.matchAll(/^import\b[^'"]*from\s+['"]\.\/([^'"]+)['"]/gm)].map((m) => m[1]);
}

function violations(src: string, runner = RUNNER): string[] {
  const steps: Step[] = parse(src).jobs.work.steps;
  const out: string[] = [];
  const idx = (pred: (s: Step) => boolean) => steps.findIndex(pred);
  const prep = idx((s) => s.name === 'Prepare the branch');
  const copy = idx((s) => /cp scripts\/queue-sdk-worker\.mjs "\$RUNNER_TEMP\/queue-runner\//.test(s.run ?? ''));
  const install = steps.find((s) => s.name === 'Install the Agent SDK');
  const runStep = steps.find((s) => /queue-sdk-worker\.mjs/.test(s.run ?? '') && /^Run the worker/.test(s.name ?? ''));
  if (prep < 0) out.push('no "Prepare the branch" step');
  if (copy < 0 || copy > prep) out.push('runner copy step missing or not before "Prepare the branch"');
  const copyLines = copy < 0 ? [] : lines(steps[copy].run);
  for (const rel of ['queue-sdk-worker.mjs', ...localImports(runner)]) {
    const want = `cp scripts/${rel} "$RUNNER_TEMP/queue-runner/${rel}"`;
    if (!copyLines.includes(want)) out.push(`missing copy line: ${want}`);
  }
  const inst = install?.run ?? '';
  if (!/--ignore-scripts/.test(inst) || !/--prefix "\$RUNNER_TEMP\/queue-runner"/.test(inst)) {
    out.push('SDK install lacks --ignore-scripts or --prefix "$RUNNER_TEMP/queue-runner"');
  }
  const cmd = lines(runStep?.run).find((l) => /^node\b.*queue-sdk-worker\.mjs/.test(l)) ?? '';
  if (!/^node "?\$RUNNER_TEMP\//.test(cmd)) out.push(`worker command not from $RUNNER_TEMP: ${cmd || '(none)'}`);
  // Invariant over every step after the branch checkout (fix 2): nothing runs from the branch tree.
  // npm/npx/node only with --prefix "$RUNNER_TEMP or a $RUNNER_TEMP script path (a branch .npmrc
  // `git=` runs even under --ignore-scripts), and no write to $GITHUB_ENV / $GITHUB_PATH.
  for (const s of prep < 0 ? [] : steps.slice(prep + 1)) {
    for (const l of lines(s.run)) {
      if (/\b(npm|npx|node)\b/.test(l) && !/--prefix "\$RUNNER_TEMP/.test(l) && !/\b(npm|npx|node) "?\$RUNNER_TEMP\//.test(l)) {
        out.push(`step "${s.name}": npm/npx/node outside $RUNNER_TEMP: ${l}`);
      }
      if (/\$\{?(GITHUB_ENV|GITHUB_PATH)\b/.test(l)) out.push(`step "${s.name}": writes $GITHUB_ENV/$GITHUB_PATH after the branch checkout: ${l}`);
    }
  }
  // Checkpoint: the workflow's own commit/push must not run branch .githooks (GH_TOKEN in env).
  const ckpt = steps.find((s) => /^Checkpoint and report/.test(s.name ?? ''));
  for (const l of lines(ckpt?.run)) {
    if (/\bgit\b.*\b(commit|push)\b/.test(l) && !/git -c core\.hooksPath=\/dev\/null (commit|push)\b/.test(l)) {
      out.push(`checkpoint git without core.hooksPath=/dev/null: ${l}`);
    }
    for (const verb of ['status', 'add']) {
      if (new RegExp(`\\bgit\\b[^|&;]*\\b${verb}\\b`).test(l) && !new RegExp(`git -c core\\.hooksPath=/dev/null -c core\\.fsmonitor=false ${verb}\\b`).test(l)) {
        out.push(`checkpoint git ${verb} without hooksPath/fsmonitor override: ${l}`);
      }
    }
  }
  // The SDK must not load the branch checkout's .claude/settings.json (its hooks run branch code).
  const q = runner.slice(runner.indexOf('query({'));
  if (!/^\s*settingSources: \[\],/m.test(q.slice(0, q.indexOf('})) msgs')))) out.push('query options lack settingSources: []');
  return out;
}

describe('queue-worker.yml runs the main copy of the runner (P144 R4)', () => {
  it('copy before branch checkout, SDK in RUNNER_TEMP with --ignore-scripts, run from RUNNER_TEMP', () => {
    expect(violations(SRC)).toEqual([]);
  });

  it('the runner has a local import, so the derived copy check is not vacuous', () => {
    expect(localImports(RUNNER)).toContain('lib/entry-point.mjs');
  });

  it('rejects the old command line (branch copy of the script)', () => {
    const mutant = SRC.replace('node "$RUNNER_TEMP/queue-runner/queue-sdk-worker.mjs"', 'node scripts/queue-sdk-worker.mjs');
    expect(mutant).not.toBe(SRC);
    expect(violations(mutant).join('\n')).toMatch(/worker command not from \$RUNNER_TEMP/);
    expect(violations(mutant).join('\n')).toMatch(/npm\/npx\/node outside \$RUNNER_TEMP: node scripts\//);
  });

  it('rejects the old install line (branch tree, lifecycle scripts on)', () => {
    const mutant = SRC.replace(
      /npm i --prefix "\$RUNNER_TEMP\/queue-runner" --no-save --no-audit --no-fund --ignore-scripts/,
      'npm i --no-save --no-audit --no-fund',
    );
    expect(mutant).not.toBe(SRC);
    expect(violations(mutant).join('\n')).toMatch(/--ignore-scripts or --prefix/);
  });

  it('rejects a missing entry-point copy line', () => {
    const mutant = SRC.replace(/^.*cp scripts\/lib\/entry-point\.mjs.*\r?\n/m, '');
    expect(mutant).not.toBe(SRC);
    expect(violations(mutant).join('\n')).toMatch(/missing copy line: .*lib\/entry-point\.mjs/);
  });

  it('rejects a new runner import that is not copied', () => {
    const runner = RUNNER.replace("import { isEntryPoint } from './lib/entry-point.mjs';", "$&\nimport { x } from './lib/new.mjs';");
    expect(runner).not.toBe(RUNNER);
    expect(violations(SRC, runner).join('\n')).toMatch(/missing copy line: .*lib\/new\.mjs/);
  });

  it('rejects re-adding a branch npm ci step (fix 2)', () => {
    const mutant = SRC.replace(
      /(\r?\n)( {6}- name: Install the Agent SDK)/,
      '$1      - name: Install branch deps (no secrets, no scripts)$1        run: npm ci --ignore-scripts --no-audit --no-fund$1$1$2',
    );
    expect(mutant).not.toBe(SRC);
    expect(violations(mutant).join('\n')).toMatch(/Install branch deps.*npm\/npx\/node outside \$RUNNER_TEMP/);
  });

  it('rejects npx or a branch node script after the branch checkout', () => {
    const mutant = SRC.replace('node "$RUNNER_TEMP/queue-runner/queue-sdk-worker.mjs"', '$&\n          npx vitest run');
    expect(mutant).not.toBe(SRC);
    expect(violations(mutant).join('\n')).toMatch(/npm\/npx\/node outside \$RUNNER_TEMP: npx vitest run/);
  });

  it('rejects a $GITHUB_ENV or $GITHUB_PATH write after the branch checkout', () => {
    for (const f of ['GITHUB_ENV', 'GITHUB_PATH']) {
      const mutant = SRC.replace('echo "execution_file=$EXEC_FILE" >> "$GITHUB_OUTPUT"', `$&\n          echo "X=1" >> "$${f}"`);
      expect(mutant).not.toBe(SRC);
      expect(violations(mutant).join('\n')).toMatch(/writes \$GITHUB_ENV\/\$GITHUB_PATH/);
    }
  });

  it('rejects a checkpoint commit or push without core.hooksPath=/dev/null', () => {
    for (const verb of ['commit', 'push']) {
      const mutant = SRC.replace(`git -c core.hooksPath=/dev/null ${verb}`, `git ${verb}`);
      expect(mutant).not.toBe(SRC);
      expect(violations(mutant).join('\n')).toMatch(/checkpoint git without core\.hooksPath/);
    }
  });

  it('rejects checkpoint status or add without the hooksPath/fsmonitor override', () => {
    for (const verb of ['status --porcelain', 'add -A']) {
      const mutant = SRC.replace(`git -c core.hooksPath=/dev/null -c core.fsmonitor=false ${verb}`, `git ${verb}`);
      expect(mutant).not.toBe(SRC);
      expect(violations(mutant).join('\n')).toMatch(/without hooksPath\/fsmonitor override/);
    }
  });

  it('rejects query options without settingSources: []', () => {
    const runner = RUNNER.replace(/^\s*settingSources: \[\],\r?\n/m, '');
    expect(runner).not.toBe(RUNNER);
    expect(violations(SRC, runner).join('\n')).toMatch(/settingSources/);
  });
});
