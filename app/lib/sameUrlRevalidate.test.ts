import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { ShouldRevalidateFunctionArgs } from 'react-router';
import { sameUrlNoRevalidate } from './sameUrlRevalidate';
import { shouldRevalidate as vendorsShouldRevalidate } from '../routes/list.vendors';

// Only the route's revalidation rule is under test, not its page or loader.
vi.mock('@/pages/Vendors', () => ({ default: () => null }));
vi.mock('../lib/peopleListRows.trade', () => ({ loadVendorRows: async () => [] }));

const A = 'https://x.bachatacalendar.co.uk/19-dec';
function args(cur: string, next: string, formMethod: string | undefined, def: boolean) {
  return {
    currentUrl: new URL(cur),
    nextUrl: new URL(next),
    formMethod,
    defaultShouldRevalidate: def,
  } as unknown as ShouldRevalidateFunctionArgs;
}

describe('sameUrlNoRevalidate', () => {
  it.each([
    ['same href, no form (default true)', A, A, undefined, true, false],
    ['same href, no form (default false)', A, A, undefined, false, false],
    ['same href, POST, default true', A, A, 'POST', true, true],
    ['same href, POST, default false', A, A, 'POST', false, false],
    ['different pathname', A, 'https://x.bachatacalendar.co.uk/20-dec', undefined, true, true],
    ['different search', A, A + '?night=19-dec', undefined, true, true],
    ['different hash only', A, A + '#tickets', undefined, true, true],
    ['different hash only, default false', A, A + '#tickets', undefined, false, false],
  ] as const)('%s', (_n, cur, next, fm, def, want) => {
    expect(sameUrlNoRevalidate(args(cur, next, fm, def))).toBe(want);
  });
});

describe('/vendors shouldRevalidate (filters live in the URL, the loader reads none)', () => {
  const list = 'https://x.bachatacalendar.co.uk/vendors';
  it.each([
    ['a new ?search=', list, `${list}?search=s`, false],
    ['the next letter', `${list}?search=s`, `${list}?search=sh`, false],
    ['filters cleared', `${list}?city=Leeds&page=2`, list, false],
    ['same URL', list, list, false],
    ['arriving from another page', 'https://x.bachatacalendar.co.uk/venues', list, true],
  ] as const)('%s', (_n, cur, next, want) => {
    expect(vendorsShouldRevalidate(args(cur, next, undefined, true))).toBe(want);
  });
});

const EXPORT_LINE = 'export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";';
// Exempt: advertising-stop is an email link page with no site nav; api.* and sitemap are resource routes, not pages.
const EXEMPT = (name: string) => name === 'advertising-stop' || name === 'sitemap' || name.startsWith('api.');
const LOADER_RE = /export (async )?function (loader|clientLoader)|export const (loader|clientLoader)/;
const OWN_SHOULD_REVALIDATE_RE = /export (async )?function shouldRevalidate|export const shouldRevalidate|export \{[^}]*\bshouldRevalidate\b/;

describe('page routes with a loader export it', () => {
  const files = readdirSync('app/routes')
    .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx'))
    .map((f) => f.replace(/\.tsx$/, ''))
    .filter((n) => !EXEMPT(n))
    .filter((n) => LOADER_RE.test(readFileSync(`app/routes/${n}.tsx`, 'utf8')));

  it('scan finds at least 20 files', () => {
    expect(files.length).toBeGreaterThanOrEqual(20);
  });

  it.each(files)('app/routes/%s.tsx', (r) => {
    const src = readFileSync(`app/routes/${r}.tsx`, 'utf8');
    if (src.includes(EXPORT_LINE)) return;
    expect(src, `${r} must export sameUrlNoRevalidate or its own shouldRevalidate`).toMatch(OWN_SHOULD_REVALIDATE_RE);
  });
});
