// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const net = vi.hoisted(() => ({ detail: vi.fn(), upload: vi.fn(), on: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? net.on : t[k as string]) }) };
});
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id],
  fetchDateDetail: (id: string) => net.detail(id),
  fetchCancellationReasons: async () => [],
  occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  fetchOccurrenceProgramme: () => new Promise(() => undefined),
}));
vi.mock('../../tickets/data', () => ({ useSeriesTypes: () => ({ data: [] }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: 'London' }], isPending: false }) }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: (...a: unknown[]) => net.upload(...a) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
import { MemoryRouter } from 'react-router-dom';
import { ownedKeys } from '../NightCard';
import { NightBody } from '../NightBody';
import { FlyerSheet, countWord } from '../FlyerSheet';
import { MAX_GALLERY } from '../../../events/eventModel';

const date = (over: Partial<WorkspaceDate> = {}) => ({ id: 'o1', occurrence_date: '2026-11-26', version: 3, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...over }) as WorkspaceDate;
const detail = (extra: Record<string, unknown> = {}) => ({ start: '19:30', end: '23:00', venueId: 'v1', venueOverride: null, descriptionOverride: null, coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, passesOverride: null, coverImageUrl: null, ticketUrl: null, galleryOverride: null, ...extra });
const ws = (gallery: string[] = [], cover: string | null = 'https://x.test/series.jpg', format = 'recurring') => ({ series: { id: 's1', version: 7, format, name: 'Thursdays', lifecycle_status: 'live', default_venue_id: 'v1', default_description: null, default_cover_image_url: cover, default_ticket_url: null, default_local_start_time: '19:30', passes: null }, gallery, dates: [] }) as unknown as EventWorkspace;
const P = (n: number) => `https://x.test/p${n}.jpg`;
const YT = 'https://youtu.be/abcdefghijk';
type Call = [{ target: string; id: string; part: string; command: { kind: string; payload: Record<string, unknown> } }[], Record<string, unknown>[], string];
const file = (n = 'a.jpg') => new File(['x'], n, { type: 'image/jpeg' });
const pick = (id: string, files: File[]) => fireEvent.change(screen.getByTestId(id), { target: { files } });

const card = (d = date(), w = ws()) => {
  const onSave = vi.fn(async () => ({ ok: true, error: null }));
  const onBack = vi.fn();
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><NightBody ws={w} date={d} onSave={onSave} onBack={onBack} onCancelNight={vi.fn()} onBringBack={vi.fn()} /></MemoryRouter></QueryClientProvider>);
  return { onSave, onBack };
};
/** Night page: wait for the date to load, then tap the Flyer chip (flag organiserMatchEventPage). */
const openSheet = async () => { await waitFor(() => expect(net.detail).toHaveBeenCalled()); await new Promise((r) => setTimeout(r, 0)); fireEvent.click(screen.getByTestId('nb-chip-flyer')); };
const firstPick = () => { fireEvent.click(screen.getByTestId('fl-add-tile')); pick('gallery-file', [file()]); };
/** A night with no flyer of its own showing. */
const blank = () => net.detail.mockResolvedValue(detail({ coverImageOverride: '', coverImageUrl: '' }));
afterEach(cleanup);

describe('Flyer and photos on the night page', () => {
  beforeEach(() => { net.on = true; net.detail.mockReset().mockResolvedValue(detail()); net.upload.mockReset(); });
  afterEach(() => { net.on = false; });
  it('chip opens the sheet with the night words and an empty state', async () => {
    card(date(), ws([], null));
    await openSheet();
    expect(screen.getByRole('dialog', { name: 'Flyer and photos' })).toBeTruthy();
    expect(screen.getByText('Start with your flyer.')).toBeTruthy();
    expect(screen.getByText('This changes Thu 26 Nov only.')).toBeTruthy();
    expect(screen.queryByTestId('flyer-preview')).toBeNull();
    expect(screen.queryByTestId('flyer-remove')).toBeNull();
    expect(screen.queryByTestId('flyer-back')).toBeNull();
  });
  it('replace the flyer: one night step with cover_image_url, before, night toast', async () => {
    net.detail.mockResolvedValue(detail({ coverImageOverride: 'https://x.test/old.jpg', coverImageUrl: 'https://x.test/old.jpg', galleryOverride: [P(1)] }));
    const { onSave } = card();
    await openSheet();
    fireEvent.click(await screen.findByTestId('gallery-tile'));
    fireEvent.click(screen.getByTestId('fl-make-main'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps, before, label] = onSave.mock.calls[0] as unknown as Call;
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ target: 'occurrence', id: 'o1', part: 'Flyer', command: { kind: 'occurrence.set_override', payload: { cover_image_url: P(1), gallery: ['https://x.test/old.jpg'] } } });
    expect(before).toEqual([{ cover_image_url: 'https://x.test/old.jpg', gallery: [P(1)] }]);
    expect(label).toBe('Saved for Thursday 26 November only');
  });
  it('recurring, series cover empty: the night flyer also sets the series cover (two steps)', async () => {
    net.upload.mockResolvedValue('https://x.test/new.jpg');
    const { onSave } = card(date(), ws([], null));
    await openSheet();
    firstPick();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(net.upload).toHaveBeenCalledWith('s1', expect.any(File));
    const [steps, before] = onSave.mock.calls[0] as unknown as Call;
    expect(steps).toHaveLength(2);
    expect(steps[0]).toMatchObject({ target: 'occurrence', command: { payload: { cover_image_url: 'https://x.test/new.jpg' } } });
    expect(steps[1]).toMatchObject({ target: 'series', id: 's1', command: { payload: { default_cover_image_url: 'https://x.test/new.jpg' } } });
    expect(before).toHaveLength(2);
  });
  it('recurring, series cover already set: override only, series untouched', async () => {
    net.upload.mockResolvedValue('https://x.test/new.jpg');
    blank();
    const { onSave } = card();
    await openSheet();
    firstPick();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps] = onSave.mock.calls[0] as unknown as Call;
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ target: 'occurrence', command: { payload: { cover_image_url: 'https://x.test/new.jpg' } } });
  });
  it('one-off keeps setting both steps (#2010/#2015)', async () => {
    net.upload.mockResolvedValue('https://x.test/new.jpg');
    blank();
    const { onSave } = card(date(), ws([], 'https://x.test/series.jpg', 'one_off'));
    await openSheet();
    firstPick();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect((onSave.mock.calls[0] as unknown as Call)[0]).toHaveLength(2);
  });
  it('save failure shows the upload error path, never saves', async () => {
    net.upload.mockRejectedValue(new Error('boom'));
    const { onSave } = card(date(), ws([], null));
    await openSheet();
    firstPick();
    await waitFor(() => expect(screen.getByText('boom')).toBeTruthy());
    expect(onSave).not.toHaveBeenCalled();
  });
  it('upload error shows in the sheet, nothing saved', async () => {
    net.upload.mockRejectedValue(new Error('That file is too big.'));
    const { onSave } = card();
    await openSheet();
    firstPick();
    expect((await screen.findByTestId('flyer-error')).textContent).toBe('That file is too big.');
    expect(onSave).not.toHaveBeenCalled();
  });
  it('Back to the usual flyer shows only when changed, and runs back()', async () => {
    net.detail.mockResolvedValue(detail({ coverImageOverride: 'https://x.test/o.jpg' }));
    const { onBack } = card(date({ override_keys: ['cover_image_url'] }));
    await openSheet();
    fireEvent.click(screen.getByTestId('flyer-back'));
    await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1));
    const [step, before, label] = onBack.mock.calls[0];
    expect(step.command.payload).toEqual({ cover_image_url: null });
    expect(before).toEqual({ cover_image_url: 'https://x.test/o.jpg' });
    expect(label).toBe('Back to usual for Thursday 26 November');
    expect(screen.queryByTestId('v2-sheet')).toBeNull();
  });
  it('add photos: two files, ONE save with both urls appended, sheet stays open', async () => {
    net.upload.mockResolvedValueOnce(P(8)).mockResolvedValueOnce(P(9));
    const { onSave } = card(date(), ws([P(1)]));
    await openSheet();
    fireEvent.click(screen.getByTestId('fl-add-tile'));
    pick('gallery-file', [file('a.jpg'), file('b.jpg')]);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps, before] = onSave.mock.calls[0] as unknown as Call;
    expect(steps[0]).toMatchObject({ part: 'Gallery', command: { kind: 'occurrence.set_override', payload: { gallery: [P(1), P(8), P(9)] } } });
    expect(before).toEqual([{ gallery: null }]);
    expect(screen.getByRole('dialog', { name: 'Flyer and photos' })).toBeTruthy();
  });
  it('tile opens Photo sheet; remove saves the list without it, returns, "Photo removed", before = old list', async () => {
    net.detail.mockResolvedValue(detail({ galleryOverride: [P(1), P(2)] }));
    const { onSave } = card();
    await openSheet();
    await waitFor(() => expect(screen.getAllByTestId('gallery-tile')).toHaveLength(2));
    const tiles = screen.getAllByTestId('gallery-tile');
    expect(tiles[1].getAttribute('aria-label')).toBe('Photo 2');
    fireEvent.click(tiles[0]);
    expect(screen.getByRole('dialog', { name: 'Photo' })).toBeTruthy();
    fireEvent.click(screen.getByTestId('photo-remove'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps, before, label] = onSave.mock.calls[0] as unknown as Call;
    expect(steps[0].command.payload).toEqual({ gallery: [P(2)] });
    expect(before).toEqual([{ gallery: [P(1), P(2)] }]);
    expect(label).toBe('Photo removed');
    expect(await screen.findByRole('dialog', { name: 'Flyer and photos' })).toBeTruthy();
  });
  it('video tile: Video sheet, Back returns, "Video removed"', async () => {
    net.detail.mockResolvedValue(detail({ galleryOverride: [P(1), YT] }));
    const { onSave } = card();
    await openSheet();
    await waitFor(() => expect(screen.getAllByTestId('gallery-tile')).toHaveLength(2));
    expect(screen.getAllByTestId('gallery-tile')[1].getAttribute('aria-label')).toBe('Video 2');
    fireEvent.click(screen.getAllByTestId('gallery-tile')[1]);
    expect(screen.getByRole('dialog', { name: 'Video' })).toBeTruthy();
    fireEvent.click(screen.getByTestId('fl-back'));
    expect(screen.getByRole('dialog', { name: 'Flyer and photos' })).toBeTruthy();
    fireEvent.click(screen.getAllByTestId('gallery-tile')[1]);
    fireEvent.click(screen.getByTestId('photo-remove'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect((onSave.mock.calls[0] as unknown as Call)[2]).toBe('Video removed');
  });
  it('own photos do not make the flyer "Changed"', () => {
    expect(ownedKeys({ override_keys: ['gallery'] }, 'flyer')).toEqual([]);
    expect(ownedKeys({ override_keys: ['cover_image_url'] }, 'flyer')).toEqual(['cover_image_url']);
  });
});

const sheet = (over: Partial<React.ComponentProps<typeof FlyerSheet>> = {}) => {
  const p = { onFlyer: vi.fn(), onGallery: vi.fn(), onBoth: vi.fn(), onClose: vi.fn(), onBackToUsual: vi.fn() };
  render(<FlyerSheet seriesId="s1" flyer={null} gallery={[]} mode="usual" dateWords="Thursday 26 November" dayName="Thursday" {...p} {...over} />);
  return p;
};

describe('FlyerSheet (controlled)', () => {
  it('count word', () => {
    expect(countWord([])).toBe('');
    expect(countWord([P(1)])).toBe('1 photo');
    expect(countWord([P(1), P(2), P(3), P(4), YT])).toBe('4 photos, 1 video');
    expect(countWord([YT, 'https://vimeo.com/12345'])).toBe('2 videos');
  });
  it('texts per mode', () => {
    sheet();
    expect(screen.getByText('Photos and videos dancers see every Thursday.')).toBeTruthy();
    expect(screen.getByText('Photos and videos')).toBeTruthy();
    cleanup();
    sheet({ mode: 'oneOff', gallery: [P(1)] });
    expect(screen.getByText('Photos and videos dancers see on the event page.')).toBeTruthy();
    expect(screen.getByText('Photos and videos · 1 photo')).toBeTruthy();
    expect(screen.getByText('Tap a photo or video to see it large or remove it.')).toBeTruthy();
  });
  it('no remove button in night, every, one-off', () => {
    for (const mode of ['usual', 'oneOff'] as const) {
      sheet({ mode, flyer: 'https://x.test/f.jpg' });
      expect(screen.queryByTestId('flyer-remove')).toBeNull();
      expect(screen.queryByText('Remove the flyer')).toBeNull();
      expect(screen.queryByTestId('flyer-required')).toBeNull();
      cleanup();
    }
    sheet({ mode: 'oneOff' });
    expect(screen.getByTestId('flyer-required').textContent).toBe('A flyer is required to continue.');
  });
  it('usual: a picked photo calls onGallery with the usual label', async () => {
    net.upload.mockResolvedValue(P(5));
    const p = sheet();
    pick('gallery-file', [file()]);
    await waitFor(() => expect(p.onGallery).toHaveBeenCalledWith([P(5)], 'Saved for every Thursday'));
  });
  it('add video: valid saves and clears, invalid shows message, empty ignored', async () => {
    const p = sheet({ mode: 'oneOff' });
    fireEvent.click(screen.getByTestId('video-add'));
    expect(p.onGallery).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Or add a video link'), { target: { value: 'youtube.com/x' } });
    fireEvent.click(screen.getByTestId('video-add'));
    expect(screen.getByText('Paste a full link starting with https://')).toBeTruthy();
    expect(p.onGallery).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Or add a video link'), { target: { value: `  ${YT} ` } });
    fireEvent.click(screen.getByTestId('video-add'));
    await waitFor(() => expect(p.onGallery).toHaveBeenCalledWith([YT], 'Saved'));
    await waitFor(() => expect((screen.getByLabelText('Or add a video link') as HTMLInputElement).value).toBe(''));
  });
  it('limit disables both adds and says why', () => {
    sheet({ gallery: Array.from({ length: MAX_GALLERY }, (_, i) => P(i)) });
    expect(screen.getByText('That is the most photos and videos for one event.')).toBeTruthy();
    expect((screen.getByTestId('gallery-add') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('video-add') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('FlyerSheet new look (flag organiserMatchEventPage)', () => {
  const F = 'https://x.test/f.jpg';
  beforeEach(() => { net.on = true; net.upload.mockReset(); });
  afterEach(() => { net.on = false; });
  it('empty: starts with the flyer, no writes on Done', () => {
    const p = sheet({ mode: 'night' });
    expect(screen.getByText('Start with your flyer.')).toBeTruthy();
    expect(screen.getByText('This changes Thu 26 Nov only.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('fl-done'));
    expect(p.onClose).toHaveBeenCalled();
    expect(p.onFlyer).not.toHaveBeenCalled();
    expect(p.onGallery).not.toHaveBeenCalled();
  });
  it('grid marks Main; main sheet disables Remove with a reason when alone', () => {
    sheet({ flyer: F });
    expect(screen.getByText(/Main/)).toBeTruthy();
    fireEvent.click(screen.getByTestId('flyer-preview'));
    expect(screen.getByText('Dancers see this one first.')).toBeTruthy();
    expect((screen.getByTestId('fl-remove') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('A flyer is needed. Add another picture first.')).toBeTruthy();
  });
  it('make main swaps flyer and photo; move later reorders', async () => {
    const p = sheet({ flyer: F, gallery: [P(1), P(2)] });
    fireEvent.click(screen.getAllByTestId('gallery-tile')[0]);
    fireEvent.click(screen.getByTestId('fl-later'));
    await waitFor(() => expect(p.onGallery).toHaveBeenCalledWith([P(2), P(1)], 'Saved for every Thursday'));
    expect(p.onBoth).not.toHaveBeenCalled();
    cleanup();
    const q = sheet({ flyer: F, gallery: [P(1), P(2)] });
    fireEvent.click(screen.getAllByTestId('gallery-tile')[1]);
    fireEvent.click(screen.getByTestId('fl-make-main'));
    await waitFor(() => expect(q.onBoth).toHaveBeenCalledWith(P(2), [P(1), F], 'Saved for every Thursday'));
    expect(q.onFlyer).not.toHaveBeenCalled();
  });
  it('video is never main, and the add view has no video link field', async () => {
    const p = sheet({ flyer: F, gallery: [YT] });
    fireEvent.click(screen.getByTestId('gallery-tile'));
    expect((screen.getByTestId('fl-make-main') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('A video cannot be the main picture.')).toBeTruthy();
    cleanup();
    const q = sheet();
    fireEvent.click(screen.getByTestId('fl-add-tile'));
    expect(screen.queryByLabelText('Or paste a video link')).toBeNull();
    expect(screen.queryByTestId('video-add')).toBeNull();
    expect(q.onGallery).not.toHaveBeenCalled();
    expect(p.onGallery).not.toHaveBeenCalled();
  });
  it('first picked photo becomes the flyer', async () => {
    net.upload.mockResolvedValueOnce(P(7)).mockResolvedValueOnce(P(8));
    const p = sheet();
    fireEvent.click(screen.getByTestId('fl-add-tile'));
    pick('gallery-file', [file('a.jpg'), file('b.jpg')]);
    await waitFor(() => expect(p.onBoth).toHaveBeenCalledWith(P(7), [P(8)], 'Saved for every Thursday'));
    expect(p.onFlyer).not.toHaveBeenCalled();
  });
  it('full: Full tile is disabled and says why', () => {
    sheet({ flyer: F, gallery: Array.from({ length: 10 }, (_, i) => P(i)) });
    expect((screen.getByTestId('fl-add-tile') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('gallery-full').textContent).toContain('Remove one to add another.');
  });
  it('a failed two-part save keeps the old flyer: one onBoth run, nothing else sent, error shown', async () => {
    const onBoth = vi.fn().mockRejectedValue(new Error('Not saved. Try again.'));
    const p = sheet({ flyer: F, gallery: [P(1)], onBoth });
    fireEvent.click(screen.getByTestId('gallery-tile'));
    fireEvent.click(screen.getByTestId('fl-make-main'));
    await waitFor(() => expect(screen.getByTestId('flyer-error').textContent).toContain('Not saved'));
    expect(onBoth).toHaveBeenCalledTimes(1);
    expect(p.onFlyer).not.toHaveBeenCalled();
    expect(p.onGallery).not.toHaveBeenCalled();
    expect(screen.getByTestId('photo-big')).toBeTruthy(); // still on the photo sheet, not "saved"
  });
  it('Move earlier on the first photo moves it into Main; on a video it is disabled', async () => {
    const p = sheet({ flyer: F, gallery: [P(1), P(2)] });
    fireEvent.click(screen.getAllByTestId('gallery-tile')[0]);
    const earlier = screen.getByTestId('fl-earlier') as HTMLButtonElement;
    expect(earlier.disabled).toBe(false);
    fireEvent.click(earlier);
    await waitFor(() => expect(p.onBoth).toHaveBeenCalledWith(P(1), [F, P(2)], 'Saved for every Thursday'));
    cleanup();
    sheet({ flyer: F, gallery: [YT] });
    fireEvent.click(screen.getByTestId('gallery-tile'));
    expect((screen.getByTestId('fl-earlier') as HTMLButtonElement).disabled).toBe(true);
  });
  it('Main with a video first: Remove and Move later promote the first photo, never the video', async () => {
    const p = sheet({ flyer: F, gallery: [YT, P(2)] });
    fireEvent.click(screen.getByTestId('flyer-preview'));
    fireEvent.click(screen.getByTestId('fl-remove'));
    await waitFor(() => expect(p.onBoth).toHaveBeenCalledWith(P(2), [YT], 'Saved for every Thursday'));
    cleanup();
    const q = sheet({ flyer: F, gallery: [YT, P(2)] });
    fireEvent.click(screen.getByTestId('flyer-preview'));
    fireEvent.click(screen.getByTestId('fl-later'));
    await waitFor(() => expect(q.onBoth).toHaveBeenCalledWith(P(2), [YT, F], 'Saved for every Thursday'));
    cleanup();
    const r = sheet({ flyer: F, gallery: [YT] });
    fireEvent.click(screen.getByTestId('flyer-preview'));
    expect((screen.getByTestId('fl-remove') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('fl-later') as HTMLButtonElement).disabled).toBe(true);
    expect(r.onBoth).not.toHaveBeenCalled();
  });
  it('limit is 10 pictures; Back to usual stays for a night with its own flyer', () => {
    sheet({ flyer: F, gallery: Array.from({ length: 10 }, (_, i) => P(i)), mode: 'night', changed: true });
    expect(screen.getByTestId('gallery-full').textContent).toContain('10 of 10');
    fireEvent.click(screen.getByTestId('flyer-back'));
  });
  it('flag off keeps today words', () => {
    net.on = false;
    sheet();
    expect(screen.getByText('Nothing here yet.')).toBeTruthy();
  });
});
