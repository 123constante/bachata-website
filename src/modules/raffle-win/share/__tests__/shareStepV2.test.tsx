// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ share: vi.fn() }));
vi.mock('../../sharePoster', async (orig) => ({
  ...(await orig<typeof import('../../sharePoster')>()),
  renderPoster: () => Promise.resolve(),
  canvasToPng: () => Promise.resolve(new Blob(['x'], { type: 'image/png' })),
  sharePosterFile: (...a: unknown[]) => h.share(...a),
  downloadPng: vi.fn(),
}));
import { ShareStep } from '../ShareStep';

const night = {
  occurrenceId: 'o1', title: 'Sensual Thursdays', startLocal: '2026-11-26T20:30',
  venueName: 'Bar Luna, Shoreditch', posterUrl: null, publicEventId: 'e1',
};
const setup = (link = 'x/e1') => {
  const onDone = vi.fn();
  render(<ShareStep night={night} dancersInDraw={148} link={link} firstName="Maya" onDone={onDone} />);
  return onDone;
};
const labels = () => [...screen.getAllByRole('button'), ...screen.queryAllByRole('link')]
  .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  .map((b) => b.textContent);
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('raffleWinCopyV2 share step', () => {
  it('order, heading, note, old copy gone', () => {
    setup();
    expect(labels()).toEqual(['Send on WhatsApp', 'Share', 'Save image', 'Show my QR']);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('You won! Show your friends');
    expect(screen.getByText('Your QR is saved in your dashboard and emailed to you.')).toBeTruthy();
    expect(screen.queryByText('Share your win')).toBeNull();
    expect(screen.queryByText('Skip, show my QR')).toBeNull();
    expect(screen.queryByText(/Tell your friends/)).toBeNull();
  });

  it('friends note sits directly after the h1', () => {
    setup();
    const note = screen.getByTestId('share-friends-note');
    expect(note.textContent).toBe('Your friends can enter the next draw too.');
    expect(screen.getByRole('heading', { level: 1 }).nextElementSibling).toBe(note);
  });

  it.each(['x/e1', 'https://x/e1', 'http://x/e1'])('WhatsApp href for %s has no double scheme', (link) => {
    const onDone = setup(link);
    const a = screen.getByTestId('share-whatsapp') as HTMLAnchorElement;
    const href = a.getAttribute('href') as string;
    expect(href.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(href.slice('https://wa.me/?text='.length))).toBe('I won a free night at Sensual Thursdays! https://x/e1');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    a.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(a);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('Show my QR calls onDone', () => {
    const onDone = setup();
    fireEvent.click(screen.getByTestId('share-show-qr'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('failed share shows the line', async () => {
    h.share.mockResolvedValueOnce('failed');
    setup();
    await waitFor(() => expect((screen.getByText('Share') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByText('Share'));
    expect((await screen.findByTestId('share-failed')).textContent).toBe('Couldn' + '\u2019' + 't share. Try Save image.');
  });
});
