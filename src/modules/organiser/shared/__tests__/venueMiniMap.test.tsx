// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import L from 'leaflet';
import { PIN_ICON, PIN_SIZE } from '../VenueMiniMap';

describe('VenueMiniMap pin icon', () => {
  it('has a 44 x 44 px tap/drag area', () => {
    expect(PIN_SIZE).toBe(44);
    expect(PIN_ICON.iconSize).toEqual([44, 44]);
  });

  it('anchors the pin tip (bottom centre) on the exact point', () => {
    expect(PIN_ICON.iconAnchor).toEqual([PIN_ICON.iconSize[0] / 2, PIN_ICON.iconSize[1]]);
  });

  it('the divIcon keeps the options and a 22 px visual pin at the bottom', () => {
    const icon = L.divIcon({ html: '', className: '', ...PIN_ICON });
    expect(icon.options.iconSize).toEqual([44, 44]);
    expect(icon.options.iconAnchor).toEqual([22, 44]);
  });
});
