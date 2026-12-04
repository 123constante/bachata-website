// @vitest-environment jsdom
/** homeFestivalRows: festival rows (Festival tag, Opens time, 2-line title, one-line stamp, remote city). Flag OFF = today's markup. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { MapEvent } from '../mapTypes';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';

const flagsMock = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy({}, { get: (_t, k: string) => flagsMock.value[k] ?? false }) };
});
afterEach(cleanup);

const base = {
  occurrence_id: 'o1', event_id: 'e1', name: 'Fest', cover_image_url: null, venue_name: 'Grand Hotel', area: null,
  city_slug: 'x', lat: 51.5, lng: -0.1, instance_date: '2026-10-26', start_time: '2026-10-26 19:00:00+00',
  end_time: '2026-10-26 23:00:00+00', type: 'festival', format: 'festival', has_party: true, has_class: true,
  class_start: null, class_end: null, party_start: null, party_end: null,
  created_at: new Date(Date.now() - 4 * 86400000).toISOString(), updated_at: null, freshness_kind: 'added',
  is_cancelled: false, cancellation_reason_label: null,
} as unknown as MapEvent;
const mk = (o: Partial<MapEvent> = {}) => ({ ...base, ...o }) as MapEvent;

const shapes: Array<[string, MapEvent, string]> = [
  ['1-day', mk(), '7:00pm'],
  ['multi-day', mk({ festivalDateRange: '19-21 June' }), 'Opens 7:00pm'],
  ['no time', mk({ start_time: null, end_time: null }), ''],
  ['multi-day no time', mk({ festivalDateRange: '19-21 June', start_time: null, end_time: null }), ''],
  ['cancelled', mk({ is_cancelled: true }), '7:00pm'],
  ['long title', mk({ name: 'A very long festival title '.repeat(6) }), '7:00pm'],
];

async function pills(e: MapEvent) {
  installJsdomPolyfills();
  const { TimePills } = await import('../cards/cards');
  return render(<TimePills event={e} festival />);
}

describe('TimePills festival', () => {
  for (const [label, e, time] of shapes) {
    it(`flag on, ${label}: Festival tag, never Class/Party`, async () => {
      flagsMock.value = { homeFestivalRows: true };
      const { container } = await pills(e);
      const t = container.textContent ?? '';
      expect(t).toContain('Festival');
      expect(t).not.toMatch(/Class|Party/);
      if (time) expect(t).toContain(time);
      if (label.startsWith('multi-day') && time) expect(t).toContain('Opens');
      if (label === '1-day') expect(t).toContain('–');
    });
  }
  it('flag off: today\'s Class/Party markup', async () => {
    flagsMock.value = {};
    const { container } = await pills(mk());
    // Off: the old category pill (no new marker, no "Opens"); old code labels a festival by its category.
    expect(container.querySelector('[data-festival-times]')).toBeNull();
    expect(container.textContent).toBe('Festival7:00pm \u2013 11:00pm');
  });
  it('flag on, non-festival event untouched', async () => {
    flagsMock.value = { homeFestivalRows: true };
    const { container } = await pills(mk({ type: 'standard', format: 'one_off' }));
    expect(container.textContent).not.toContain('Festival');
  });
});

describe('EventRow (local) unchanged by homeFestivalRows', () => {
  it('on: old Freshness stamp and truncated title, no one-line stamp', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    installJsdomPolyfills();
    const { EventRow } = await import('../cards/cards');
    const { container } = render(
      <MemoryRouter>
        <EventRow event={mk()} selected={false} onSelect={() => {}} showFreshness today="2026-10-26" distanceMi={null} />
      </MemoryRouter>,
    );
    expect(container.querySelector('[data-testid="one-line-stamp"]')).toBeNull();
    expect(container.querySelector('[style*="line-clamp"]')).toBeNull();
    expect(container.querySelector('.truncate.text-\\[15px\\]')).not.toBeNull();
    expect(container.querySelector('[data-festival-times]')).toBeNull();
  });
});

describe('RemoteFestivalRow', () => {
  const remote = async (e: MapEvent) => {
    installJsdomPolyfills();
    const { RemoteFestivalRow } = await import('../cards/cards');
    return render(<MemoryRouter><RemoteFestivalRow event={e} /></MemoryRouter>);
  };
  it('on, synthetic (venue_name = city): city, range, link', async () => {
    flagsMock.value = { homeFestivalRows: true, homeFeedLook: true };
    const { container } = await remote(mk({ occurrence_id: 'remote-1', venue_name: 'Berlin', festivalDateRange: '19-21 June' }));
    expect(container.querySelector('[data-feed-city]')!.textContent).toBe('Berlin');
    expect(container.textContent).toContain('19-21 June');
    expect(container.textContent).toContain('Opens 7:00pm');
    expect(container.querySelector('a')!.getAttribute('href')).toBe('/festival/e1');
    expect(container.querySelector('.hm-look-row')).not.toBeNull();
  });
  it('on, real (hotel venue, area = city): shows area, no range line without range', async () => {
    flagsMock.value = { homeFestivalRows: true };
    const { container } = await remote(mk({ area: 'Lisbon' }));
    expect(container.querySelector('[data-feed-city]')!.textContent).toBe('Lisbon');
    expect(container.textContent).not.toContain('Grand Hotel');
    expect(container.querySelector('.text-primary')).toBeNull();
  });
  it('on, cancelled: struck title + pill', async () => {
    flagsMock.value = { homeFestivalRows: true };
    const { container } = await remote(mk({ is_cancelled: true }));
    expect(container.querySelector('.line-through')).not.toBeNull();
    expect(container.textContent).toContain('Cancelled');
  });
  it('off: venue_name line, no city marker', async () => {
    flagsMock.value = {};
    const { container } = await remote(mk({ area: 'Lisbon' }));
    expect(container.querySelector('[data-feed-city]')).toBeNull();
    expect(container.textContent).toContain('Grand Hotel');
  });
});
