// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import L from 'leaflet';
import VenueMiniMap, { PIN_ICON, PIN_SIZE } from '../VenueMiniMap';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('VenueMiniMap pin icon', () => {
  it('has a 44 x 44 px tap/drag area', () => {
    expect(PIN_SIZE).toBe(44);
    expect(PIN_ICON.iconSize).toEqual([44, 44]);
  });

  it('anchors the pin tip (bottom centre) on the exact point', () => {
    expect(PIN_ICON.iconAnchor).toEqual([PIN_ICON.iconSize[0] / 2, PIN_ICON.iconSize[1]]);
  });

  it('the icon the component really passes to leaflet is 44 x 44, tip-anchored', () => {
    const spy = vi.spyOn(L, 'marker');
    render(<VenueMiniMap lat={51.5} lng={-0.06} busy={false} onMove={() => {}} />);
    expect(spy).toHaveBeenCalled();
    const opts = spy.mock.calls[0][1] as L.MarkerOptions;
    const icon = opts.icon as L.DivIcon;
    expect(icon.options.iconSize).toEqual([44, 44]);
    expect(icon.options.iconAnchor).toEqual([22, 44]);
  });
});
