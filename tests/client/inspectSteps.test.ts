import { describe, expect, it } from 'vitest';
import { parseSteps } from '../e2e/inspect/lib/steps';
import { assertTestAccount, assertWalkValue } from '../e2e/inspect/lib/walkGuard';

describe('parseSteps', () => {
  it('accepts every step type', () => {
    const steps = parseSteps([
      { goto: '/x' }, { tap: 'Save', exact: true, nth: 1 }, { fill: '#a', value: 'WALK a' }, { shot: 's' },
      { doubleTap: 'Save' }, { longInput: '#a', chars: 50 }, { offline: true }, { reloadMidSave: 'Save' },
      { badInput: '#a', kind: 'rtl' },
    ]);
    expect(steps).toHaveLength(9);
  });
  it('rejects an unknown step with a clear message', () => {
    expect(() => parseSteps([{ dance: 1 }])).toThrow(/steps\[0\]: unknown step type/);
  });
  it('rejects a bad badInput kind and a non-array', () => {
    expect(() => parseSteps([{ badInput: '#a', kind: 'nope' }])).toThrow(/badInput/);
    expect(() => parseSteps({})).toThrow(/array/);
  });
});

describe('walkGuard', () => {
  it('passes WALK values and throws on anything else', () => {
    expect(() => assertWalkValue('WALK x')).not.toThrow();
    expect(() => assertWalkValue('real name')).toThrow(/WALK/);
  });
  it('assertTestAccount throws without the env var', () => {
    expect(() => assertTestAccount({})).toThrow(/INSPECT_WALK_ACCOUNT/);
    expect(() => assertTestAccount({ INSPECT_WALK_ACCOUNT: '1' })).not.toThrow();
  });
});
