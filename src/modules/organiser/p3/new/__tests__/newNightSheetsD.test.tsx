// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { NewNightSheets } from '../newNightSheets';
import { heldCover, setHeldCover } from '../sheetsD';
import { blankCreate, createPayload, type CreateDraft } from '../model';
import type { SheetId } from '../NewNightPage';

const up = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('@/lib/uploadToR2', async (orig) => ({ ...(await orig<typeof import('@/lib/uploadToR2')>()), uploadToR2: up.fn }));

afterEach(() => { cleanup(); setHeldCover(null, 'sid'); up.fn.mockReset(); });

let last: CreateDraft;
let writes = 0;
function Host({ id, init }: { id: SheetId; init?: Partial<CreateDraft> }) {
  const [d, setD] = useState<CreateDraft>({ ...blankCreate('one_date', 'sid'), ...init });
  const [open, setOpen] = useState<SheetId | null>(id);
  last = d;
  return <NewNightSheets sheet={open} draft={d} commit={(f) => { writes += 1; setD(f); }} close={() => setOpen(null)} today="2026-11-02" />;
}
const go = (id: SheetId, init?: Partial<CreateDraft>) => { writes = 0; render(<Host id={id} init={init} />); };
const t = (id: string) => screen.getByTestId(id);

describe('Tickets sheet', () => {
  it('shows the orange hero and three rows', () => {
    go('price');
    expect(t('nnd-set').textContent).toBe('Set my price');
    ['web', 'door', 'free'].forEach((r) => expect(t(`nnd-row-${r}`)).toBeTruthy());
  });
  it('Set my price changes nothing in the draft and shows one short line', () => {
    go('price');
    fireEvent.click(t('nnd-set'));
    expect(t('nnd-not-ready').textContent).toBe('Selling tickets here is not ready yet.');
    expect(screen.queryByText('Selling here')).toBeNull();
    fireEvent.click(t('nns-close'));
    expect(writes).toBe(0);
    expect(last.prices).toEqual([]);
    expect(last.pay).toEqual([]);
  });
  it('web link needs https; saved link survives Close', () => {
    go('price');
    fireEvent.click(t('nnd-row-web'));
    fireEvent.click(t('nnd-save-link'));
    expect(t('nnd-err').textContent).toBe('Paste your link first.');
    fireEvent.change(t('nnd-link'), { target: { value: 'http://x.co' } });
    fireEvent.click(t('nnd-save-link'));
    expect(t('nnd-err').textContent).toBe('A ticket link must start with https://');
    expect((t('nnd-link') as HTMLInputElement).value).toBe('http://x.co');
    expect(last.ticketUrl).toBe('');
    fireEvent.change(t('nnd-link'), { target: { value: 'https://x.co/t' } });
    fireEvent.click(t('nnd-save-link'));
    fireEvent.click(t('nns-close'));
    expect(last.ticketUrl).toBe('https://x.co/t');
    expect(last.pay).toEqual(['ticket_link']);
  });
  it('Take it off on a link writes at once', () => {
    go('price', { ticketUrl: 'https://x.co/t', pay: ['ticket_link'] });
    fireEvent.click(t('nnd-row-web'));
    fireEvent.click(t('nnd-off-link'));
    fireEvent.click(t('nns-close'));
    expect(last.ticketUrl).toBe('');
    expect(last.pay).toEqual([]);
  });
  it('Door then Close keeps door', () => {
    go('price');
    fireEvent.click(t('nnd-row-door'));
    expect(t('nnd-state').textContent).toBe('Saved. Dancers see: Pay at the door.');
    fireEvent.click(t('nns-close'));
    expect(last.pay).toEqual(['door']);
  });
  it('free stands alone, Take it off clears it, both stay after Close', () => {
    go('price');
    fireEvent.click(t('nnd-row-door'));
    fireEvent.click(t('nnd-back'));
    fireEvent.click(t('nnd-row-free'));
    expect(last.pay).toEqual(['free']);
    expect(createPayload(last, { cityId: null }).payment_methods).toBe('free');
    fireEvent.click(t('nnd-off'));
    fireEvent.click(t('nns-close'));
    expect(last.pay).toEqual([]);
  });
  it('has no Done button; Close writes nothing when untouched', () => {
    go('price');
    expect(screen.queryByTestId('nnd-done')).toBeNull();
    fireEvent.click(t('nns-close'));
    expect(writes).toBe(0);
  });
});

describe('Flyer sheet', () => {
  const img = (type = 'image/jpeg', size = 1000) => new File([new Uint8Array(size)], 'f.jpg', { type });
  it('holds the picked cover on Done and never uploads it here', () => {
    go('flyer');
    fireEvent.change(t('nnd-cover-input'), { target: { files: [img()] } });
    expect(t('nnd-cover')).toBeTruthy();
    expect(heldCover('sid')).toBeNull();
    fireEvent.click(t('nnd-done'));
    expect(heldCover('sid')?.name).toBe('f.jpg');
    expect(up.fn).not.toHaveBeenCalled();
    expect(writes).toBe(0);
  });
  it('Close discards the pick; a wrong type is refused in words', () => {
    go('flyer');
    fireEvent.change(t('nnd-cover-input'), { target: { files: [img('application/pdf')] } });
    expect(t('nnd-flyer-err').textContent).toBeTruthy();
    fireEvent.change(t('nnd-cover-input'), { target: { files: [img()] } });
    fireEvent.click(t('nns-close'));
    expect(heldCover('sid')).toBeNull();
  });
  it('a flyer held for one series id is not offered for another', () => {
    setHeldCover(new File(['x'], 'old.jpg', { type: 'image/jpeg' }), 'other');
    expect(heldCover('sid')).toBeNull();
    go('flyer');
    expect(screen.queryByTestId('nnd-cover')).toBeNull();
    cleanup();
    setHeldCover(new File(['x'], 'mine.jpg', { type: 'image/jpeg' }), 'sid');
    go('flyer');
    expect(t('nnd-cover')).toBeTruthy();
  });
});

describe('Video sheet', () => {
  it('Close is disabled while a video uploads; a photo-worded failure is not shown', async () => {
    go('video');
    let rej: (e: Error) => void = () => {};
    up.fn.mockReturnValue(new Promise((_, r) => { rej = r; }));
    fireEvent.change(t('nnd-video-input'), { target: { files: [new File(['x'], 's.mp4', { type: 'video/mp4' })] } });
    await waitFor(() => expect((t('nns-close') as HTMLButtonElement).disabled).toBe(true));
    rej(new Error("That file type can't be uploaded. Please choose a JPG, PNG or WebP photo."));
    await waitFor(() => expect(t('nnd-video-err').textContent).not.toMatch(/photo/i));
    expect((t('nns-close') as HTMLButtonElement).disabled).toBe(false);
  });
  it('adds a YouTube link, refuses others, Done writes videoUrls and the payload', () => {
    go('video');
    fireEvent.change(t('nnd-video-link'), { target: { value: 'https://example.com/v' } });
    fireEvent.click(t('nnd-video-add'));
    expect(t('nnd-video-err').textContent).toContain('YouTube or Vimeo');
    expect((t('nnd-video-link') as HTMLInputElement).value).toBe('https://example.com/v');
    fireEvent.change(t('nnd-video-link'), { target: { value: 'https://youtu.be/abc' } });
    fireEvent.click(t('nnd-video-add'));
    fireEvent.click(t('nns-close'));
    expect(last.videoUrls).toEqual(['https://youtu.be/abc']);
    expect(createPayload(last, { cityId: null }).default_video_urls).toEqual(['https://youtu.be/abc']);
  });
  it('refuses a file over 50 MB without uploading; uploads a small one', async () => {
    go('video');
    const big = new File([''], 'big.mp4', { type: 'video/mp4' });
    Object.defineProperty(big, 'size', { value: 51 * 1024 * 1024 });
    fireEvent.change(t('nnd-video-input'), { target: { files: [big] } });
    expect(t('nnd-video-err').textContent).toContain('limit is 50 MB');
    expect(up.fn).not.toHaveBeenCalled();
    up.fn.mockResolvedValue('https://cdn.test/v.mp4');
    fireEvent.change(t('nnd-video-input'), { target: { files: [new File(['x'], 's.mp4', { type: 'video/mp4' })] } });
    await waitFor(() => expect(screen.getAllByTestId('nnd-vrow')).toHaveLength(1));
    expect(up.fn).toHaveBeenCalledWith(expect.any(File), 'venue-videos');
    fireEvent.click(t('nns-close'));
    expect(last.videoUrls).toEqual(['https://cdn.test/v.mp4']);
  });
  it('has no Done button; Close with nothing typed writes nothing', () => {
    go('video');
    expect(screen.queryByTestId('nnd-done')).toBeNull();
    fireEvent.click(t('nns-close'));
    expect(writes).toBe(0);
    expect(screen.queryByTestId('nns-sheet-video')).toBeNull();
  });
  it('Add writes the link at once', () => {
    go('video');
    fireEvent.change(t('nnd-video-link'), { target: { value: 'https://youtu.be/abc' } });
    fireEvent.click(t('nnd-video-add'));
    expect(writes).toBe(1);
    expect(last.videoUrls).toEqual(['https://youtu.be/abc']);
  });
  it('Remove writes at once', () => {
    go('video', { videoUrls: ['https://youtu.be/abc', 'https://vimeo.com/1'] });
    fireEvent.click(screen.getAllByTestId('nnd-vremove')[0]);
    expect(writes).toBe(1);
    expect(last.videoUrls).toEqual(['https://vimeo.com/1']);
  });
  it('Close with a valid typed link adds it and stays open; the next Close closes', () => {
    go('video');
    fireEvent.change(t('nnd-video-link'), { target: { value: 'https://youtu.be/abc' } });
    fireEvent.click(t('nns-close'));
    expect(last.videoUrls).toEqual(['https://youtu.be/abc']);
    expect(screen.getByTestId('nns-sheet-video')).toBeTruthy();
    fireEvent.click(t('nns-close'));
    expect(screen.queryByTestId('nns-sheet-video')).toBeNull();
  });
  it('Close with typed invalid text keeps the sheet open with the error; a second Close closes', () => {
    go('video');
    fireEvent.change(t('nnd-video-link'), { target: { value: 'nonsense' } });
    fireEvent.click(t('nns-close'));
    expect(screen.getByTestId('nns-sheet-video')).toBeTruthy();
    expect(t('nnd-video-err').textContent).toContain('YouTube or Vimeo');
    expect(writes).toBe(0);
    fireEvent.click(t('nns-close'));
    expect(screen.queryByTestId('nns-sheet-video')).toBeNull();
  });
  it('P424: an uploaded video survives Close, the background and Escape', async () => {
    for (const shut of [() => fireEvent.click(t('nns-close')), () => fireEvent.click(t('nns-scrim')), () => fireEvent.keyDown(document, { key: 'Escape' })]) {
      go('video');
      up.fn.mockResolvedValue('https://cdn.test/v.mp4');
      fireEvent.change(t('nnd-video-input'), { target: { files: [new File(['x'], 's.mp4', { type: 'video/mp4' })] } });
      await waitFor(() => expect((t('nns-close') as HTMLButtonElement).disabled).toBe(false));
      await waitFor(() => expect(screen.getAllByTestId('nnd-vrow')).toHaveLength(1));
      shut();
      expect(screen.queryByTestId('nns-sheet-video')).toBeNull();
      expect(last.videoUrls).toEqual(['https://cdn.test/v.mp4']);
      cleanup();
    }
  });
  it('background tap and Escape add a typed valid link and the sheet stays open', () => {
    for (const shut of [() => fireEvent.click(t('nns-scrim')), () => fireEvent.keyDown(document, { key: 'Escape' })]) {
      go('video');
      fireEvent.change(t('nnd-video-link'), { target: { value: 'https://youtu.be/abc' } });
      shut();
      expect(last.videoUrls).toEqual(['https://youtu.be/abc']);
      expect(screen.getByTestId('nns-sheet-video')).toBeTruthy();
      cleanup();
    }
  });
  it('background tap and Escape with invalid text keep the sheet open with the error; a second one closes', () => {
    for (const shut of [() => fireEvent.click(t('nns-scrim')), () => fireEvent.keyDown(document, { key: 'Escape' })]) {
      go('video');
      fireEvent.change(t('nnd-video-link'), { target: { value: 'https://example.com/v' } });
      shut();
      expect(t('nnd-video-err').textContent).toContain('YouTube or Vimeo');
      expect(screen.getByTestId('nns-sheet-video')).toBeTruthy();
      shut();
      expect(screen.queryByTestId('nns-sheet-video')).toBeNull();
      cleanup();
    }
  });
  it('remove, retype the same link, Close adds it again (one open sheet)', () => {
    go('video');
    const link = 'https://youtu.be/abc';
    fireEvent.change(t('nnd-video-link'), { target: { value: link } });
    fireEvent.click(t('nns-close'));
    expect(last.videoUrls).toEqual([link]);
    expect(screen.getByTestId('nns-sheet-video')).toBeTruthy();
    fireEvent.click(t('nnd-vremove'));
    expect(last.videoUrls).toEqual([]);
    fireEvent.change(t('nnd-video-link'), { target: { value: link } });
    fireEvent.click(t('nns-close'));
    expect(last.videoUrls).toEqual([link]);
    expect(screen.getByTestId('nns-sheet-video')).toBeTruthy();
  });
  it('a failed upload keeps the typed link', async () => {
    go('video');
    fireEvent.change(t('nnd-video-link'), { target: { value: 'https://vimeo.com/1' } });
    up.fn.mockRejectedValue(new Error('Nope'));
    fireEvent.change(t('nnd-video-input'), { target: { files: [new File(['x'], 's.mp4', { type: 'video/mp4' })] } });
    await waitFor(() => expect(t('nnd-video-err').textContent).toBe('Nope'));
    expect((t('nnd-video-link') as HTMLInputElement).value).toBe('https://vimeo.com/1');
  });
});
