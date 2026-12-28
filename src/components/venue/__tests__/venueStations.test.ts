// The station shapes saved on prod, 2026-12-28: lines null or a list, mode missing, airports, no minutes, 1 to 3 stations.
import { describe, expect, it } from 'vitest';
import { stationLine, transportNotes, venueStations } from '../venueStations';
import { facilityLabels } from '../VenueFacilitiesCard';

const at = (o: object) => ({ station: 'Bank', line_names: ['Central'], walking_distance_minutes: 4, mode: 'metro', ...o });
const words = (...stations: object[]) => venueStations({ nearest_stations: stations }).map(stationLine);

describe('venue stations', () => {
  it('nearest first; no minutes after the walks; rides last', () => {
    expect(words(
      at({ station: 'Airport', mode: 'airport', walking_distance_minutes: 2, line_names: null }),
      at({ station: 'No minutes', walking_distance_minutes: null }),
      at({ station: 'Far', walking_distance_minutes: 12, line_names: ['DLR'] }),
      at({ station: 'Near' }),
    )).toEqual(['Near, Underground, about 4 min walk', 'Far, DLR, about 12 min walk', 'No minutes, Underground', 'Airport, about 2 min away']);
  });
  it.each([
    ['no lines, no mode: no made-up type', at({ line_names: null, mode: null }), ['Bank, about 4 min walk']],
    ['0 minutes means not saved', at({ walking_distance_minutes: 0 }), ['Bank, Underground']],
    ['no name: no line', at({ station: ' ' }), []],
  ])('%s', (_n, s, want) => { expect(words(s)).toEqual(want); });
  it.each([null, undefined, {}, { nearest_stations: null }, []])('nothing saved: %j', (raw) => {
    expect(venueStations(raw)).toEqual([]);
    expect(transportNotes(raw)).toBeNull();
  });
  it('blank notes are not a row', () => { expect(transportNotes({ notes: '  ' })).toBeNull(); expect(transportNotes({ notes: ' Side door ' })).toBe('Side door'); });
});

it('typed tags show as written, and nothing shows until the list has loaded', () => {
  const list = new Map([['mirrors', { label: 'Mirrors', emoji: null }]]);
  expect(facilityLabels(['mirrors', 'Shoe corner', ' '], list).map((f) => f.label)).toEqual(['Mirrors', 'Shoe corner']);
  expect(facilityLabels(['mirrors'], new Map())).toEqual([]);
});
