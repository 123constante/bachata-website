// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const net = vi.hoisted(() => ({ detail: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
vi.mock('../../tickets/data', () => ({ useSeriesTypes: () => ({ data: [] }) }));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id],
  fetchDateDetail: (id: string) => net.detail(id),
  fetchCancellationReasons: async () => [],
  occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  fetchOccurrenceProgramme: () => new Promise(() => undefined),
}));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: 'London' }], isPending: false }) }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn(async () => 'https://x.test/new.jpg') }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
import { MemoryRouter } from 'react-router-dom';
import { NightBody } from '../NightBody';

const SERIES = 'https://x.test/series.jpg';
const date = (over: Partial<WorkspaceDate> = {}) => ({ id: 'o1', occurrence_date: '2026-11-26', version: 3, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...over }) as WorkspaceDate;
const detail = (extra: Record<string, unknown> = {}) => ({ start: '19:30', end: '23:00', venueId: 'v1', venueOverride: null, descriptionOverride: null, coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, passesOverride: null, coverImageUrl: null, ticketUrl: null, galleryOverride: null, ...extra });
const ws = (cover: string | null = SERIES, format = 'recurring') => ({ series: { id: 's1', version: 7, format, name: 'Thursdays', lifecycle_status: 'live', default_venue_id: 'v1', default_description: null, default_cover_image_url: cover, default_ticket_url: null, default_local_start_time: '19:30', passes: null }, gallery: [], dates: [] }) as unknown as EventWorkspace;
type Step = { target: string; id: string; command: { kind: string; payload: Record<string, unknown> } };
const card = (d = date(), w = ws()) => {
  const onSave = vi.fn(async () => ({ ok: true, error: null }));
  const onBack = vi.fn();
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><NightBody ws={w} date={d} onSave={onSave} onBack={onBack} onCancelNight={vi.fn()} onBringBack={vi.fn()} /></MemoryRouter></QueryClientProvider>);
  return { onSave, onBack };
};
const open = async () => { await waitFor(() => expect(net.detail).toHaveBeenCalled()); await new Promise((r) => setTimeout(r, 0)); fireEvent.click(screen.getByTestId('nb-chip-flyer')); };
beforeEach(() => net.detail.mockReset().mockResolvedValue(detail()));
afterEach(cleanup);

describe('slice 17i: flyer is required, no remove button',() => {
  it('night sheet: a lone flyer cannot be removed and says why; with none it asks for the flyer', async () => {
    card();
    await open();
    expect(screen.queryByTestId('flyer-remove')).toBeNull();
    fireEvent.click(screen.getByTestId('flyer-preview'));
    expect((screen.getByTestId('fl-remove') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('A flyer is needed. Add another picture first.')).toBeTruthy();
    cleanup();
    card(date(), ws(null));
    await open();
    expect(screen.queryByTestId('flyer-preview')).toBeNull();
    expect(screen.queryByTestId('fl-remove')).toBeNull();
    expect(screen.getByText('Start with your flyer.')).toBeTruthy();
  });
  it('choosing a new flyer still sends the url', async () => {
    const { onSave } = card(date(), ws(null));
    await open();
    fireEvent.click(screen.getByTestId('fl-add-tile'));
    fireEvent.change(screen.getByTestId('gallery-file'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect((onSave.mock.calls[0] as unknown as [Step[]])[0][0].command.payload).toEqual({ cover_image_url: 'https://x.test/new.jpg' });
  });
  it('a blank night flyer shows no main picture, and Back to usual sends null', async () => {
    net.detail.mockResolvedValue(detail({ coverImageOverride: '', coverImageUrl: '' }));
    const { onBack } = card(date({ override_keys: ['cover_image_url'] }));
    await open();
    expect(screen.queryByTestId('flyer-preview')).toBeNull();
    fireEvent.click(screen.getByTestId('flyer-back'));
    await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1));
    expect(onBack.mock.calls[0][0].command.payload).toEqual({ cover_image_url: null });
  });
});
