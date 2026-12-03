import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertGotoPath, assertNotDestructive, parseSteps } from '../e2e/inspect/lib/steps';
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
  });
  describe('email match', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inspect-'));
    const state = path.join(dir, 'state.json');
    fs.writeFileSync(state, JSON.stringify({ origins: [{ origin: 'https://x', localStorage: [{ name: 'sb-abc-auth-token', value: JSON.stringify({ user: { email: 'walk@example.com' } }) }] }] }));
    const base = { INSPECT_WALK_ACCOUNT: '1', INSPECT_STATE: state };
    it('throws when INSPECT_WALK_EMAIL is missing', () => {
      expect(() => assertTestAccount(base)).toThrow(/INSPECT_WALK_EMAIL/);
    });
    it('throws when the signed-in email differs', () => {
      expect(() => assertTestAccount({ ...base, INSPECT_WALK_EMAIL: 'real@example.com' })).toThrow(/not INSPECT_WALK_EMAIL/);
    });
    it('passes when it matches', () => {
      expect(() => assertTestAccount({ ...base, INSPECT_WALK_EMAIL: 'walk@example.com' })).not.toThrow();
    });
  });
});

describe('destructive taps', () => {
  it('refuses on element text or aria-label, passes Save', () => {
    expect(() => assertNotDestructive('Delete event')).toThrow(/destructive/);
    expect(() => assertNotDestructive('Save', 'Archive item')).toThrow(/destructive/);
    expect(() => assertNotDestructive('Cancel order')).toThrow(/destructive/);
    expect(() => assertNotDestructive('Save', null)).not.toThrow();
  });
  it('parseSteps rejects allowDestructive and a non-WALK row', () => {
    expect(() => parseSteps([{ tap: 'Delete event', allowDestructive: true }])).toThrow(/allowDestructive/);
    expect(() => parseSteps([{ tap: 'Save', row: 'Real person' }])).toThrow(/row/);
    expect(parseSteps([{ tap: 'Save', row: 'WALK Party' }])).toHaveLength(1);
  });
});

describe('goto path', () => {
  it('accepts only a single-slash path', () => {
    expect(() => assertGotoPath('/organiser/events')).not.toThrow();
    for (const bad of ['https://evil.com', '//evil.com', 'evil.com', 'javascript:alert(1)', '/\\evil.com']) {
      expect(() => assertGotoPath(bad)).toThrow(/goto/);
      expect(() => parseSteps([{ goto: bad }])).toThrow(/goto/);
    }
  });
});
