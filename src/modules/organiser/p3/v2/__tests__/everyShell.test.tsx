// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ on: false }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: 'London' }], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [{ id: 'a', name: 'Casa Bachata' }] }));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [], listClassInvites: async () => [] }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) });
  return { ...m, flags };
});
vi.mock('../../tickets/data', () => ({
  useSeriesTypes: () => ({ data: [], isSuccess: true, isError: false, refetch: () => {} }),
  useSummary: () => ({ data: { ok: true, types: [] }, isSuccess: true, isError: false, refetch: () => {} }),
}));
vi.mock('../../../events/eventsApi', async (orig) => ({ ...((await orig()) as object), useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [{ key: 'no_reason', label: 'No reason' }], isError: false, refetch: () => undefined }) }));
import { EveryBody } from '../EveryBody';

const ws = () => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } }, default_venue_id: 'v1', default_description: 'Old words', default_cover_image_url: null, default_ticket_url: null, passes: null, default_start_date: '2026-01-01', created_at: null },
  program: [{ day: { id: 'd1' }, sections: [{ section: { id: 's1', kind: 'class' }, items: [{ item: { id: 'early', type: 'class', title: 'Salsa basics', start_time: '19:30', end_time: '21:00' } }] }] }],
  gallery: [], musicStyles: ['Bachata', 'Sensual'], organiserIds: ['a'], endedOn: null, dates: [{ id: 'a', occurrence_date: '2026-11-26', lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null }],
}) as unknown as EventWorkspace;
const mount = (saveNow = vi.fn(async () => ({ ok: true, error: null }))) => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><EveryBody ws={ws()} day="Thursday" saveNow={saveNow as never} /></MemoryRouter></QueryClientProvider>);
  return saveNow;
};
afterEach(() => { cleanup(); hoisted.on = false; });

describe('Every tab drawn like the new night page (flag on)', () => {
  it('timeline, add, five chips, four rows with values, the end link; none of the old cards', async () => {
    hoisted.on = true;
    mount();
    expect(screen.getByTestId('nn-timeline')).toBeTruthy();
    expect(screen.getByTestId('nb-add').textContent).toBe('+ Add a class or party');
    expect([...screen.getByTestId('nb-chips').children].map((c) => c.textContent)).toEqual(['Venue', 'Tickets', 'Flyer', 'Video', 'Description']);
    const rows = [...screen.getByTestId('nb-facts').querySelectorAll('.nb-fact')];
    expect(rows.map((r) => r.querySelector('.nb-fact-l')?.textContent)).toEqual(['Name', 'Music', 'Repeats', 'Organisers']);
    await waitFor(() => expect(rows[3].querySelector('.nb-fact-v')?.textContent).toBe('Casa Bachata'));
    expect(rows.map((r) => r.querySelector('.nb-fact-v')?.textContent)).toEqual(['Thursdays', 'Bachata, Sensual', 'Weekly on Thursday', 'Casa Bachata']);
    expect((await screen.findByTestId('evs-link')).textContent).toBeTruthy();
    expect(screen.queryByTestId('every-card')).toBeNull();
    expect(screen.queryByTestId('every-about')).toBeNull();
    expect(screen.queryByText('About this event')).toBeNull();
  });
  it('a failed save from the session sheet leaves it open', async () => {
    hoisted.on = true;
    const saveNow = mount(vi.fn(async () => ({ ok: false, error: 'Not saved. Try again.' })) as never);
    fireEvent.click(screen.getByTestId('nn-block-0'));
    const title = (await screen.findByDisplayValue('Salsa basics')) as HTMLInputElement;
    fireEvent.change(title, { target: { value: 'Salsa two' } });
    fireEvent.click(screen.getByText('Publish change'));
    await waitFor(() => expect(saveNow).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId('nb-fail')).toBeTruthy());
    expect((screen.getByDisplayValue('Salsa two') as HTMLInputElement).value).toBe('Salsa two');
    expect(screen.getByText('Publish change')).toBeTruthy();
  });
  it('flag off: the old cards, no shell', () => {
    mount();
    expect(screen.getByTestId('every-card')).toBeTruthy();
    expect(screen.queryByTestId('every-shell')).toBeNull();
  });
});

describe('Every tab spacing (frozen mockup ev-every)', () => {
  it('nightBody.css carries the mockup spacing as the base rules (night page and Every tab)', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/modules/organiser/p3/v2/nightBody.css', 'utf8');
    expect(css).toMatch(/\.nb-root \{[^}]*margin: 0;/);
    expect(css).toMatch(/\.nnt-open \{[^}]*min-height: 0;/);
    expect(css).toMatch(/\.nb-root \.nnt-party \.nnt-open \{ min-height: 60px; \}/);
    expect(css).toMatch(/\.nb-chips \{[^}]*margin: 4px 0 0;/);
    expect(css).not.toContain("data-testid='every-shell'");
  });
});
