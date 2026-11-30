// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ share: vi.fn(), on: false, hold: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'raffleWinFixes' ? h.on : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../sharePoster', async (orig) => ({
  ...(await orig<typeof import('../../sharePoster')>()),
  renderPoster: () => (h.hold ? new Promise<void>(() => undefined) : Promise.resolve()),
  canvasToPng: () => Promise.resolve(new Blob(['x'], { type: 'image/png' })),
  sharePosterFile: (...a: unknown[]) => h.share(...a),
  downloadPng: vi.fn(),
}));
import { ShareStep } from '../ShareStep';

const night = {
  occurrenceId: 'o1', title: 'Sensual Thursdays', startLocal: '2026-11-26T20:30',
  venueName: 'Bar Luna, Shoreditch', posterUrl: null, publicEventId: 'e1',
};
const setup = () => {
  const onDone = vi.fn();
  render(<ShareStep night={night} dancersInDraw={148} link="x/e1" firstName="Maya" onDone={onDone} />);
  return onDone;
};
const labels = () => screen.getAllByRole('button').map((b) => b.textContent);
beforeEach(() => { h.on = false; h.hold = false; });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('raffleWinFixes share step', () => {
  it('flag OFF: Share / Save image / Skip, no note', async () => {
    setup();
    expect(labels()).toEqual(['Share', 'Save image', 'Skip, show my QR']);
    expect(screen.queryByTestId('share-show-qr')).toBeNull();
    expect(screen.queryByText(/saved in your dashboard/)).toBeNull();
  });

  it('flag ON: Show my QR first, then Share, Save image; no Skip; note shown', async () => {
    h.on = true;
    setup();
    expect(labels()).toEqual(['Show my QR', 'Share', 'Save image']);
    expect(screen.getByText('Your QR is saved in your dashboard and emailed to you.')).toBeTruthy();
  });

  it('flag ON: Show my QR calls onDone before the poster is ready', () => {
    h.on = true; h.hold = true;
    const onDone = setup();
    expect((screen.getByText('Share') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByText('Save image') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('share-show-qr'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('flag ON: failed share shows the line, cleared on next tap', async () => {
    h.on = true; h.share.mockResolvedValueOnce('failed').mockResolvedValueOnce('cancelled');
    setup();
    await waitFor(() => expect((screen.getByText('Share') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByText('Share'));
    expect((await screen.findByTestId('share-failed')).textContent).toBe('Couldn’t share. Try Save image.');
    fireEvent.click(screen.getByText('Share'));
    await waitFor(() => expect(h.share).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId('share-failed')).toBeNull());
  });

  it('flag ON: cancelled shows nothing; shared calls onDone', async () => {
    h.on = true; h.share.mockResolvedValueOnce('cancelled').mockResolvedValueOnce('shared');
    const onDone = setup();
    await waitFor(() => expect((screen.getByText('Share') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByText('Share'));
    await waitFor(() => expect(h.share).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('share-failed')).toBeNull();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Share'));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('flag OFF: failed share shows no line', async () => {
    h.share.mockResolvedValueOnce('failed');
    setup();
    await waitFor(() => expect((screen.getByText('Share') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByText('Share'));
    await waitFor(() => expect(h.share).toHaveBeenCalled());
    expect(screen.queryByTestId('share-failed')).toBeNull();
  });
});
