import { describe, expect, it } from 'vitest';
import { buildSeoForRoute } from '../buildSeoForRoute';
import { SITE_ORIGIN } from '../useSeo';

const canon = (ctx: Parameters<typeof buildSeoForRoute>[1]) => buildSeoForRoute('home', ctx).canonical;

describe('buildSeoForRoute home x HOME_ON_ROOT', () => {
  it('OFF: London canonical stays /city/london-gb (default slug and explicit)', () => {
    expect(canon({})).toBe(`${SITE_ORIGIN}/city/london-gb`);
    expect(canon({ homeOnRoot: false })).toBe(`${SITE_ORIGIN}/city/london-gb`);
    expect(canon({ entitySlug: 'london-gb', homeOnRoot: false })).toBe(`${SITE_ORIGIN}/city/london-gb`);
  });
  it('ON: London canonical is /', () => {
    expect(canon({ homeOnRoot: true })).toBe(`${SITE_ORIGIN}/`);
    expect(canon({ entitySlug: 'london-gb', homeOnRoot: true })).toBe(`${SITE_ORIGIN}/`);
  });
  it('another city is unchanged in both states', () => {
    for (const homeOnRoot of [false, true]) {
      expect(canon({ entitySlug: 'leeds-gb', homeOnRoot })).toBe(`${SITE_ORIGIN}/city/leeds-gb`);
    }
  });
  it('title and description do not depend on the switch', () => {
    const off = buildSeoForRoute('home', { homeOnRoot: false });
    const on = buildSeoForRoute('home', { homeOnRoot: true });
    expect({ ...on, canonical: '' }).toEqual({ ...off, canonical: '' });
  });
});
