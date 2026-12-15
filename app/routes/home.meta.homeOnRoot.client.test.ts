// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { meta } from './home';

const canonical = (data: Record<string, unknown>, matches: unknown[], slug?: string) => {
  const out = (meta as unknown as (a: unknown) => Array<Record<string, unknown>>)({
    data,
    params: slug ? { slug } : {},
    matches,
  });
  return out.find((m) => m.tagName === 'link' && m.rel === 'canonical')?.href;
};

// noteHomeOnRoot is deliberately NOT called: Root has not recorded the flag yet.
describe('home meta() x HOME_ON_ROOT (client, root match is the source)', () => {
  const london = { citySlug: 'london-gb', cityDisplay: 'London' };
  const root = (d: unknown) => [{ id: 'root', data: d }];
  it('root match homeOnRoot true: London canonical is /', () => {
    expect(canonical(london, root({ homeOnRoot: true }))).toMatch(/bachatacalendar\.co\.uk\/$/);
  });
  it('root match false: /city/london-gb', () => {
    expect(canonical(london, root({ homeOnRoot: false }), 'london-gb')).toMatch(/\/city\/london-gb$/);
  });
  it('root match without the flag: /city/london-gb', () => {
    expect(canonical(london, root({}), 'london-gb')).toMatch(/\/city\/london-gb$/);
  });
  it('other city unchanged', () => {
    expect(canonical({ citySlug: 'leeds-gb', cityDisplay: 'Leeds' }, root({ homeOnRoot: true }), 'leeds-gb')).toMatch(/\/city\/leeds-gb$/);
  });
});
