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

afterEach(() => { cleanup(); setHeldCover(null); up.fn.mockReset(); });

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
  it('Set my price: blank is refused, then Done writes a price row', () => {
    go('price');
    fireEvent.click(t('nnd-set'));
    expect(t('nnd-get').textContent).toBe('Type your price. 0 is free.');
    fireEvent.click(t('nnd-save-price'));
    expect(t('nnd-err').textContent).toBe('Type your price first.');
    fireEvent.change(t('nnd-price'), { target: { value: '12' } });
    expect(t('nnd-get').textContent).toBe('You get about £11.62 per ticket. No booking fee.');
    fireEvent.click(t('nnd-save-price'));
    fireEvent.click(t('nnd-done'));
    expect(last.prices).toHaveLength(1);
    expect(last.prices[0].price).toBe('12');
    expect(screen.queryByTestId('nns-sheet-price')).toBeNull();
  });
  it('a typed price is kept when the price is wrong, and 0 is free words', () => {
    go('price');
    fireEvent.click(t('nnd-set'));
    fireEvent.change(t('nnd-price'), { target: { value: '1x' } });
    fireEvent.click(t('nnd-save-price'));
    expect(t('nnd-err').textContent).toBe('Use a price like 12 or 12.50.');
    expect((t('nnd-price') as HTMLInputElement).value).toBe('1x');
    fireEvent.change(t('nnd-price'), { target: { value: '0' } });
    expect(t('nnd-get').textContent).toBe('Free ticket. Nothing to pay.');
  });
  it('web link needs https, then saves the ticket url and ticket_link', () => {
    go('price');
    fireEvent.click(t('nnd-row-web'));
    fireEvent.click(t('nnd-save-link'));
    expect(t('nnd-err').textContent).toBe('Paste your link first.');
    fireEvent.change(t('nnd-link'), { target: { value: 'http://x.co' } });
    fireEvent.click(t('nnd-save-link'));
    expect(t('nnd-err').textContent).toBe('A ticket link must start with https://');
    fireEvent.change(t('nnd-link'), { target: { value: 'https://x.co/t' } });
    fireEvent.click(t('nnd-save-link'));
    fireEvent.click(t('nnd-done'));
    expect(last.ticketUrl).toBe('https://x.co/t');
    expect(last.pay).toEqual(['ticket_link']);
  });
  it('door and free set payment_methods; free stands alone; take it off', () => {
    go('price');
    fireEvent.click(t('nnd-row-door'));
    expect(t('nnd-state').textContent).toBe('Saved. Dancers see: Pay at the door.');
    fireEvent.click(t('nnd-back'));
    fireEvent.click(t('nnd-row-free'));
    fireEvent.click(t('nnd-back'));
    fireEvent.click(t('nnd-done'));
    expect(last.pay).toEqual(['free']);
    expect(createPayload(last, { cityId: null }).payment_methods).toBe('free');
  });
  it('Close discards, unchanged Done writes nothing', () => {
    go('price');
    fireEvent.click(t('nnd-row-door'));
    fireEvent.click(t('nnd-back'));
    fireEvent.click(t('nns-close'));
    expect(writes).toBe(0);
    cleanup();
    go('price');
    fireEvent.click(t('nnd-done'));
    expect(writes).toBe(0);
  });
  it('a price already set shows Change my price and its row', () => {
    go('price', { prices: [{ id: 'a', name: 'Ticket', price: '8', currency: 'GBP' }] });
    expect(t('nnd-change')).toBeTruthy();
    expect(screen.getByText('Ticket, £8')).toBeTruthy();
  });
});

describe('Flyer sheet', () => {
  const img = (type = 'image/jpeg', size = 1000) => new File([new Uint8Array(size)], 'f.jpg', { type });
  it('holds the picked cover on Done and never uploads it here', () => {
    go('flyer');
    fireEvent.change(t('nnd-cover-input'), { target: { files: [img()] } });
    expect(t('nnd-cover')).toBeTruthy();
    expect(heldCover()).toBeNull();
    fireEvent.click(t('nnd-done'));
    expect(heldCover()?.name).toBe('f.jpg');
    expect(up.fn).not.toHaveBeenCalled();
    expect(writes).toBe(0);
  });
  it('Close discards the pick; a wrong type is refused in words', () => {
    go('flyer');
    fireEvent.change(t('nnd-cover-input'), { target: { files: [img('application/pdf')] } });
    expect(t('nnd-flyer-err').textContent).toBeTruthy();
    fireEvent.change(t('nnd-cover-input'), { target: { files: [img()] } });
    fireEvent.click(t('nns-close'));
    expect(heldCover()).toBeNull();
  });
});

describe('Video sheet', () => {
  it('adds a YouTube link, refuses others, Done writes videoUrls and the payload', () => {
    go('video');
    fireEvent.change(t('nnd-video-link'), { target: { value: 'https://example.com/v' } });
    fireEvent.click(t('nnd-video-add'));
    expect(t('nnd-video-err').textContent).toContain('YouTube or Vimeo');
    expect((t('nnd-video-link') as HTMLInputElement).value).toBe('https://example.com/v');
    fireEvent.change(t('nnd-video-link'), { target: { value: 'https://youtu.be/abc' } });
    fireEvent.click(t('nnd-video-add'));
    fireEvent.click(t('nnd-done'));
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
    fireEvent.click(t('nnd-done'));
    expect(last.videoUrls).toEqual(['https://cdn.test/v.mp4']);
  });
  it('Close discards; unchanged Done writes nothing', () => {
    go('video');
    fireEvent.change(t('nnd-video-link'), { target: { value: 'https://youtu.be/abc' } });
    fireEvent.click(t('nnd-video-add'));
    fireEvent.click(t('nns-close'));
    expect(writes).toBe(0);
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
