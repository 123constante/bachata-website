// @vitest-environment jsdom
/* P693-P695: a failed save in editor v2 is seen, loses nothing, and works when tried again. The real editor and save run; only the network is faked. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { EventWorkspace } from '../../../events/eventModel';

const net = vi.hoisted(() => ({ series: vi.fn(), occ: vi.fn(), detail: vi.fn(), upload: vi.fn(), on: true }));
/** The venue check (organiser_venue_change_check_v1) answers "nobody holds a place, no flyer is hidden": the save under test goes straight on. */
vi.mock('@/modules/organiser/p3/data/venueChange', async (orig) => ({
  ...(await orig<object>()), checkVenuePeople: async () => ({ holders: 0, guestList: 0, holdersAll: 0, ownVenueDates: 0 }), fetchHiddenFlyer: async () => null,
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? net.on : t[k as string]) }) };
});
vi.mock('../../tickets/data', async (orig) => ({ ...((await orig()) as object), useSeriesTypes: () => ({ data: [], isSuccess: true }), useSummary: () => ({ data: { ok: true, types: [] }, isSuccess: true }) }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useRunCommands: () => vi.fn(), useSendOnce: () => (c: unknown, v: number | null, k: string) => net.series(c, v, k) }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  runOccurrenceCommand: (env: unknown) => net.occ(env),
  fetchDateDetail: (id: string) => net.detail(id),
  fetchCancellationReasons: async () => [],
}));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({ ...((await orig()) as object), useGoLiveCheck: () => ({ data: undefined, isError: false }) }));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [] }));
vi.mock('../StripeStrip', () => ({ StripeStrip: () => null }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: (...a: unknown[]) => net.upload(...a) }));
vi.mock('../../../shared/venueAdd', async (orig) => ({ ...((await orig()) as object), lookupSearch: async () => ({ ok: true, value: [], reason: '' }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: null }, { id: 'v2', name: 'Club Dos', neighbourhood: 'Hoxton', city_name: null }], isPending: false }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
import { EditorV2 } from '../EditorV2';

const OLD = 'https://x.test/old.jpg';
const PHOTO = 'https://x.test/p1.jpg';
const LINK = 'https://youtu.be/abcdefghijk';
const date = { id: 'o1', occurrence_date: '2026-11-26', version: 3, lifecycle_status: 'scheduled', has_override: true, override_keys: ['description'], session_overrides_count: 0, added_sessions_count: 0 };
const detail = { start: '19:30', end: '23:00', venueId: 'v1', venueOverride: null, descriptionOverride: 'Only tonight', coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, passesOverride: null, coverImageUrl: null, ticketUrl: null, galleryOverride: null };
const ws = (series: Record<string, unknown> = {}, gallery: string[] = [PHOTO]) => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', default_venue_id: 'v1', default_description: 'Usual', default_cover_image_url: OLD, default_ticket_url: null, passes: null, recurrence_rule: { mode: 'weekly', weekdays: [4] }, ...series },
  dates: [date], organiserIds: ['org1'], musicStyles: ['Bachata'], gallery, endedOn: null, sessions: [],
}) as unknown as EventWorkspace;
const page = (w: EventWorkspace, client: QueryClient, url: string) => (
  <QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}><EditorV2 ws={w} /></MemoryRouter></QueryClientProvider>);
const mount = (w = ws(), url = '/e?tab=every') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const v = render(page(w, client, url));
  /** the refetch after a save brings a new version */
  return { refetch: (n: EventWorkspace) => v.rerender(page(n, client, url)) };
};
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
const conflict = () => Object.assign(new Error('version_conflict: expected 7, got 9'), { code: 'P0001' });
const dropped = () => new TypeError('Failed to fetch');
const signedOut = () => Object.assign(new Error('permission_denied: authentication_required'), { code: 'P0001' });
const sent = () => net.series.mock.calls.map(([, v, k]) => [v, k]);

beforeEach(() => {
  net.on = true;
  net.series.mockReset(); net.occ.mockReset().mockResolvedValue({ new_version: 4 });
  net.detail.mockReset().mockResolvedValue(detail); net.upload.mockReset().mockResolvedValue('https://x.test/new.jpg');
  window.scrollTo = vi.fn() as never;
});
afterEach(cleanup);

const typeName = (v: string) => fireEvent.change(document.getElementById('nm-t')!, { target: { value: v } });
const nameValue = () => (document.getElementById('nm-t') as HTMLInputElement | null)?.value;

describe('trying again', () => {
  it('after a version conflict and the refetch, the retry sends the current version and saves', async () => {
    net.series.mockRejectedValueOnce(conflict()).mockResolvedValue({ new_version: 10 });
    const p = mount(); tap('nb-fact-name'); typeName('New name'); tap('name-done');
    await screen.findByTestId('name-refused');
    expect(nameValue()).toBe('New name');
    p.refetch(ws({ version: 9 }));
    tap('name-done');
    await waitFor(() => expect(nameValue()).toBeUndefined());
    expect(sent().map((x) => x[0])).toEqual([7, 9]);
    expect(screen.getByTestId('v2-toast').textContent).toContain('Saved');
  });
  it('a dropped connection retries under the SAME key, so a write that landed is not made twice', async () => {
    net.series.mockRejectedValueOnce(dropped()).mockResolvedValue({ new_version: 8 });
    const p = mount(); tap('nb-fact-name'); typeName('New name'); tap('name-done');
    await screen.findByTestId('name-refused');
    p.refetch(ws({ version: 8 }));
    tap('name-done');
    await waitFor(() => expect(nameValue()).toBeUndefined());
    expect(sent()).toHaveLength(2);
    expect(sent()[1][1]).toBe(sent()[0][1]);
  });
  it('a double tap sends one write and shows no error', async () => {
    let release!: (v: unknown) => void;
    net.series.mockReturnValue(new Promise((r) => { release = r; }));
    mount(); tap('nb-fact-music'); fireEvent.click(screen.getByRole('button', { name: 'Salsa' }));
    tap('music-done'); tap('music-done');
    await act(async () => { await new Promise((r) => { setTimeout(r, 5); }); });
    expect(screen.queryByTestId('save-fail')).toBeNull();
    await act(async () => { release({ new_version: 8 }); });
    expect(net.series).toHaveBeenCalledTimes(1);
  });
});

describe('every tab: a failed save keeps the sheet and says so', () => {
  it.each([['no signal', dropped], ['signed out', signedOut], ['conflict', conflict]])('music, %s: bar shown, picks kept, retry saves and clears the bar', async (_n, err) => {
    net.series.mockRejectedValueOnce(err()).mockResolvedValue({ new_version: 8 });
    mount(); tap('nb-fact-music'); fireEvent.click(screen.getByRole('button', { name: 'Salsa' })); tap('music-done');
    const bar = await screen.findByTestId('save-fail');
    expect(bar.textContent).not.toBe('');
    expect(bar.className).toBe('nb-fail'); // the class that sits above an open sheet
    expect(screen.getByRole('button', { name: 'Salsa' }).getAttribute('aria-pressed')).toBe('true');
    tap('music-done');
    await waitFor(() => expect(screen.queryByTestId('music-done')).toBeNull());
    expect(screen.queryByTestId('save-fail')).toBeNull();
  });
  it('description: typed text kept, bar shown; a tap puts the bar away', async () => {
    net.series.mockRejectedValue(dropped());
    mount(); tap('nb-chip-about');
    fireEvent.change(document.getElementById('ab-t')!, { target: { value: 'My new words' } });
    tap('about-publish');
    fireEvent.click(await screen.findByTestId('save-fail'));
    expect(screen.queryByTestId('save-fail')).toBeNull();
    expect((document.getElementById('ab-t') as HTMLTextAreaElement).value).toBe('My new words');
  });
  it('venue: the sheet stays open with its own line, and no second message', async () => {
    net.series.mockRejectedValue(dropped());
    mount(); tap('nb-chip-venue');
    tap('vf-how-name'); fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'Dos' } }); tap('vf-go');
    fireEvent.click(await screen.findByTestId('vf-row'));
    await screen.findByTestId('vf-error');
    expect(net.series).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('save-fail')).toBeNull();
  });
  it('video link: the error shows in the sheet and the typed link stays', async () => {
    net.series.mockRejectedValue(dropped());
    mount(); tap('nb-chip-video');
    fireEvent.change(screen.getByTestId('video-link'), { target: { value: LINK } }); tap('video-add');
    await screen.findByTestId('video-error');
    expect((screen.getByTestId('video-link') as HTMLInputElement).value).toBe(LINK);
  });
  it('flyer: an uploaded picture that is not saved leaves the old flyer and shows the error', async () => {
    net.on = false;
    net.series.mockRejectedValue(dropped());
    mount(); tap('fact-flyer');
    fireEvent.change(document.querySelector('.ev2-sheet input[type=file]')!, { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(net.series).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId('v2-sheet').querySelector('[role=alert]')?.textContent).toBeTruthy());
    expect(document.querySelector('.ev2-page .flyer')?.getAttribute('style')).toContain(OLD);
  });
  it('gallery (new look): a failed remove keeps the photo and shows the error', async () => {
    net.series.mockRejectedValue(dropped());
    mount(); tap('nb-chip-flyer');
    const tiles = () => [...screen.getByTestId('v2-sheet').querySelectorAll('button')];
    fireEvent.click(tiles().find((b) => b.innerHTML.includes('p1.jpg') || b.getAttribute('style')?.includes('p1.jpg'))!);
    fireEvent.click(tiles().find((b) => /remove/i.test(b.textContent ?? ''))!);
    await waitFor(() => expect(net.series).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId('v2-sheet').querySelector('[role=alert]')?.textContent).toBeTruthy());
  });
  it('make it live again with no sheet open: the refusal shows on the page', async () => {
    net.series.mockRejectedValue(dropped());
    mount(ws({ lifecycle_status: 'cancelled' }));
    fireEvent.click(screen.getByText(/make it live again/i));
    expect((await screen.findByTestId('live-again-error')).textContent).not.toBe('');
  });
  it('make it live again, double tapped: one write and no error', async () => {
    let release!: (v: unknown) => void;
    net.series.mockReturnValue(new Promise((r) => { release = r; }));
    mount(ws({ lifecycle_status: 'cancelled' }));
    fireEvent.click(screen.getByText(/make it live again/i)); fireEvent.click(screen.getByText(/make it live again/i));
    await act(async () => { await new Promise((r) => { setTimeout(r, 5); }); release({ new_version: 8 }); });
    expect(net.series).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('live-again-error')).toBeNull();
  });
});

describe('night and one-off', () => {
  it('night description: typed text kept, bar shown', async () => {
    net.occ.mockRejectedValue(dropped());
    mount(ws(), '/e'); await screen.findByTestId('nb-chip-about');
    await waitFor(() => expect(net.detail).toHaveBeenCalled());
    tap('nb-chip-about');
    await waitFor(() => expect(document.getElementById('ab-t')).not.toBeNull());
    fireEvent.change(document.getElementById('ab-t')!, { target: { value: 'Night words' } }); tap('about-publish');
    await screen.findByTestId('save-fail');
    expect((document.getElementById('ab-t') as HTMLTextAreaElement).value).toBe('Night words');
  });
  it('night description when the date cannot be read: no sheet, says so, sends nothing; Try again opens it', async () => {
    net.detail.mockRejectedValue(dropped());
    mount(ws(), '/e');
    // The chip waits while the date loads; once the read has failed a tap is kept for Try again.
    await screen.findByTestId('nb-load-fail'); tap('nb-chip-about');
    expect(document.getElementById('ab-t')).toBeNull();
    expect(net.occ).not.toHaveBeenCalled();
    net.detail.mockResolvedValue(detail);
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => expect((document.getElementById('ab-t') as HTMLTextAreaElement | null)?.value).toBe('Only tonight'));
    expect(screen.queryByTestId('nb-load-fail')).toBeNull();
  });
  it('back to the usual description: the sheet closes, so the bar says it did not save', async () => {
    net.occ.mockRejectedValue(dropped());
    mount(ws(), '/e'); await screen.findByTestId('nb-chip-about');
    await waitFor(() => expect(net.detail).toHaveBeenCalled());
    tap('nb-chip-about'); tap('about-back');
    expect((await screen.findByTestId('save-fail')).textContent).not.toBe('');
  });
  it('one-off name: the sheet keeps the typed name and shows why', async () => {
    net.series.mockRejectedValue(dropped());
    mount(ws({ format: 'one_off', recurrence_rule: null }), '/e');
    tap('nb-fact-name');
    typeName('New name'); tap('name-done');
    await screen.findByTestId('name-refused');
    expect(nameValue()).toBe('New name');
    expect(screen.queryByTestId('save-fail')).toBeNull();
  });
  it('a failed Undo still shows its own message', async () => {
    net.series.mockResolvedValueOnce({ new_version: 8 }).mockRejectedValue(dropped());
    mount(); tap('nb-fact-name'); typeName('New name'); tap('name-done');
    fireEvent.click(await screen.findByTestId('v2-toast-undo'));
    await waitFor(() => expect(screen.getByTestId('v2-toast').textContent).toBe("Couldn't undo. Reload and try again."));
    expect(screen.queryByTestId('save-fail')).toBeNull();
  });
});
