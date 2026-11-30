import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ShouldRevalidateFunctionArgs } from 'react-router';
import { sameUrlNoRevalidate } from './sameUrlRevalidate';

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

describe('ticket view routes export it', () => {
  it.each(['event', 'index', 'event-night', 'festival'])('app/routes/%s.tsx', (r) => {
    const src = readFileSync(`app/routes/${r}.tsx`, 'utf8');
    expect(src).toMatch(/export \{ sameUrlNoRevalidate as shouldRevalidate \} from "\.\.\/lib\/sameUrlRevalidate";/);
  });
});
