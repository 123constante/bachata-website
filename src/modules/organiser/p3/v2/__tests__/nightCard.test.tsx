// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { EventWorkspace } from '../../../events/eventModel';

const net = vi.hoisted(() => ({ series: vi.fn(), occ: vi.fn(), detail: vi.fn() }));
vi.mock('../../../shared/runCommands', () => ({
  eventWorkspaceQueryKey: (id: string) => ['ws', id],
  useSendOnce: () => (c: unknown, v: number | null, k: string) => net.series(c, v, k),
}));
vi.mock('../../../shared/selfServeApi', () => ({
  ORGANISER_HOME_KEY: ['organiser-home'],
  dateDetailQueryKey: (id: string) => ['d', id],
  occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: (env: unknown) => net.occ(env),
  saveOccurrenceProgramme: vi.fn(),
  fetchDateDetail: (id: string) => net.detail(id),
  fetchCancellationReasons: async () => [],
}));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: 'London' }] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
import { EditorV2 } from '../EditorV2';
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
import { aboutShort, priceLabel } from '../Facts';

const date = (id: string, d: string, extra: Record<string, unknown> = {}) => ({
  id, occurrence_date: d, version: 3, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...extra,
});
const detail = (extra: Record<string, unknown> = {}) => ({
  start: '19:30', end: '00:00', venueId: 'v1', venueOverride: null, descriptionOverride: null, coverImageOverride: null, ticketUrlOverride: null,
  titleOverride: null, passesOverride: null, coverImageUrl: null, ticketUrl: null, ...extra,
});
const PROGRAM = [{ day: { id: 'd1' }, sections: [{ section: { id: 's1', kind: 'party' }, items: [{ item: { id: 'i1', type: 'party', title: 'Party', start_time: '21:00', end_time: '01:00' } }] }] }];
const ws = (dates: unknown[]) => ({ series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', default_venue_id: 'v1', default_description: null, default_cover_image_url: null, default_ticket_url: null, passes: null }, program: PROGRAM, dates }) as unknown as EventWorkspace;
function Where() { const l = useLocation(); return <output data-testid="where">{l.search}</output>; }
const at = (w: EventWorkspace, url = '/e') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[url]}><EditorV2 ws={w} /><Where /></MemoryRouter>
  </QueryClientProvider>);
beforeEach(() => { net.series.mockReset(); net.occ.mockReset().mockResolvedValue({ ok: true, new_version: 4 }); net.detail.mockReset().mockResolvedValue(detail()); window.scrollTo = vi.fn() as never; });
afterEach(cleanup);

describe('priceLabel five modes', () => {
  it('door, link, not on sale, none, tickets', () => {
    expect(priceLabel({ doorPrice: '10' })).toMatchObject({ m: '£10', s: 'Pay at the door' });
    expect(priceLabel({ link: 'https://x.co' })).toMatchObject({ m: 'Tickets on another site', s: 'https://x.co' });
    expect(priceLabel({ stripeConnected: false, ticketCount: 2 })).toMatchObject({ m: 'Not on sale yet', s: 'Set up tickets first' });
    expect(priceLabel({ ticketCount: 0 })).toMatchObject({ m: 'Add a ticket', s: '' });
    expect(priceLabel({ ticketCount: 1, minPrice: 8 })).toMatchObject({ m: '£8', s: '1 ticket' });
    expect(priceLabel({ ticketCount: 2, minPrice: null })).toMatchObject({ m: 'From Free', s: '2 tickets' });
    expect(priceLabel({ ticketCount: 3, minPrice: 5 })).toMatchObject({ m: 'From £5', s: '3 tickets' });
  });
  it('description is cut at 60 characters', () => {
    expect(aboutShort('a'.repeat(61))).toBe(`${'a'.repeat(60)}…`);
    expect(aboutShort('')).toBe('No description');
  });
});

const about = async () => { await waitFor(() => expect(net.detail).toHaveBeenCalled()); await new Promise((r) => setTimeout(r, 0)); fireEvent.click(screen.getByTestId('nb-chip-about')); };

describe('night page', () => {
  it('cancelled night shows the Cancelled pill', () => {
    at(ws([date('o1', '2026-11-26', { lifecycle_status: 'cancelled' })]));
    expect(screen.getByTestId('evs-pill').textContent).toBe('Cancelled');
  });
  it('Back to usual only on the fact whose override key is saved', async () => {
    net.detail.mockResolvedValue(detail({ descriptionOverride: 'Special night' }));
    at(ws([date('o1', '2026-11-26', { has_override: true, override_keys: ['description', 'title'] })]));
    await about();
    expect(screen.getByTestId('about-back')).toBeTruthy();
    fireEvent.click(screen.getByTestId('about-x'));
    fireEvent.click(screen.getByTestId('nb-chip-venue'));
    expect(screen.queryByTestId('where-back')).toBeNull();
    fireEvent.click(screen.getByTestId('vf-back'));
    fireEvent.click(screen.getByTestId('nb-chip-flyer'));
    expect(screen.queryByTestId('flyer-back')).toBeNull();
  });
  it('Back to usual sends the inverse step and shows the toast with Undo', async () => {
    net.detail.mockResolvedValue(detail({ descriptionOverride: 'Special night' }));
    at(ws([date('o1', '2026-11-26', { has_override: true, override_keys: ['description'] })]));
    await about();
    fireEvent.click(screen.getByTestId('about-back'));
    await waitFor(() => expect(net.occ).toHaveBeenCalledTimes(1));
    expect(net.occ.mock.calls[0][0]).toMatchObject({ target_id: 'o1', command: { kind: 'occurrence.set_override', payload: { description: null } } });
    expect((await screen.findByTestId('v2-toast')).textContent).toContain('Back to usual for Thursday 26 November');
    fireEvent.click(screen.getByTestId('v2-toast-undo'));
    await waitFor(() => expect(net.occ).toHaveBeenCalledTimes(2));
    expect(net.occ.mock.calls[1][0].command.payload).toEqual({ description: 'Special night' });
  });
});
