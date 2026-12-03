import { describe, expect, it } from 'vitest';
import { weekdaySeoInput } from '@/pages/seo/BachataWeekday';
import { buildSeoForRoute } from '@/lib/seo/buildSeoForRoute';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

describe('weekday SEO input', () => {
  it.each(DAYS)('%s title and description', (day) => {
    const seo = weekdaySeoInput(`/bachata-london-${day}`);
    const label = day[0].toUpperCase() + day.slice(1);
    expect(seo.title).toBe(`${label} Bachata in London - Parties & Classes`);
    expect(seo.description).toContain(label);
    expect(`${seo.title} ${seo.description}`.toLowerCase()).not.toContain('tonight');
    expect(seo.noindex).toBeFalsy();
  });
});

describe('venue.detail SEO', () => {
  it('title uses Bachata Nights', () => {
    const seo = buildSeoForRoute('venue.detail', { entityName: 'X', entitySlug: 'x' });
    expect(seo.title).toBe('X - Bachata Nights, London');
    expect(seo.description).not.toMatch(/what.s on|classes/i);
  });
});
