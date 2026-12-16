// @vitest-environment jsdom
/**
 * Brief face-photo2-s3: the organiser "Your photo" step frames the photo (flags.facePhoto2, faces 1)
 * before the upload. Refused never uploads; zoom uploads the square only after "Use this photo";
 * Continue waits from the pick until the zoom is used or dropped; Back mid-zoom releases it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ flags: { facePhoto: false, facePhoto2: true }, check: vi.fn(), frame: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return {
    ...real,
    flags: new Proxy(real.flags, { get: (t, k) => (k === 'facePhoto' || k === 'facePhoto2' ? h.flags[k] : Reflect.get(t, k)) }),
  };
});
vi.mock('@/lib/facePhoto', async (orig) => ({ ...(await orig<typeof import('@/lib/facePhoto')>()), checkFacePhoto: h.check }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(), from: vi.fn() } }));
vi.mock('@/modules/organiser/wizard/wizardCountries', () => ({ wizardCountries: () => Promise.resolve([]) }));

import { PersonScreens } from '../PersonFlow';
import { EMPTY_DRAFT, type PersonCommand, type PersonDraft } from '../personModel';
import type { PersonWrites } from '../personApi';

const OLD = 'https://img/old.jpg';
const NEW = 'https://img/new.jpg';
const zoomed = new Blob(['z'], { type: 'image/jpeg' });
const ZOOM = { kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 600, height: 800, blob: zoomed } as const;
const withPhoto: PersonDraft = { ...EMPTY_DRAFT, first_name: 'Sam', avatar_url: OLD };

function mount() {
  const sent: PersonCommand[] = [];
  const writes: PersonWrites = { run: vi.fn(async (c: PersonCommand) => { sent.push(c); }), skipAbout: vi.fn(async () => {}) };
  const upload = vi.fn(async (_f: File) => NEW);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PersonScreens held={withPhoto} organiser={null} userId="u1" writes={writes} theme="light" onExit={vi.fn()} onDone={vi.fn()} initialStep="photo" upload={upload} />
    </QueryClientProvider>,
  );
  return { sent, upload };
}
const pick = () => act(async () => {
  fireEvent.change(screen.getByTestId('p3-ob-photo-file'), { target: { files: [new File(['x'], 'me.jpg', { type: 'image/jpeg' })] } });
});
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const shownUrl = () => screen.getByTestId('p3-ob-ava').querySelector('img')?.getAttribute('src') ?? null;
const cont = () => screen.getByTestId('p3-ob-continue');
const held = () => cont().getAttribute('aria-disabled') === 'true';

beforeEach(() => {
  h.flags.facePhoto = false;
  h.flags.facePhoto2 = true;
  h.check.mockReset();
  h.frame.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); document.body.innerHTML = ''; });

describe('facePhoto2 on', () => {
  it('shows the v2 rule and examples; ok uploads the original', async () => {
    h.frame.mockResolvedValue({ kind: 'ok' });
    const f = mount();
    expect(screen.getByTestId('face-rule').textContent).toBe('Just you. A close photo of your face.');
    await pick();
    await flush();
    expect(h.frame).toHaveBeenCalledWith(expect.any(File), { faces: 1 });
    expect(f.upload).toHaveBeenCalledTimes(1);
    expect(shownUrl()).toBe(NEW);
    expect(h.check).not.toHaveBeenCalled();
  });

  it('refused uploads nothing and keeps the old photo', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'far' });
    const f = mount();
    await pick();
    await flush();
    expect(f.upload).not.toHaveBeenCalled();
    expect(shownUrl()).toBe(OLD);
    expect(screen.getByTestId('face-refusal')).toBeTruthy();
    expect(held()).toBe(false);
  });

  it('zoom: Continue waits, nothing uploads until the tap, then the square only', async () => {
    h.frame.mockResolvedValue(ZOOM);
    const f = mount();
    await pick();
    await flush();
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(f.upload).not.toHaveBeenCalled();
    expect(held()).toBe(true);
    await act(async () => { fireEvent.click(cont()); });
    expect(f.sent).toEqual([]);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Use this photo' })); });
    await flush();
    expect(f.upload).toHaveBeenCalledTimes(1);
    expect(await f.upload.mock.calls[0][0].text()).toBe('z');
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(shownUrl()).toBe(NEW);
    expect(held()).toBe(false);
  });

  it('zoom: a failed upload stays on the zoom step; the tap works again', async () => {
    h.frame.mockResolvedValue(ZOOM);
    const f = mount();
    f.upload.mockRejectedValueOnce(new Error('net'));
    await pick();
    await flush();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Use this photo' })); });
    await flush();
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(held()).toBe(true);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Use this photo' })); });
    await flush();
    expect(shownUrl()).toBe(NEW);
  });

  it('zoom: "Choose another photo" drops it and releases Continue', async () => {
    h.frame.mockResolvedValue(ZOOM);
    const f = mount();
    await pick();
    await flush();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Choose another photo' })); });
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(f.upload).not.toHaveBeenCalled();
    expect(held()).toBe(false);
  });

  it('"Choose another photo" after a failed upload clears the error', async () => {
    h.frame.mockResolvedValue(ZOOM);
    const f = mount();
    f.upload.mockRejectedValueOnce(new Error('net'));
    await pick();
    await flush();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Use this photo' })); });
    await flush();
    expect(screen.getByTestId('p3-ob-photo-err')).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Choose another photo' })); });
    expect(screen.queryByTestId('p3-ob-photo-err')).toBeNull();
  });

  it('Back mid-zoom uploads nothing; forward again is free', async () => {
    h.frame.mockResolvedValue(ZOOM);
    const f = mount();
    await pick();
    await flush();
    await act(async () => { fireEvent.click(screen.getByTestId('p3-ob-back')); });
    await act(async () => { fireEvent.click(cont()); });
    expect(f.upload).not.toHaveBeenCalled();
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(held()).toBe(false);
  });
});

describe('facePhoto2 off: unchanged', () => {
  it.each([false, true])('facePhoto %s: never frames', async (one) => {
    h.flags.facePhoto2 = false;
    h.flags.facePhoto = one;
    h.check.mockResolvedValue('ok');
    const f = mount();
    await pick();
    await flush();
    expect(h.frame).not.toHaveBeenCalled();
    expect(f.upload).toHaveBeenCalledTimes(1);
  });
});
