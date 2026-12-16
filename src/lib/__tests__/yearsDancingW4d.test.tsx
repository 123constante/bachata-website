// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { yearsDancingText } from '../yearsDancing';

const flag = vi.hoisted(() => ({ yearsLadder: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'yearsLadder' ? flag.yearsLadder : (t as never)[k]) }) };
});

import { DancerCards } from '@/modules/person-page/restore/DancerCards';
import { mapDancerPublicProfile } from '@/modules/profile/dancerPublicProfile';
import { SHAPES } from '@/modules/dancer-app/public-page/__tests__/shapes';

const NOW = new Date().getFullYear();
const STARTS: Array<number | null> = [NOW, NOW - 1, NOW - 4, 1996, null, 1949, NOW + 1];

const viewOf = (y: number | null) =>
  mapDancerPublicProfile({ ...(SHAPES.photoless as object), dancing_role_details: y === null ? {} : { dance_started_year: y } } as never);

const cardValue = (y: number | null): string | null => {
  const { container } = render(<DancerCards view={viewOf(y)} extras={null} />);
  const rows = Array.from(container.querySelectorAll('*')).filter((e) => e.children.length === 0 && e.textContent === 'Years dancing');
  const label = rows[0];
  const text = label?.parentElement?.textContent?.replace('Years dancing', '') ?? null;
  cleanup();
  return text === '' ? null : text;
};

afterEach(() => { cleanup(); flag.yearsLadder = true; });

describe('person-page DancerCards "Years dancing" row', () => {
  it.each(STARTS)('flag ON, start year %s prints the one wording', (y) => {
    expect(cardValue(y)).toBe(yearsDancingText(y));
  });
  it.each(STARTS)('flag OFF, start year %s is today\'s bare number', (y) => {
    flag.yearsLadder = false;
    const n = y === null ? null : NOW - y;
    const want = n !== null && n >= 0 ? String(n) : null;
    expect(cardValue(y)).toBe(want);
  });
});

describe('profile mapper keeps the raw number string (printers format it)', () => {
  it.each(STARTS)('start year %s', (y) => {
    expect(viewOf(y).yearsDancing).toBe(y === null ? null : String(NOW - y));
  });
});

describe('list printers only pass dance_started_year through', () => {
  it.each(['src/pages/Dancers.tsx', 'app/lib/peopleListRows.ts'])('%s never turns it into words', (f) => {
    const src = readFileSync(f, 'utf8');
    expect(src).not.toMatch(/years?\s+dancing|getFullYear|Under 1 year/i);
  });
});
