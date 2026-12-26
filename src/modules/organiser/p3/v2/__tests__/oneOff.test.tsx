// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { EventWorkspace } from '../../../events/eventModel';

const net = vi.hoisted(() => ({ series: vi.fn(), occ: vi.fn(), detail: vi.fn() }));
vi.mock('../../tickets/data', () => ({
  useSeriesTypes: () => ({ data: [{ id: 't1', occurrenceId: null }, { id: 't2', occurrenceId: 'o2' }] }),
  useSummary: () => ({ data: { ok: true, types: [{ id: 't1', ticketsSold: 4, grossPence: 5000 }, { id: 't2', ticketsSold: 3, grossPence: 1000 }] } }),
  useStripe: () => ({ state: null }),
  organiserOfSeries: () => null,
}));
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
  fetchCancellationReasons: async () => [{ key: 'a', label: 'Bad weather' }],
}));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: 'London' }] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
import { EditorV2 } from '../EditorV2';
import { EndCard } from '../EndCard';
import { V2 } from '../copy';

const date = (id: string, d: string, extra: Record<string, unknown> = {}) => ({
  id, occurrence_date: d, version: 3, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...extra,
});
const detail = () => ({
  start: '19:30', end: '00:00', venueId: 'v1', venueOverride: null, descriptionOverride: null, coverImageOverride: null, ticketUrlOverride: null,
  titleOverride: null, passesOverride: null, coverImageUrl: null, ticketUrl: null,
});
const ws = (format: string, dates: unknown[], extra: Record<string, unknown> = {}) => ({ series: { id: 's1', version: 7, format, name: 'Salsa Special', lifecycle_status: 'live', default_venue_id: 'v1', default_description: null, default_cover_image_url: null, default_ticket_url: null, default_local_start_time: '19:30', passes: null, ...extra }, dates, organiserIds: ['org1'], musicStyles: ['Bachata'] }) as unknown as EventWorkspace;
const at = (w: EventWorkspace, path = '/e') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><EditorV2 ws={w} /></MemoryRouter>
  </QueryClientProvider>);
const one = () => ws('one_off', [date('o1', '2026-12-05', { override_keys: ['passes', 'description'] })]);
beforeEach(() => { net.series.mockReset(); net.occ.mockReset().mockResolvedValue({ ok: true, new_version: 4 }); net.detail.mockReset().mockResolvedValue(detail()); window.scrollTo = vi.fn() as never; });
afterEach(cleanup);

describe('one-off page', () => {
  it('O-01/02/03/05: one page, date title, no arrows or tags or back-to-usual', async () => {
    at(one());
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByTestId('evs-prev')).toBeNull();
    expect(screen.queryByTestId('evs-next')).toBeNull();
    expect(screen.getByTestId('evs-l1').textContent).toBe('Sat 5 Dec');
    expect(screen.getByTestId('nb-fact-date').textContent).toContain('Saturday 5 December');
    await waitFor(() => expect(net.detail).toHaveBeenCalled());
    expect(screen.queryByText(/Only this night/i)).toBeNull();
    expect(screen.queryByText(/Back to usual/i)).toBeNull();
  });
  it('O-07: the Sold tile shows the real sold count (all types of the event)', () => {
    at(one());
    expect(screen.getByTestId('hub-sold').textContent).toBe('7Sold');
  });
  it('O-09/10: the rows are Name, Date, Music, Organisers; Tickets is a chip', () => {
    at(one());
    const g = screen.getByTestId('nb-facts');
    expect([...g.querySelectorAll('.nb-fact-l')].map((l) => l.textContent)).toEqual(['Name', 'Date', 'Music', 'Organisers']);
    expect(within(g).getByTestId('nb-fact-music').textContent).toContain('Bachata');
    expect(screen.getByTestId('nb-chip-tickets')).toBeTruthy();
  });
  it('O-11: the quiet link offers Pause and End, no Cancel the event', async () => {
    at(one());
    expect(screen.queryByTestId('oneoff-end')).toBeNull();
    fireEvent.click(screen.getByTestId('evs-link'));
    const e = await screen.findByRole('dialog');
    expect(within(e).getByTestId('evs-pause-instead')).toBeTruthy();
    expect(within(e).getByTestId('evs-confirm')).toBeTruthy();
    expect(within(e).queryByTestId('evs-cancelall-instead')).toBeNull();
    expect(e.textContent).not.toContain('Cancel the event');
  });
  it('End card, paused one-off: Make it live again, no Cancel row', () => {
    at(ws('one_off', [date('o1', '2026-12-05')], { lifecycle_status: 'paused' }));
    const e = screen.getByTestId('oneoff-end');
    expect(e.textContent).toContain('Make it live again');
    expect(e.textContent).not.toContain('Cancel the event');
  });
  it('weekly EndCard still has Cancel the event and the old End line', () => {
    render(<EndCard status="Live" endDate={null} reason={null} onLive={() => undefined} onPause={() => undefined} onEnd={() => undefined} />);
    expect(screen.getByTestId('end-cancel')).toBeTruthy();
    expect(screen.getByTestId('every-end').textContent).not.toContain('Dancers see it as ended.');
  });
  it('O-06/cancel sheet shows the real sold count and cancels through series.cancel_one_off', async () => {
    net.series.mockResolvedValue({ ok: true, new_version: 8 });
    at(one());
    fireEvent.click(screen.getByTestId('cancel-open'));
    fireEvent.click((await screen.findByText('Bad weather')).closest('button')!);
    expect(screen.getByTestId('cancel-sold').textContent).toMatch(/7/);
    fireEvent.click(screen.getByTestId('cancel-go'));
    await waitFor(() => expect(net.series).toHaveBeenCalled());
    expect(JSON.stringify(net.series.mock.calls[0][0])).toContain('series.cancel_one_off');
  });
  it('O-12: Share this date at the bottom', () => {
    at(one());
    expect(screen.getByTestId('evs-share').textContent).toBe('Share Sat 5 Dec');
  });
  it('O-13: a Name save toasts Saved, never "for every"', async () => {
    net.series.mockResolvedValue({ ok: true, new_version: 8 });
    at(one());
    fireEvent.click(screen.getByTestId('nb-fact-name'));
    fireEvent.change(await screen.findByLabelText(V2.every.nameField), { target: { value: 'New name' } });
    fireEvent.click(screen.getByTestId('name-done'));
    await waitFor(() => expect(net.series).toHaveBeenCalled());
    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(screen.queryByText(/for every/i)).toBeNull();
  });
  it('weekly night counts only types tied to that night', () => {
    at(ws('recurring', [date('o2', '2026-12-03')], { name: 'Thursdays' }));
    expect(screen.getByTestId('hub-sold').textContent).toBe('3Sold');
    expect(screen.queryByTestId('nb-facts')).toBeNull();
  });
});

describe('ways out to the event\u2019s other pages', () => {
  const links = () => ['every-details', 'every-prices', 'every-history', 'every-all-dates'].map((id) => screen.queryAllByTestId(id).length);
  it.each(['one_off', 'festival'])('%s event screen draws Details, Prices, History and All dates once', (format) => {
    at(ws(format, [date('o1', '2026-12-05')]));
    expect(links()).toEqual([1, 1, 1, 1]);
  });
  it('a course draws them on its Every tab', () => {
    at(ws('course', [date('o1', '2026-12-05')]), '/e?tab=every');
    expect(links()).toEqual([1, 1, 1, 1]);
  });
});
