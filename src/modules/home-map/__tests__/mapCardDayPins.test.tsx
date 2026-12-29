// @vitest-environment jsdom
// P828: with a day picked, the home map card draws no pin for a cancelled night and asks the map to frame that day.
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomeMapCard from '../HomeMapCard';
import type { UseMapListResult } from '../useMapList';

const seen: { visible?: string[]; fitDay?: string | null } = {};
vi.mock('../EventMap', () => ({
  default: (p: { visible: string[]; fitDay?: string | null }) => {
    Object.assign(seen, { visible: p.visible, fitDay: p.fitDay });
    return null;
  },
}));
afterEach(cleanup);

const ev = (id: string, off: boolean) => ({
  occurrence_id: id, is_cancelled: off, venue_name: id, city_slug: 'london-gb', lat: 51.5, lng: -0.1,
});
const card = (pickedDay: string | null) => {
  const pins = [ev('on', false), ev('off', true)];
  const state = {
    tab: 'all', pickedDay, pins, listEvents: pins, mapVisible: ['on', 'off'], glow: [],
    stats: { tonight: 0 }, geo: { status: 'idle' }, today: '2026-12-29', onMapReady: () => {},
  } as unknown as UseMapListResult;
  render(
    <MemoryRouter>
      <HomeMapCard state={state} cityName="London" citySlug="london-gb" />
    </MemoryRouter>,
  );
};

describe('home map card pins', () => {
  it('drops cancelled nights on a picked day and passes the day to the map', () => {
    card('2026-12-31');
    expect(seen.visible).toEqual(['on']);
    expect(seen.fitDay).toBe('2026-12-31');
  });
  it('leaves the pins as they were with no day', () => {
    card(null);
    expect(seen.visible).toEqual(['on', 'off']);
    expect(seen.fitDay).toBeNull();
  });
});
