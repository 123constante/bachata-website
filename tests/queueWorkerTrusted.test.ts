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
  // Invariant over every step after the branch checkout: no branch script, no branch lifecycle code.
  for (const s of prep < 0 ? [] : steps.slice(prep + 1)) {
    for (const l of lines(s.run)) {
      if (/\bnode\b[^#]*\bscripts\//.test(l) && !/\bnode "?\$RUNNER_TEMP\//.test(l)) {
        out.push(`step "${s.name}": branch script run: ${l}`);
      }
      if (/\bnpm (i|ci|install|run)\b/.test(l)) {
        const temp = /--prefix "\$RUNNER_TEMP/.test(l);
        const noScripts = /--ignore-scripts/.test(l) && !hasSecret(s);
        if (!temp && !noScripts) out.push(`step "${s.name}": npm without --prefix "$RUNNER_TEMP or a secret-free --ignore-scripts: ${l}`);
      }
    }
  }
  const branchDeps = idx((s) => s.name === 'Install branch deps (no secrets, no scripts)');
  const firstSecretAfterPrep = idx((s) => hasSecret(s) && steps.indexOf(s) > prep);
  if (branchDeps < 0 || branchDeps < prep || (firstSecretAfterPrep >= 0 && branchDeps > firstSecretAfterPrep)) {
    out.push('no secret-free "Install branch deps" step between "Prepare the branch" and the first secret step');
  }
  // Checkpoint: the workflow's own commit/push must not run branch .githooks (GH_TOKEN in env).
  const ckpt = steps.find((s) => /^Checkpoint and report/.test(s.name ?? ''));
  for (const l of lines(ckpt?.run)) {
    if (/\bgit\b.*\b(commit|push)\b/.test(l) && !/git -c core\.hooksPath=\/dev\/null (commit|push)\b/.test(l)) {
      out.push(`checkpoint git without core.hooksPath=/dev/null: ${l}`);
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
    expect(violations(mutant).join('\n')).toMatch(/branch script run/);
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

  it('rejects branch deps installed with lifecycle scripts on, or with a secret in env', () => {
    const noFlag = SRC.replace('npm ci --ignore-scripts --no-audit --no-fund', 'npm ci --no-audit --no-fund');
    expect(noFlag).not.toBe(SRC);
    expect(violations(noFlag).join('\n')).toMatch(/npm without --prefix/);
    const withSecret = SRC.replace(
      /(- name: Install branch deps \(no secrets, no scripts\)\r?\n)/,
      '$1        env:\n          GH_TOKEN: ${{ secrets.BOT_PR_TOKEN }}\n',
    );
    expect(withSecret).not.toBe(SRC);
    expect(violations(withSecret).join('\n')).toMatch(/npm without --prefix/);
  });

  it('rejects a missing branch deps step', () => {
    const mutant = SRC.replace('Install branch deps (no secrets, no scripts)', 'Install deps');
    expect(violations(mutant).join('\n')).toMatch(/no secret-free "Install branch deps"/);
  });

  it('rejects a checkpoint commit or push without core.hooksPath=/dev/null', () => {
    for (const verb of ['commit', 'push']) {
      const mutant = SRC.replace(`git -c core.hooksPath=/dev/null ${verb}`, `git ${verb}`);
      expect(mutant).not.toBe(SRC);
      expect(violations(mutant).join('\n')).toMatch(/checkpoint git without core\.hooksPath/);
    }
  });

  it('rejects query options without settingSources: []', () => {
    const runner = RUNNER.replace(/^\s*settingSources: \[\],\r?\n/m, '');
    expect(runner).not.toBe(RUNNER);
    expect(violations(SRC, runner).join('\n')).toMatch(/settingSources/);
  });
});
