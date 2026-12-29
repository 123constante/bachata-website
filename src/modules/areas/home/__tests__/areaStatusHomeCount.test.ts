// P844: the dancer row says the number Home says.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { areaStatus, type DancerForAreas } from '../areaStatus';

afterEach(() => { vi.unstubAllEnvs(); });

const dancer = (missing: number, askedLeft?: number) => ({
  strength: { missing: Array.from({ length: missing }, () => 'x'), next_step: null }, askedLeft,
}) as unknown as DancerForAreas;

describe('dancer row count', () => {
  it.each([
    [1, 2, '2 things left'],
    [2, 3, '3 things left'],
    [3, 1, '1 thing left'],
    [2, 0, '2 things left'],
    [2, undefined, '2 things left'],
    [0, 2, 'Complete'],
  ])('server missing %i, Home asks %s: %s', (missing, asked, words) => {
    vi.stubEnv('VITE_ENABLE_DANCER_PROGRESS_COUNT', 'true');
    const row = { role: 'dancer' as const, active: true, complete: false };
    expect(areaStatus('dancer', row, undefined, dancer(missing, asked)).words).toBe(words);
  });

  it('only optional questions left: the row names the question Home names (P847)', () => {
    vi.stubEnv('VITE_ENABLE_DANCER_PROGRESS_COUNT', 'true');
    const row = { role: 'dancer' as const, active: true, complete: false };
    const d = { ...dancer(1, 0), askedNext: 'Your languages' };
    expect(areaStatus('dancer', row, undefined, d).words).toBe('Next: Your languages');
  });
});
