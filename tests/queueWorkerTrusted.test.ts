// P144 R4: queue-worker.yml's trusted job must run the runner script from main, never the queue branch.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

type Step = { name?: string; run?: string; uses?: string };

const SRC = readFileSync('.github/workflows/queue-worker.yml', 'utf8');

function violations(src: string): string[] {
  const steps: Step[] = parse(src).jobs.work.steps;
  const out: string[] = [];
  const idx = (pred: (s: Step) => boolean) => steps.findIndex(pred);
  const prep = idx((s) => s.name === 'Prepare the branch');
  const copy = idx((s) => /cp scripts\/queue-sdk-worker\.mjs "\$RUNNER_TEMP\/queue-runner\//.test(s.run ?? ''));
  const install = steps.find((s) => s.name === 'Install the Agent SDK');
  const runStep = steps.find((s) => /queue-sdk-worker\.mjs/.test(s.run ?? '') && /^Run the worker/.test(s.name ?? ''));
  if (prep < 0) out.push('no "Prepare the branch" step');
  if (copy < 0 || copy > prep) out.push('runner copy step missing or not before "Prepare the branch"');
  const inst = install?.run ?? '';
  if (!/--ignore-scripts/.test(inst) || !/--prefix "\$RUNNER_TEMP\/queue-runner"/.test(inst)) {
    out.push('SDK install lacks --ignore-scripts or --prefix "$RUNNER_TEMP/queue-runner"');
  }
  const cmd = (runStep?.run ?? '').split('\n').map((l) => l.trim()).find((l) => /^node\b.*queue-sdk-worker\.mjs/.test(l)) ?? '';
  if (!/^node "?\$RUNNER_TEMP\//.test(cmd)) out.push(`worker command not from $RUNNER_TEMP: ${cmd || '(none)'}`);
  return out;
}

describe('queue-worker.yml runs the main copy of the runner (P144 R4)', () => {
  it('copy before branch checkout, SDK in RUNNER_TEMP with --ignore-scripts, run from RUNNER_TEMP', () => {
    expect(violations(SRC)).toEqual([]);
  });

  it('rejects the old command line (branch copy of the script)', () => {
    const mutant = SRC.replace('node "$RUNNER_TEMP/queue-runner/queue-sdk-worker.mjs"', 'node scripts/queue-sdk-worker.mjs');
    expect(mutant).not.toBe(SRC);
    expect(violations(mutant).join('\n')).toMatch(/worker command not from \$RUNNER_TEMP/);
  });

  it('rejects the old install line (branch tree, lifecycle scripts on)', () => {
    const mutant = SRC.replace(
      /npm i --prefix "\$RUNNER_TEMP\/queue-runner" --no-save --no-audit --no-fund --ignore-scripts/,
      'npm i --no-save --no-audit --no-fund',
    );
    expect(mutant).not.toBe(SRC);
    expect(violations(mutant).join('\n')).toMatch(/--ignore-scripts or --prefix/);
  });
});
