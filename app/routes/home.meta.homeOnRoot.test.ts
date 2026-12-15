// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { meta } from './home';

const canonical = (data: Record<string, unknown>, slug?: string) => {
  const out = (meta as unknown as (a: unknown) => Array<Record<string, unknown>>)({ data, params: slug ? { slug } : {} });
  return out.find((m) => m.tagName === 'link' && m.rel === 'canonical')?.href;
};

describe('home meta() x HOME_ON_ROOT (server)', () => {
  afterEach(() => { delete process.env.HOME_ON_ROOT; });
  const london = { citySlug: 'london-gb', cityDisplay: 'London' };
  it('OFF: canonical is /city/london-gb', () => {
    expect(canonical(london, 'london-gb')).toMatch(/\/city\/london-gb$/);
  });
  it('ON: London canonical is /, other city unchanged', () => {
    process.env.HOME_ON_ROOT = 'true';
    expect(canonical(london)).toMatch(/bachatacalendar\.co\.uk\/$/);
    expect(canonical({ citySlug: 'leeds-gb', cityDisplay: 'Leeds' }, 'leeds-gb')).toMatch(/\/city\/leeds-gb$/);
  });
});
