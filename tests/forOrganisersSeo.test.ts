import { describe, expect, it } from 'vitest';
import { SEO_INPUT } from '@/pages/ForOrganisers';
import { SITE_ORIGIN } from '@/lib/seo';

describe('for-organisers SEO head', () => {
  it('has a search-word title within 70 chars', () => {
    expect(SEO_INPUT.title).toBe('Sell Tickets for Your Bachata Event in London | Bachata Calendar');
    expect(SEO_INPUT.title.length).toBeLessThanOrEqual(70);
  });
  it('keeps canonical', () => {
    expect(SEO_INPUT.canonical).toBe(`${SITE_ORIGIN}/for-organisers`);
  });
});
