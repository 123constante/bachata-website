// The merge lane uses the bot credential: the two merge steps read secrets.BOT_PR_TOKEN exactly,
// with no fallback, and never the run's own token.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

type Step = { run?: string; env?: Record<string, string> };

const BOT = '${{ secrets.BOT_PR_TOKEN }}';
const LANES = [
  { file: 'autopilot.yml', runs: /scripts\/autopilot-step\.mjs/, env: 'AUTOMERGE_TOKEN' },
  { file: 'bot-automerge.yml', runs: /gh pr merge --auto/, env: 'GH_TOKEN' },
];

const steps = (file: string): Step[] => {
  const wf = parse(readFileSync(path.resolve(__dirname, '../.github/workflows', file), 'utf8'));
  return Object.values(wf.jobs as Record<string, { steps?: Step[] }>).flatMap((j) => j.steps ?? []);
};

const problem = (value: string | undefined): string | null => {
  if (/github\.token|GITHUB_TOKEN/i.test(value ?? '')) return 'uses the run token';
  return value === BOT ? null : 'is not the bot secret';
};

describe('merge step credential', () => {
  for (const lane of LANES) {
    it(`${lane.file}: ${lane.env} is secrets.BOT_PR_TOKEN`, () => {
      const merge = steps(lane.file).filter((s) => lane.runs.test(s.run ?? ''));
      expect(merge.length).toBe(1);
      expect(problem(merge[0].env?.[lane.env])).toBeNull();
    });
  }
  it('rejects the run token, a fallback to it, another secret and a missing value', () => {
    for (const bad of [
      '${{ github.token }}',
      '${{ secrets.GITHUB_TOKEN }}',
      '${{ secrets.BOT_PR_TOKEN || github.token }}',
      '${{ secrets.OTHER }}',
      '',
      undefined,
    ]) {
      expect(problem(bad), String(bad)).not.toBeNull();
    }
  });
});
