import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/organiserDirectoryList', () => ({ fetchDirectoryOrganisers: vi.fn() }));
vi.mock('@/services/venuePublicService', async () => {
  const { londonVenueRows } = await import('@/lib/londonVenueRows');
  return {
    londonVenueRows,
    fetchPublicVenuesList: vi.fn(async () => [
      { id: 'a', name: 'Central', slug: 'central', city_name: 'London' },
      { id: 'b', name: 'Budapest Hall', slug: 'bp', city_name: 'Budapest' },
      { id: 'c', name: 'No City', slug: null, city_name: null },
      { id: 'd', name: 'Spaced', slug: 'sp', city_name: ' london ' },
    ]),
  };
});

import { loadVenueRows } from '../peopleListRows.places';
import { rowsForCity } from '@/components/listing/EmptyCityNote';
import { resolvePageCity } from '@/lib/pageCity';
import { venueFaces } from '@/modules/venues-list/venueFaces';

describe('loadVenueRows (server list)', () => {
  it('keeps London and no-city rows, drops other cities, same cut as the page', async () => {
    const rows = venueFaces(rowsForCity((await loadVenueRows())!, resolvePageCity(null)), '2026-12-29');
    expect(rows.map((r) => r.name)).toEqual(['Central', 'No City', 'Spaced']);
    expect(rows[1].href).toBe('/venue-entity/c');
  });
});
