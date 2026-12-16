// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { yearsDancingText } from '../yearsDancing';

const flag = vi.hoisted(() => ({ yearsLadder: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'yearsLadder' ? flag.yearsLadder : (t as never)[k]) }) };
});

import { buildPublicDancerPage, NO_EXTRAS } from '@/modules/dancer-app/public-page/model';
import { yearsDancingLine } from '@/modules/person-page/facts';
import { dancerCard } from '@/modules/person-page/worlds/dancer/model';
import { factsOf } from '@/modules/person-page/hub/model';
import { mapDancerPublicProfile } from '@/modules/profile/dancerPublicProfile';
import { SHAPES } from '@/modules/dancer-app/public-page/__tests__/shapes';
import { DancerProfileGrid } from '@/components/profile/DancerProfileGrid';

const NOW = new Date().getFullYear();
// Stored start years, as the view model hands them over: String(now - start), null when unset.
const STORED: Array<number | null> = [2026, 2025, 2024, 1996, null, 1949, 2027].map((y) => (y === null ? null : y));
const asView = (y: number | null) => (y === null ? null : String(NOW - y));
// The wording is a function of the stored year; tests pin the years relative to the browser year.
const expected = (y: number | null) => yearsDancingText(y);

const viewOf = (y: number | null) =>
  mapDancerPublicProfile({ ...(SHAPES.photoless as object), dancing_role_details: y === null ? {} : { dance_started_year: y } } as never);

const gridText = (dancer: ReturnType<typeof viewOf>): string | null => {
  const { container } = render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><DancerProfileGrid dancer={dancer} /></MemoryRouter></QueryClientProvider>);
  const t = container.textContent ?? '';
  cleanup();
  const m = t.match(/(Under 1 year|\d+ years?)/);
  return m ? m[1] : null;
};

afterEach(() => { cleanup(); flag.yearsLadder = true; });

describe('flag ON: every public printer prints one wording for the same stored year', () => {
  it.each(STORED)('stored start year %s', (y) => {
    const want = expected(y);
    const v = asView(y);
    const page = buildPublicDancerPage(viewOf(y), NO_EXTRAS);
    const world = dancerCard({ name: 'A', yearsDancing: v, contacts: [] } as never);
    const printed = {
      page: page.facts.dancing,
      factsLine: yearsDancingLine(v),
      world: world.years,
      hubFacts: factsOf(v, null).find((f) => /year/i.test(f)) ?? null,
      grid: gridText(viewOf(y)),
    };
    for (const [name, got] of Object.entries(printed)) expect(got, name).toBe(want);
  });

  it('never prints a bare "0"', () => {
    expect(yearsDancingLine('0')).toBe('Under 1 year');
    expect(yearsDancingLine('')).toBeNull();
  });
});

describe('flag OFF: unchanged', () => {
  it('facts line keeps "N years dancing" and hides 0', () => {
    flag.yearsLadder = false;
    expect(yearsDancingLine('4')).toBe('4 years dancing');
    expect(yearsDancingLine('0')).toBeNull();
  });
});
