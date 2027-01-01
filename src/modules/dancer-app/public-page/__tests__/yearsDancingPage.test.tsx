// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../../../tests/client/jsdomPolyfills';
import { yearsDancingText } from '@/lib/yearsDancing';

const flag = vi.hoisted(() => ({ yearsLadder: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'yearsLadder' ? flag.yearsLadder : (t as never)[k]) }) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, authStatus: 'ready' }) }));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: false }));

import { buildPublicDancerPage, NO_EXTRAS } from '../model';
import { dancerPageFieldsFlag } from '../dancerPageFieldsFlag';
import { PublicDancerPageV2 } from '../PublicDancerPageV2';
import { SHAPES } from './shapes';
import { mapDancerPublicProfile } from '@/modules/profile/dancerPublicProfile';

const NOW = new Date().getFullYear();
const YEARS: Array<number | null> = [2026, 2025, 2024, 1996, null, 1949, NOW + 1];
const viewOf = (y: number | null) =>
  mapDancerPublicProfile({ ...(SHAPES.photoless as object), dancing_role_details: y === null ? {} : { dance_started_year: y } } as never);
const m1Text = (y: number | null): string | null => {
  render(<MemoryRouter><PublicDancerPageV2 model={buildPublicDancerPage(viewOf(y), NO_EXTRAS)} pathname="/dancers/x" /></MemoryRouter>);
  const t = document.querySelector('[data-testid="m1-dancing"]')?.textContent ?? null;
  cleanup();
  return t;
};

beforeEach(() => { installJsdomPolyfills(); dancerPageFieldsFlag.on = true; flag.yearsLadder = true; });
afterEach(() => { cleanup(); dancerPageFieldsFlag.on = false; flag.yearsLadder = true; });

describe('flag ON: page model + M1 print the one wording', () => {
  it.each(YEARS)('stored start year %s', (y) => {
    const want = y === null ? null : yearsDancingText(y);
    expect(buildPublicDancerPage(viewOf(y), NO_EXTRAS).facts.dancing).toBe(want);
    const t = m1Text(y);
    if (want === null) expect(t).toBeNull();
    else expect(t).toContain(want);
  });
  it('never prints a bare 0', () => {
    expect(buildPublicDancerPage(viewOf(NOW), NO_EXTRAS).facts.dancing).toBe('Under 1 year');
    expect(m1Text(NOW)).not.toMatch(/^Dancing\s*0\b/);
  });
  it('keeps the experience object unchanged', () => {
    expect(buildPublicDancerPage(viewOf(NOW - 4), NO_EXTRAS).experience?.years).toBe(4);
  });
});

describe('flag OFF: today byte-for-byte', () => {
  beforeEach(() => { flag.yearsLadder = false; });
  it.each([
    [NOW, '0 years'], [NOW - 1, '1 year'], [NOW - 4, '4 years'], [1996, `${NOW - 1996} years`], [NOW + 1, null], [null, null],
  ] as Array<[number | null, string | null]>)('stored %s', (y, want) => {
    expect(buildPublicDancerPage(viewOf(y), NO_EXTRAS).facts.dancing).toBe(want);
  });
  it('M1 prints the old text', () => {
    expect(m1Text(NOW - 4)).toMatch(/4 years/);
  });
});
