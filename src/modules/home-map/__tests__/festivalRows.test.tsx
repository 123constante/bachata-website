// @vitest-environment jsdom
/** homeFestivalRows: festival rows (Festival tag, Opens time, 2-line title, one-line stamp, remote city). Flag OFF = today's markup. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { MapEvent } from '../mapTypes';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';

const flagsMock = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy({}, { get: (_t, k: string) => flagsMock.value[k] ?? false }) };
});
import { resetStampModeForTest } from '@/lib/stampMode';
afterEach(() => { cleanup(); vi.unstubAllGlobals(); try { localStorage.clear(); } catch { /* ignore */ } resetStampModeForTest(); });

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
  return render(<TimePills event={e} />);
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

describe('EventRow look stamp + title', () => {
  const row = async (e: MapEvent, stamp: boolean, mi: number | null) => {
    installJsdomPolyfills();
    const { EventRow } = await import('../cards/cards');
    return render(
      <MemoryRouter>
        <EventRow event={e} selected={false} onSelect={() => {}} showFreshness={stamp} today="2026-10-26" distanceMi={mi} />
      </MemoryRouter>,
    );
  };
  it('on: one-line stamp, 2-line clamp title', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    const { container } = await row(mk(), true, null);
    expect(container.querySelector('[data-testid="one-line-stamp"]')!.textContent).toMatch(/^Added\d+d( \d+h)?ago$/);
    expect(container.querySelector('[style*="line-clamp"]')).not.toBeNull();
  });
  it('on: stamp + distance renders the 4-row column; no stamp shows old distance', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    let r = await row(mk(), true, 2.3);
    const rows = r.container.querySelectorAll('[data-testid="one-line-stamp"] > span');
    expect(Array.from(rows).map((n) => n.textContent)).toEqual(['Added', expect.stringMatching(/^\dd( \d+h)?$/), 'ago', '2.3 mi']);
    const btn = r.container.querySelector('button.hm-stamp-col')!;
    expect(btn.closest('a')).toBeNull();
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(btn.getAttribute('aria-label')).toBe('Showing when updated. Tap to show distance');
    cleanup();
    r = await row(mk(), false, 2.3);
    expect(r.container.querySelector('[data-testid="one-line-stamp"]')).toBeNull();
    expect(r.container.querySelector('[data-testid="look-distance"]')?.className).toBe('hm-look-dist');
    expect(r.container.querySelector('button.hm-stamp-col')).toBeNull();
  });
  it('stamped rows carry hm-row-stamped; flag off, cancelled, no stamp do not', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    const has = (c: HTMLElement) => c.querySelector('.hm-row-stamped') !== null;
    expect(has((await row(mk(), true, 2.3)).container)).toBe(true);
    cleanup();
    expect(has((await row(mk(), true, null)).container)).toBe(true);
    cleanup();
    expect(has((await row(mk(), false, 2.3)).container)).toBe(false);
    cleanup();
    expect(has((await row(mk({ is_cancelled: true }), true, 2.3)).container)).toBe(false);
    cleanup();
    flagsMock.value = { homePolish: true, homeFeedLook: true };
    expect(has((await row(mk(), true, 2.3)).container)).toBe(false);
  });
  it('homeMap.css has the radar-ripple keyframes, 2.2s/1.1s timing and reduced-motion block', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/modules/home-map/homeMap.css', 'utf8');
    expect(css).toContain('@keyframes hm-stamp-rp');
    expect(css).toMatch(/animation: hm-stamp-rp 2\.2s ease-out infinite/);
    expect(css).toMatch(/\.hm-stamp-dot::after \{ animation-delay: 1\.1s/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^}]*hm-stamp-dot::before[^}]*display: none/);
  });
  it('on: mi null renders 3 rows as a div, no button', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    const { container } = await row(mk(), true, null);
    expect(container.querySelector('button.hm-stamp-col')).toBeNull();
    expect(container.querySelector('div.hm-stamp-col')).not.toBeNull();
    expect(container.querySelectorAll('[data-testid="one-line-stamp"] > span').length).toBe(3);
  });
  it('on: "just now" leaves the ago row empty', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    const { container } = await row(mk({ created_at: new Date().toISOString() }), true, 1);
    const rows = container.querySelectorAll('[data-testid="one-line-stamp"] > span');
    expect(rows.length).toBe(4);
    expect(rows[2].textContent).toBe('');
  });
  it('on: tap swaps every card, back again, persists, never selects or navigates', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    installJsdomPolyfills();
    const { EventRow } = await import('../cards/cards');
    const onSelect = vi.fn();
    const { container } = render(
      <MemoryRouter>
        <EventRow event={mk()} selected={false} onSelect={onSelect} showFreshness today="2026-10-26" distanceMi={12.4} />
        <EventRow event={mk({ occurrence_id: 'o2' })} selected={false} onSelect={onSelect} showFreshness today="2026-10-26" distanceMi={0.8} />
      </MemoryRouter>,
    );
    const btns = () => Array.from(container.querySelectorAll('button.hm-stamp-col'));
    fireEvent.click(btns()[0]);
    const d = Array.from(container.querySelectorAll('[data-testid="look-distance"]'));
    expect(d.map((n) => n.textContent)).toEqual(['12miles', '0.8miles']);
    expect(btns()[1].getAttribute('aria-pressed')).toBe('true');
    expect(btns().every((b) => b.classList.contains('hm-stamp-col--dist'))).toBe(true);
    expect(localStorage.getItem('home_stamp_distance')).toBe('1');
    fireEvent.click(btns()[1]);
    expect(container.querySelectorAll('[data-testid="look-distance"]').length).toBe(0);
    expect(container.querySelectorAll('[data-testid="one-line-stamp"]').length).toBe(2);
    expect(btns().some((b) => b.classList.contains('hm-stamp-col--dist'))).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });
  it('on: a stored distance choice is read; a throwing localStorage still works', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    localStorage.setItem('home_stamp_distance', '1');
    resetStampModeForTest();
    let r = await row(mk(), true, 2.3);
    expect(r.container.querySelector('[data-testid="look-distance"]')).not.toBeNull();
    cleanup();
    localStorage.clear();
    resetStampModeForTest();
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    r = await row(mk(), true, 2.3);
    expect(r.container.querySelector('[data-testid="one-line-stamp"]')).not.toBeNull();
    fireEvent.click(r.container.querySelector('button.hm-stamp-col')!);
    expect(r.container.querySelector('[data-testid="look-distance"]')).not.toBeNull();
  });
  it('on: the div variant (no distance) never gets the wide modifier, even in distance mode', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    localStorage.setItem('home_stamp_distance', '1');
    resetStampModeForTest();
    const { container } = await row(mk(), true, null);
    const col = container.querySelector('.hm-stamp-col')!;
    expect(col.tagName).toBe('DIV');
    expect(col.classList.contains('hm-stamp-col--dist')).toBe(false);
  });
  it('css: ripple reaches 8x; miles view is 70px wide with a 28px number', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/modules/home-map/homeMap.css', 'utf8');
    expect(css).toContain('scale(8)');
    expect(css).not.toContain('scale(4.5)');
    expect(css).toContain('70px');
    expect(css).toContain('28px');
  });
  it('on: nearMe adds the ~ prefix in the distance view', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true, nearMe: true };
    localStorage.setItem('home_stamp_distance', '1');
    resetStampModeForTest();
    const { container } = await row(mk(), true, 2.3);
    expect(container.querySelector('[data-testid="look-distance"]')!.textContent).toBe('~2.3miles');
  });
  it('on: cancelled pill replaces the stamp', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true, homeFestivalRows: true };
    const { container } = await row(mk({ is_cancelled: true }), true, null);
    expect(container.querySelector('[data-testid="one-line-stamp"]')).toBeNull();
    expect(container.querySelector('.hm-stamp-col')).toBeNull();
    expect(container.textContent).toContain('Cancelled');
  });
  it('off: old stack and truncate title', async () => {
    flagsMock.value = { homePolish: true, homeFeedLook: true };
    const { container } = await row(mk({ type: 'standard', format: 'one_off' }), true, null);
    expect(container.querySelector('[data-testid="one-line-stamp"]')).toBeNull();
    expect(container.querySelector('.truncate.text-\\[15px\\]')).not.toBeNull();
    expect(container.textContent).toContain('ago');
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
