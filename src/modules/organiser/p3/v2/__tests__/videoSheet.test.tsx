// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const net = vi.hoisted(() => ({ upload: vi.fn(), on: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? net.on : t[k as string]) }) };
});
vi.mock('@/lib/uploadToR2', async (orig) => ({ ...((await orig()) as object), uploadToR2: (...a: unknown[]) => net.upload(...a) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ fetchOrganiserPages: async () => [], useSeriesRole: () => ({ role: 'owner', loading: false, myPages: [] }) }));
vi.mock('../../tickets/data', () => ({
  useSeriesTypes: () => ({ data: [], isSuccess: true, isError: false, refetch: () => {} }),
  useSummary: () => ({ data: { ok: true, types: [] }, isSuccess: true, isError: false, refetch: () => {} }),
}));
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import { VideoSheet } from '../VideoSheet';
import { NightVideo } from '../NightVideo';
import { EveryBody } from '../EveryBody';

const YT = 'https://youtu.be/abcdefghijk';
const MP4 = 'https://cdn.test/venue-videos/a.mp4';
const PH = 'https://x.test/p1.jpg';
const vid = (n = 'a.mp4', type = 'video/mp4', size = 10) => { const f = new File(['x'], n, { type }); Object.defineProperty(f, 'size', { value: size }); return f; };
const setup = (gallery: string[] = [], mode: 'night' | 'usual' | 'oneOff' = 'usual', onGallery = vi.fn(async () => undefined)) => {
  const onClose = vi.fn();
  render(<VideoSheet gallery={gallery} mode={mode} dateWords="Thursday 26 November" onGallery={onGallery} onClose={onClose} />);
  return { onGallery, onClose };
};
beforeEach(() => { net.upload.mockReset(); });
afterEach(cleanup);

describe('VideoSheet', () => {
  it('empty: upload, link, Add, help and scope lines', () => {
    setup();
    expect(screen.getByText('⬆ Upload from my phone')).toBeTruthy();
    expect(screen.getByText('YouTube or Vimeo link, or a short clip up to 50 MB.')).toBeTruthy();
    expect(screen.getByText('Same every week.')).toBeTruthy();
    expect((screen.getByTestId('video-add') as HTMLButtonElement).disabled).toBe(true);
  });
  it('closing untouched sends nothing', () => {
    const { onGallery, onClose } = setup([PH]);
    fireEvent.click(screen.getByTestId('v2-sheet-close'));
    expect(onClose).toHaveBeenCalled();
    expect(onGallery).not.toHaveBeenCalled();
  });
  it('a good link is appended and photos are kept', async () => {
    const { onGallery } = setup([PH]);
    fireEvent.change(screen.getByTestId('video-link'), { target: { value: YT } });
    fireEvent.click(screen.getByTestId('video-add'));
    await waitFor(() => expect(onGallery).toHaveBeenCalledWith([PH, YT], expect.any(String)));
  });
  it('Instagram and TikTok links show their line and send nothing', () => {
    const { onGallery } = setup();
    fireEvent.change(screen.getByTestId('video-link'), { target: { value: 'https://www.instagram.com/reel/abc' } });
    fireEvent.click(screen.getByTestId('video-add'));
    expect(screen.getByText('Instagram and TikTok links do not play here. Upload the video instead.')).toBeTruthy();
    expect(onGallery).not.toHaveBeenCalled();
  });
  it('a bad link shows its line and keeps the typed text', () => {
    const { onGallery } = setup();
    fireEvent.change(screen.getByTestId('video-link'), { target: { value: 'https://example.com/x' } });
    fireEvent.click(screen.getByTestId('video-add'));
    expect(screen.getByText('Paste a YouTube or Vimeo link.')).toBeTruthy();
    expect((screen.getByTestId('video-link') as HTMLInputElement).value).toBe('https://example.com/x');
    expect(onGallery).not.toHaveBeenCalled();
  });
  it('a failed save shows its error and keeps the link', async () => {
    setup([], 'usual', vi.fn(async () => { throw new Error('Save failed'); }));
    fireEvent.change(screen.getByTestId('video-link'), { target: { value: YT } });
    fireEvent.click(screen.getByTestId('video-add'));
    expect((await screen.findByTestId('video-error')).textContent).toBe('Save failed');
    expect((screen.getByTestId('video-link') as HTMLInputElement).value).toBe(YT);
  });
  it('upload: wrong type and too big show a line, nothing sent', () => {
    const { onGallery } = setup();
    fireEvent.change(screen.getByTestId('video-file'), { target: { files: [vid('a.jpg', 'image/jpeg')] } });
    expect(screen.getByTestId('video-error').textContent).toBe('Choose a video file.');
    fireEvent.change(screen.getByTestId('video-file'), { target: { files: [vid('a.mp4', 'video/mp4', 60 * 1048576)] } });
    expect(screen.getByTestId('video-error').textContent).toContain('The limit is 50 MB');
    expect(net.upload).not.toHaveBeenCalled();
    expect(onGallery).not.toHaveBeenCalled();
  });
  it('upload saves the stored url after the flyer and photos', async () => {
    net.upload.mockResolvedValue(MP4);
    const { onGallery } = setup([PH]);
    fireEvent.change(screen.getByTestId('video-file'), { target: { files: [vid()] } });
    await waitFor(() => expect(onGallery).toHaveBeenCalledWith([PH, MP4], expect.any(String)));
  });
  it('closing during an upload saves no half result', async () => {
    let done: (u: string) => void = () => undefined;
    net.upload.mockReturnValue(new Promise<string>((r) => { done = r; }));
    const { onGallery, onClose } = setup();
    fireEvent.change(screen.getByTestId('video-file'), { target: { files: [vid()] } });
    fireEvent.click(screen.getByTestId('v2-sheet-close'));
    done(MP4);
    await Promise.resolve(); await Promise.resolve();
    expect(onClose).toHaveBeenCalled();
    expect(onGallery).not.toHaveBeenCalled();
  });
  it('has video: replace keeps its place, remove keeps the rest', async () => {
    const { onGallery } = setup([PH, YT, 'https://x.test/p2.jpg']);
    expect(screen.getByText('Upload a different one')).toBeTruthy();
    net.upload.mockResolvedValue(MP4);
    fireEvent.change(screen.getByTestId('video-file'), { target: { files: [vid()] } });
    await waitFor(() => expect(onGallery).toHaveBeenCalledWith([PH, MP4, 'https://x.test/p2.jpg'], expect.any(String)));
    fireEvent.click(screen.getByTestId('video-remove'));
    await waitFor(() => expect(onGallery).toHaveBeenCalledWith([PH, 'https://x.test/p2.jpg'], expect.any(String)));
  });
  it('full gallery with no video disables adding with a reason', () => {
    setup(Array.from({ length: 10 }, (_, i) => `https://x.test/p${i}.jpg`));
    expect(screen.getByTestId('video-full')).toBeTruthy();
    expect((screen.getByTestId('video-add') as HTMLButtonElement).disabled).toBe(true);
  });
  it('night scope line names the date', () => {
    setup([], 'night');
    expect(screen.getByTestId('video-scope').textContent).toBe('This changes Thursday 26 November only.');
  });
});

const wsOf = (format: string, gallery: string[] = []) => ({
  series: { id: 's1', version: 7, format, name: 'Fridays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } }, default_venue_id: null, default_description: null, default_cover_image_url: null, default_ticket_url: null, default_local_start_time: null, default_duration: null, passes: null, default_start_date: '2026-01-01', created_at: null },
  gallery, musicStyles: [], organiserIds: ['org1'], endedOn: null, dates: [],
}) as unknown as EventWorkspace;
const night = (w: EventWorkspace, gallery: string[], open = true, ownGallery: boolean | null = JSON.stringify(gallery) !== JSON.stringify(w.gallery ?? [])) => {
  const p = { onClose: vi.fn(), onOpen: vi.fn(), onGallery: vi.fn(async () => undefined), onUsualGallery: vi.fn(async () => undefined), onVideoSaved: vi.fn(), onFlyer: vi.fn(), onBackToUsual: vi.fn() };
  render(<NightVideo ws={w} date={{ id: 'd1', occurrence_date: '2026-12-11' } as never} soldCount={0} flyer={null} gallery={gallery} dateWords="Fri 11 Dec" changed={false} open={open} ownGallery={ownGallery} {...p} />);
  return p;
};
const addYt = () => { fireEvent.change(screen.getByTestId('video-link'), { target: { value: YT } }); fireEvent.click(screen.getByTestId('video-add')); };

describe('video sheet fix round 1', () => {
  it('copy has no raw non-ASCII (B-N8)', () => {
    const src = readFileSync('src/modules/organiser/p3/v2/copyVideo.ts', 'utf8');
    expect(/[^\u0000-\u007f]/.test(src)).toBe(false);
    setup();
    expect(screen.getByText('\u2B06 Upload from my phone')).toBeTruthy();
  });
  it('Remove video sits 10px below the button above it', () => {
    setup([YT]);
    expect(screen.getByTestId('video-remove').style.marginTop).toBe('10px');
  });
  it('Every tab: the Video chip opens the video sheet with the usual scope', () => {
    const saveNow = vi.fn(async () => ({ ok: true, error: null }));
    render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><EveryBody ws={wsOf('recurring')} day="Friday" saveNow={saveNow} /></QueryClientProvider></MemoryRouter>);
    fireEvent.click(screen.getByTestId('nb-chip-video'));
    expect(screen.getByTestId('video-link')).toBeTruthy();
    expect(screen.getByText('Same every week.')).toBeTruthy();
  });
  it('night page of a weekly event: saves to the usual gallery, closes, tells the page', async () => {
    const p = night(wsOf('recurring', [PH]), [PH]);
    expect(screen.getByText('Same every week.')).toBeTruthy();
    addYt();
    await waitFor(() => expect(p.onUsualGallery).toHaveBeenCalledWith([PH, YT], expect.any(String)));
    await waitFor(() => expect(p.onClose).toHaveBeenCalled());
    expect(p.onVideoSaved).toHaveBeenCalledWith('added');
    expect(p.onGallery).not.toHaveBeenCalled();
  });
  it('night page: a failed usual save shows its error, keeps the link, does not close', async () => {
    const p = night(wsOf('recurring'), []);
    p.onUsualGallery.mockRejectedValueOnce(new Error('Save failed'));
    addYt();
    expect((await screen.findByTestId('video-error')).textContent).toBe('Save failed');
    expect((screen.getByTestId('video-link') as HTMLInputElement).value).toBe(YT);
    expect(p.onClose).not.toHaveBeenCalled();
    expect(p.onVideoSaved).not.toHaveBeenCalled();
  });
  it('night page: a date with its own gallery keeps the per-date write and line', async () => {
    const p = night(wsOf('recurring', [PH]), ['https://x.test/own.jpg']);
    expect(screen.getByTestId('video-scope').textContent).toBe('This changes Fri 11 Dec only.');
    addYt();
    await waitFor(() => expect(p.onGallery).toHaveBeenCalled());
    expect(p.onUsualGallery).not.toHaveBeenCalled();
  });
  it('night page of a one-off: per-date write, no scope line', async () => {
    const p = night(wsOf('one_off'), []);
    expect(screen.queryByTestId('video-scope')).toBeNull();
    addYt();
    await waitFor(() => expect(p.onGallery).toHaveBeenCalled());
    expect(p.onUsualGallery).not.toHaveBeenCalled();
  });
  it('chip reads the done way once there is a video', () => {
    night(wsOf('recurring', [YT]), [YT], false);
    const chip = screen.getByTestId('nb-chip-video');
    expect(chip.textContent).toBe('\u2713 Video');
    expect(chip.className).toContain('nb-chip-done');
  });
  it('chip is plain Video with no video', () => {
    night(wsOf('recurring', [PH]), [PH], false);
    expect(screen.getByTestId('nb-chip-video').textContent).toBe('Video');
  });
});
