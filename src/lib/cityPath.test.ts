// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { buildCityPath } from './cityPath';

afterEach(() => {
  delete process.env.HOME_ON_ROOT;
  delete process.env.LONDON_301;
});

describe('buildCityPath, server branch (HOME_ON_ROOT env)', () => {
  const cases: [string, string | null | undefined, string | undefined, string, string][] = [
    ['london, no segment', 'london-gb', undefined, '/city/london-gb', '/'],
    ['london + segment', 'london-gb', 'parties', '/city/london-gb/parties', '/city/london-gb/parties'],
    ['london venues', 'london-gb', 'venues', '/venues', '/venues'],
    ['london venues, uppercase', 'London-GB', 'venues', '/venues', '/venues'],
    ['other city venues', 'birmingham-gb', 'venues', '/city/birmingham-gb/venues', '/city/birmingham-gb/venues'],
    ['other city', 'paris-fr', undefined, '/city/paris-fr', '/city/paris-fr'],
    ['null slug', null, undefined, '/', '/'],
    ['uppercase slug', 'London-GB', undefined, '/city/London-GB', '/'],
  ];
  it.each(cases)('%s', (_n, slug, seg, off, on) => {
    delete process.env.HOME_ON_ROOT;
    expect(buildCityPath(slug, seg)).toBe(off);
    process.env.HOME_ON_ROOT = 'true';
    expect(buildCityPath(slug, seg)).toBe(on);
  });

  it('LONDON_301 alone (rollback state, HOME_ON_ROOT off) still links London to /', () => {
    delete process.env.HOME_ON_ROOT;
    process.env.LONDON_301 = 'true';
    expect(buildCityPath('london-gb')).toBe('/');
  });
});
