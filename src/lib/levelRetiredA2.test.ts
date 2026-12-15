import { describe, expect, it } from 'vitest';
import { buildDancerProfilePayload } from '@/lib/saveMyDancerProfile';

describe('level retired, partner payload (keep-list)', () => {
  it('save builder drops the level when retired and keeps years', () => {
    const input = { dancer_details: { partner_search_level: ['Pro'], partner_years_min: 5, partner_years_max: null } };
    expect(buildDancerProfilePayload(input, true).dancer_details).toEqual({ partner_years_min: 5, partner_years_max: null });
    expect((buildDancerProfilePayload(input, false) as any).dancer_details.partner_search_level).toEqual(['Pro']);
  });
});
