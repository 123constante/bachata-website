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
    // Spec 17: the zoom card stands alone; there is no Continue to tap until the zoom is used.
    expect(screen.queryByTestId('p3-ob-continue')).toBeNull();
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
    expect(screen.queryByTestId('p3-ob-continue')).toBeNull();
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

const noPhoto: PersonDraft = { ...EMPTY_DRAFT, first_name: 'Sam' };
function mountEmpty() {
  const writes: PersonWrites = { run: vi.fn(async () => {}), skipAbout: vi.fn(async () => {}) };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PersonScreens held={noPhoto} organiser={null} userId="u1" writes={writes} theme="light" onExit={vi.fn()} onDone={vi.fn()} initialStep="photo" upload={vi.fn(async () => NEW)} />
    </QueryClientProvider>,
  );
}

describe('facePhoto2 on: matches specs 15-18 (brief s3b)', () => {
  it('button text: "Take a photo" and "Choose a photo", side by side under a 120px disc', () => {
    mount();
    expect(screen.getByTestId('p3-ob-photo-camera').textContent).toBe('Take a photo');
    expect(screen.getByTestId('p3-ob-photo-gallery').textContent).toBe('Choose a photo');
    expect(screen.getByTestId('p3-ob-ava').style.width).toBe('120px');
    expect(screen.getByTestId('p3-ob-photo-camera').parentElement).toBe(screen.getByTestId('p3-ob-photo-gallery').parentElement);
    expect(screen.queryByText('Choose from gallery')).toBeNull();
    expect(screen.getByTestId('face-rule').parentElement?.style.color).toBe('rgb(23, 20, 26)');
  });

  it('no "Add a photo to continue." footer while the photo is checked', async () => {
    let done: (v: unknown) => void = () => {};
    h.frame.mockReturnValue(new Promise((r) => { done = r; }));
    mountEmpty();
    expect(screen.getByTestId('p3-ob-why').textContent).toBe('Add a photo to continue.');
    await pick();
    expect(screen.queryByTestId('p3-ob-why')).toBeNull();
    expect(cont().textContent).toBe('Checking your photo…');
    await act(async () => { done({ kind: 'refused', reason: 'far' }); });
    await flush();
    expect(screen.getByTestId('p3-ob-why').textContent).toBe('Add a photo to continue.');
  });

  it('spec 17: zoom shows no footer, no step heading or helper; they return after "Choose another photo"', async () => {
    h.frame.mockResolvedValue(ZOOM);
    mountEmpty();
    await pick();
    await flush();
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(screen.queryByTestId('p3-ob-why')).toBeNull();
    expect(screen.queryByTestId('p3-ob-continue')).toBeNull();
    expect(screen.getByTestId('p3-ob-title').className).toBe('p3-ob-sr');
    expect(screen.queryByText(/Dancers like to see/)).toBeNull();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Choose another photo' })); });
    expect(screen.getByTestId('p3-ob-title').className).toBe('p3-ob-t');
    expect(screen.getByTestId('p3-ob-why').textContent).toBe('Add a photo to continue.');
    expect(held()).toBe(true);
  });

  it('spec 17: heading and Continue stay hidden while the zoomed photo uploads, and after it fails (review 3366-r2 N1)', async () => {
    h.frame.mockResolvedValue(ZOOM);
    const f = mount();
    let fail: (e: Error) => void = () => {};
    f.upload.mockImplementationOnce(() => new Promise<string>((_ok, no) => { fail = no; }));
    await pick();
    await flush();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Use this photo' })); });
    expect(f.upload).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(screen.queryByTestId('p3-ob-continue')).toBeNull();
    expect(screen.getByTestId('p3-ob-title').className).toBe('p3-ob-sr');
    await act(async () => { fail(new Error('net')); });
    await flush();
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(screen.queryByTestId('p3-ob-continue')).toBeNull();
    expect(screen.getByTestId('p3-ob-title').className).toBe('p3-ob-sr');
  });
});

describe('facePhoto2 off: unchanged', () => {
  it.each([false, true])('facePhoto %s: the old stacked buttons and the footer reason while checking', async (one) => {
    h.flags.facePhoto2 = false;
    h.flags.facePhoto = one;
    h.check.mockReturnValue(new Promise(() => {}));
    mountEmpty();
    expect(screen.getByTestId('p3-ob-photo-gallery').textContent).toBe('Choose from gallery');
    expect(screen.getByTestId('p3-ob-ava').className).toBe('p3-ob-ava');
    if (!one) return; // no check runs with both flags off
    await pick();
    expect(screen.getByTestId('p3-ob-why').textContent).toBe('Add a photo to continue.');
  });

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
