import { describe, expect, it } from 'vitest';
import { buildSeoForRoute } from '../src/lib/seo/buildSeoForRoute';

describe('buildSeoForRoute noindex policy', () => {
  it('noindexes search and practice-partner utility routes', () => {
    expect(buildSeoForRoute('search').noindex).toBe(true);
  });

  it('keeps resolved public detail pages indexable', () => {
    expect(buildSeoForRoute('dancer.detail', { entityName: 'Alex' }).noindex).toBe(false);
  });

  it('uses the active city in the discounts metadata', () => {
    const seo = buildSeoForRoute('discounts', { cityDisplay: 'Manchester' });
    expect(seo.title).toContain('Manchester');
    expect(seo.description).toContain('Manchester');
  });

  it('noindexes unresolved public detail pages', () => {
    expect(buildSeoForRoute('dancer.detail').noindex).toBe(true);
  });

  it('emits og:type=profile for dancer, dj and organiser detail pages', () => {
    expect(buildSeoForRoute('dancer.detail', { entityName: 'Alex' }).ogType).toBe('profile');
    expect(buildSeoForRoute('dj.detail', { entityName: 'DJ Alex' }).ogType).toBe('profile');
    expect(buildSeoForRoute('organiser.detail', { entityName: 'Org' }).ogType).toBe('profile');
  });
});

describe('discounts is a noindexed duplicate of /organisers', () => {
  it('builder marks discounts noindex and the meta emits robots noindex', async () => {
    const { seoInputToMeta } = await import('../app/seoMeta');
    const seo = buildSeoForRoute('discounts', { cityDisplay: 'London' });
    expect(seo.noindex).toBe(true);
    const meta = seoInputToMeta(seo);
    expect(meta.some((t) => t.name === 'robots' && /noindex/.test(t.content))).toBe(true);
  });

  it('sitemap static list no longer contains /discounts', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('app/routes/sitemap.tsx', 'utf8');
    expect(src).not.toMatch(/path:\s*["']\/discounts["']/);
  });
});
