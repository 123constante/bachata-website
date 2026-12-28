// @vitest-environment jsdom
// P806: the event and ticket pages read the saved parking (parking_json), not the old empty text column.
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
import { buildEventPageModel } from '@/modules/event-page/buildEventPageModel';
import { parseEventPageSnapshot } from '@/modules/event-page/useEventPageQuery';
import { VenueBlock } from '@/modules/event-page/bento/blocks/VenueBlock';
import { buildChips } from '@/modules/tickets/goodToKnow';

const location = (venue: Record<string, unknown>) => {
  const snapshot = parseEventPageSnapshot({
    event_id: 'e1', event: { actions: {}, meta_data_public: {} }, location_default: { venue: { id: 'v1', name: 'Copper Room', address_line: '1 Lantern St', ...venue } },
    attendance: { preview: [] }, organisers: [], occurrences: [], occurrence_effective: null,
  });
  return buildEventPageModel({ snapshot, canEdit: false, isLoading: false, hasError: false } as never).location;
};
const block = (venue: Record<string, unknown>) => render(<MemoryRouter><VenueBlock location={location(venue)} /></MemoryRouter>).container.textContent ?? '';
afterEach(cleanup);

// The shapes on prod, 2026-12-28: notes and available (11), notes only (12), available only (1), none (56).
describe.each([
  ['notes and available', { parking_available: true, nearby_parking_notes: ' NCP, 4 min ' }, 'NCP, 4 min'],
  ['notes, not available', { parking_available: false, nearby_parking_notes: 'Street only' }, 'Street only'],
  ['notes only', { nearby_parking_notes: 'Free after 6.30pm' }, 'Free after 6.30pm'],
  ['available only', { parking_available: true }, 'Parking available'],
  ['not available, no notes: unknown', { parking_available: false }, null],
  ['none', null, null],
  ['the page data has no parking key', undefined, null],
])('saved parking: %s', (_n, parking_json, want) => {
  it('the ticket page chip and the event page row say the same', () => {
    const parking = location({ parking_json }).parking;
    expect(parking).toBe(want);
    const chips = buildChips({ startIso: null, endIso: null, programmeStartIso: null, programmeEndIso: null, idRequired: null, bar: null, cloakroom: null, facilities: [], floorType: null, musicStyles: [], latestCloseIso: null, parking, timeZone: 'Europe/London' } as never);
    expect(chips.filter((c) => c.kind === 'parking').map((c) => c.text)).toEqual(want ? [want] : []);
    const words = block({ parking_json });
    if (want) expect(words).toContain(`Parking: ${want}`); else expect(words).not.toMatch(/parking/i);
  });
});

describe('getting there on the event page', () => {
  const near = (o: object) => ({ transport_json: { nearest_stations: [{ station: 'Bank', walking_distance_minutes: 4, line_names: [], ...o }] } });
  it.each([
    [{ line_names: ['Central', 'DLR'], mode: 'metro' }, '4 min walk from Bank, Underground'],
    [{ line_names: ['DLR'], mode: 'metro' }, '4 min walk from Bank, DLR'],
    [{ line_names: ['Southern'], mode: 'train' }, '4 min walk from Bank, Rail'],
    [{ line_names: [], mode: null }, '4 min walk from Bank'],
  ])('station %j', (o, want) => { expect(block(near(o)).endsWith(want)).toBe(true); });
  it('no minutes saved: no "0 min walk"', () => { expect(block(near({ walking_distance_minutes: null }))).not.toContain('min walk'); });
  it.each([['yes', 'Wheelchair: Step-free'], ['limited', 'Wheelchair: Some steps'], ['no', 'Wheelchair: Stairs only']])('wheelchair %s', (wheelchair, want) => { expect(block({ wheelchair })).toContain(want); });
  it('wheelchair unknown or not sent: no row', () => { expect(block({ wheelchair: 'unknown' }) + block({})).not.toContain('Wheelchair'); });
});
