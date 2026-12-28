// @vitest-environment jsdom
// Audit B6: Near me swaps the map's drag limit; turning it off puts the city limit back as it was.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import L from 'leaflet';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';
import EventMap from '../EventMap';

const CITY: [[number, number], [number, number]] = [[51.28, -0.51], [51.69, 0.33]];
const near = { user: { lat: 51.5, lng: -0.1 }, venues: [{ lat: 51.51, lng: -0.11 }] };

beforeEach(() => installJsdomPolyfills());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const map = (nearFit: typeof near | null) => (
  <EventMap events={[]} visible={[]} glow={[]} selected={null} hovered={null} onSelect={() => {}} onHover={() => {}} teaser maxBounds={CITY} nearFit={nearFit} />
);

describe('near me drag limit', () => {
  it('restores the city bounds and their stiffness when Near me is lifted', () => {
    const made = vi.spyOn(L, 'map');
    const { rerender } = render(map(null));
    const m = made.mock.results[0].value as L.Map;
    const city = () => ({ box: (m.options.maxBounds as L.LatLngBounds).toBBoxString(), stiff: m.options.maxBoundsViscosity });
    const before = city();
    rerender(map(near));
    expect(city()).not.toEqual(before);
    rerender(map(null));
    expect(city()).toEqual(before);
  });
});
