// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { buildCityPath } from './cityPath';
import { noteHomeOnRoot } from './homeOnRoot';

afterEach(() => noteHomeOnRoot(false));

describe('buildCityPath, client branch (noteHomeOnRoot)', () => {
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
    noteHomeOnRoot(false);
    expect(buildCityPath(slug, seg)).toBe(off);
    noteHomeOnRoot(true);
    expect(buildCityPath(slug, seg)).toBe(on);
  });
});
