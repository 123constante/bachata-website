// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

/* ev-d strip: today's date tile starts 62px from the screen edge, however far the strip sits from its positioned parent. */
const nd = vi.hoisted(() => ({ dates: [] as string[] }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-12-11' }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({
  organiserOfSeries: () => ({ series: { next_dates: nd.dates.map((d) => ({ occurrence_date: d, lifecycle_status: 'scheduled' })) } }),
}));
vi.mock('../EventChoice', () => ({ useEventChoice: () => ev }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
import { R4EventsMatch } from '../R4EventsMatch';

const row = { id: 'a', name: 'Bachata Fridays', lifecycle: 'live', kind: 'weekly', status: { key: 'live', past: false, label: 'Live' }, next: { date: '2026-12-11', status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', place: null, upcoming: 3, publicEventRef: 'a', cover: 'x' };
const ev = { today: '2026-12-11', page: { id: 'o1', role: 'owner', series: [] }, loading: false, error: false, noPage: false, retry: () => {}, eventId: null, event: null, choose: () => {}, rows: [row] as unknown[] };

// Every tile sits 40px from its positioned parent (not from the strip), 108px apart.
const proto = HTMLElement.prototype;

Object.defineProperty(proto, 'offsetLeft', {
  configurable: true,
  get(this: HTMLElement) {
    return this.getAttribute('data-testid') === 'r4me-tile' ? 40 + Array.from(this.parentElement?.children ?? []).indexOf(this) * 108 : 0;
  },
});
afterEach(() => { cleanup(); });

const ui = () => <QueryClientProvider client={new QueryClient()}><MemoryRouter><R4EventsMatch c={ev as never} redirect={{ loading: false, to: null }} confirmation={null} /></MemoryRouter></QueryClientProvider>;
const strip = (dates: string[]) => {
  nd.dates = dates;
  render(ui());
  return screen.getByTestId('r4me-dates');
};

describe('date strip scroll', () => {
  it('no past tile: scrollLeft 0', () => {
    expect(strip(['2026-12-11', '2026-12-18', '2026-12-25']).scrollLeft).toBe(0);
  });
  it('one past tile 108px before today: scrollLeft 62', () => {
    const el = strip(['2026-12-04', '2026-12-11', '2026-12-18']);
    expect(el.querySelectorAll('.r4me-tile-old')).toHaveLength(1);
    expect(el.scrollLeft).toBe(62);
  });
  it('two past tiles: scrollLeft 170', () => {
    expect(strip(['2026-11-27', '2026-12-04', '2026-12-11']).scrollLeft).toBe(170);
  });
  it('same dates re-render: a hand scroll stays', () => {
    nd.dates = ['2026-12-04', '2026-12-11', '2026-12-18'];
    const r = render(ui());
    const el = screen.getByTestId('r4me-dates');
    expect(el.scrollLeft).toBe(62);
    el.scrollLeft = 300;
    r.rerender(ui());
    expect(screen.getByTestId('r4me-dates')).toBe(el);
    expect(el.scrollLeft).toBe(300);
  });
  it('dates change: start position applied again', () => {
    nd.dates = ['2026-12-04', '2026-12-11', '2026-12-18'];
    const r = render(ui());
    const el = screen.getByTestId('r4me-dates');
    el.scrollLeft = 300;
    nd.dates = ['2026-11-27', '2026-12-04', '2026-12-11'];
    act(() => { r.rerender(ui()); });
    expect(el.scrollLeft).toBe(170);
  });
});
