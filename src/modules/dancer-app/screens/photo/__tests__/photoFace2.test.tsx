// @vitest-environment jsdom
/**
 * Brief face-photo2-s4: the dancer photo screen FRAMES the crop at Next (never the original
 * file). ok = today's preview; refused = the refused card (specs 3-6: reason + one button), nothing uploads; zoom = "We zoomed in",
 * and only the zoomed square is saved, only after "Use this photo". Late answers are ignored. Flag off = main.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { FrameResult } from '@/lib/faceFrame';

const h = vi.hoisted(() => ({ flags: { signupPoster: false } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return {
    ...real,
    flags: new Proxy(real.flags, {
      get: (t, k) => (k === 'dancerSignupPoster' ? h.flags.signupPoster : Reflect.get(t, k)),
    }),
  };
});
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { makeProfile, CITY_LONDON } from '@/modules/dancer-app/api/fixtures';
import { photoScreenDeps } from '../photoScreenDeps';
import { realPhotoDeps } from '../photoFlow';
import { decodePhoto } from '../decodeImage';
import { frameFacePhoto, judgeFrame } from '@/lib/faceFrame';
import { OUTPUT_SIZE } from '../cropModel';

const NEW = 'https://img.example/new.jpg';
const OLD = 'https://img.example/ana.jpg';
const SQUARE = new Blob(['zoomed square'], { type: 'image/jpeg' });
const ctxStub = { setTransform: vi.fn(), clearRect: vi.fn(), drawImage: vi.fn() };
const fakeDecoded = { source: {} as ImageBitmap, rawW: 800, rawH: 600, orientation: 1 as const, w: 800, h: 600 };
let uploaded: Blob[] = [];
/** Run after each test even when it fails, so a held upload or an offline event cannot leak into the next test. */
let undo: Array<() => void> = [];
let crops: Blob[] = [];
let frame: ReturnType<typeof vi.fn>;
const savedFlow = { ...realPhotoDeps };

beforeEach(() => {
  h.flags.signupPoster = false;
  uploaded = [];
  crops = [];
  frame = vi.fn(async (): Promise<FrameResult> => ({ kind: 'ok' }));
  photoScreenDeps.frame = frame as typeof frameFacePhoto;
  photoScreenDeps.decode = vi.fn(async () => fakeDecoded);
  // Stubbed upload: nothing reaches storage.
  photoScreenDeps.flow = {
    upload: async (b) => { uploaded.push(b); return NEW; },
    save: (url, current) => savedFlow.save(url, current),
    deleteOld: async () => {},
    log: () => {},
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctxStub as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb: BlobCallback) {
    const b = new Blob(['crop'], { type: 'image/jpeg' });
    crops.push(b);
    cb(b);
  });
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:url-${++n}`);
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  undo.forEach((f) => f());
  undo = [];
  cleanup();
  resetShell();
  vi.restoreAllMocks();
  photoScreenDeps.flow = realPhotoDeps;
  photoScreenDeps.decode = decodePhoto;
  photoScreenDeps.frame = frameFacePhoto;
});

const FILE = new File(['original'], 'me.jpg', { type: 'image/jpeg' });
const HAS_PHOTO = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Leader', avatar_url: OLD });
const NO_PHOTO = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Leader', avatar_url: null });
const zoomed = (): FrameResult => ({ kind: 'zoom', square: { x: 0, y: 0, side: 400 }, width: 1024, height: 1024, blob: SQUARE });
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
};
const open = async (path = '/app/me/photo', profile = HAS_PHOTO) => {
  const r = renderInShell({ path, backend: { profile } });
  await screen.findByTestId('photo-input-library');
  return r;
};
const toCrop = async () => {
  await act(async () => { fireEvent.change(screen.getByTestId('photo-input-library'), { target: { files: [FILE] } }); });
  await screen.findByTestId('photo-crop');
};
const next = async () => { await act(async () => { fireEvent.click(screen.getByTestId('photo-crop-done')); }); };
const tap = async (name: RegExp) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); };

describe('before picking (spec 1)', () => {
  it('no saved photo: v2 rule, the four examples, one "Upload photo" button', async () => {
    await open('/app/me/photo', NO_PHOTO);
    expect(screen.getByTestId('face-rule').textContent).toBe('Just you. A close photo of your face.');
    expect(screen.getByTestId('face-examples')).toBeTruthy();
    expect(screen.getByLabelText('Upload photo')).toBeTruthy();
    expect(screen.queryByTestId('photo-input-camera')).toBeNull();
    expect(screen.queryByText(/Choose from my photos/)).toBeNull();
    // s4b: the spec title is an 18px h3 inside the card, with the button; no shell h1.
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    const title = screen.getByRole('heading', { level: 3 });
    expect(title.textContent).toBe('Add your photo');
    const card = title.parentElement as HTMLElement;
    expect(card.contains(screen.getByTestId('photo-actions'))).toBe(true);
    expect(card.contains(screen.getByLabelText('Upload photo'))).toBe(true);
  });
  it('a saved photo: the rule without the examples', async () => {
    await open();
    await waitFor(() => expect(screen.queryByTestId('face-examples')).toBeNull());
    expect(screen.getByTestId('face-rule')).toBeTruthy();
  });
});

describe('Next frames the crop', () => {
  it('ok: frames the rendered crop (not the file), then the preview; Use saves it with no second check', async () => {
    const { backend, location } = await open();
    await toCrop();
    await next();
    await screen.findByTestId('photo-preview');
    expect(frame).toHaveBeenCalledTimes(1);
    expect(frame.mock.calls[0][0]).toBe(crops[0]);
    expect(frame.mock.calls[0][0]).not.toBe(FILE);
    expect(frame.mock.calls[0][1]).toEqual({ faces: 1, scale: OUTPUT_SIZE / 600 }); // 800x600: a 600px crop drawn at 1024
    await act(async () => { fireEvent.click(screen.getByTestId('photo-use')); });
    await waitFor(() => expect(location()).toBe('/app/me'));
    expect(uploaded).toEqual([crops[0]]);
    expect(backend.writes).toBe(1);
    expect(frame).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['far', /You\u2019re too far away\. Choose a closer photo\./],
    ['many', /more than one person/],
    ['cut', /Drag to fit your face in, or choose another photo/],
    ['none', /can\u2019t see a real face/],
  ] as const)('refused %s: the refused card (specs 3-6), never uploads', async (reason, words) => {
    frame.mockResolvedValue({ kind: 'refused', reason });
    const { backend } = await open();
    await toCrop();
    await next();
    const box = await screen.findByTestId('face-refusal');
    expect(box.textContent).toMatch(words);
    expect(box.querySelector('img')?.getAttribute('src')).toMatch(/^blob:url-/);
    expect(URL.createObjectURL).toHaveBeenCalledWith(crops[0]);
    // s4b: reason plus ONE "Choose another photo"; no crop box, slider, Next or second button.
    const card = screen.getByTestId('photo-refused');
    expect(screen.queryByTestId('photo-crop')).toBeNull();
    expect(screen.queryByTestId('photo-crop-box')).toBeNull();
    expect(screen.queryByTestId('photo-zoom')).toBeNull();
    expect(screen.queryByTestId('photo-crop-done')).toBeNull();
    expect(screen.queryByTestId('photo-crop-another')).toBeNull();
    expect(screen.queryByTestId('photo-preview')).toBeNull();
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(card.querySelectorAll('button')).toHaveLength(0);
    const another = screen.getByTestId('photo-refused-another');
    expect(another.textContent).toBe('Choose another photo');
    expect(within(card).getByRole('heading', { level: 3 }).textContent).toBe('Add your photo');
    expect(within(card).getByTestId('face-rule')).toBeTruthy();
    expect(within(card).getByTestId('photo-actions').contains(another)).toBe(true);
    expect(screen.queryByTestId('face-help')).toBeNull();
    expect(uploaded).toEqual([]);
    expect(backend.writes).toBe(0);
  });

  it('the 2nd refusal shows "Think this is wrong? Message us"', async () => {
    frame.mockResolvedValue({ kind: 'refused', reason: 'none' });
    await open();
    await toCrop();
    await next();
    await screen.findByTestId('face-refusal');
    expect(screen.queryByTestId('face-help')).toBeNull();
    // "Choose another photo" opens the picker straight away: the new pick goes to the crop.
    await act(async () => { fireEvent.change(screen.getByTestId('photo-refused-input'), { target: { files: [FILE] } }); });
    await screen.findByTestId('photo-crop');
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    await next();
    await screen.findByTestId('face-help');
    expect(frame).toHaveBeenCalledTimes(2);
  });

  it('a file the picker cannot use from the refused card: back to picking with the words', async () => {
    frame.mockResolvedValue({ kind: 'refused', reason: 'far' });
    await open();
    await toCrop();
    await next();
    await screen.findByTestId('photo-refused');
    const bad = new File(['x'], 'notes.txt', { type: 'text/plain' });
    await act(async () => { fireEvent.change(screen.getByTestId('photo-refused-input'), { target: { files: [bad] } }); });
    await screen.findByTestId('photo-pick');
    expect(screen.getByTestId('photo-refusal')).toBeTruthy();
  });

  it('while framing: Next reads "Checking your photo" and is off; Choose another is off', async () => {
    const d = deferred<FrameResult>();
    frame.mockReturnValueOnce(d.promise);
    await open();
    await toCrop();
    await next();
    const btn = screen.getByTestId('photo-crop-done') as HTMLButtonElement;
    expect(btn.textContent).toBe('Checking your photo\u2026');
    expect(btn.disabled).toBe(true);
    expect((screen.getByTestId('photo-crop-another') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { d.resolve({ kind: 'ok' }); });
    await screen.findByTestId('photo-preview');
  });
});

// brief face-photo2-far: the crop is resized to 1024 before it is framed, so "far" is judged on the person's own pixels.
describe('far is judged on the photo\u2019s own pixels', () => {
  const real = (_b: Blob, o?: { faces?: 1 | 2; scale?: number }): Promise<FrameResult> => {
    // one face 1/5 of the crop wide: the zoom square is 410 of the 1024 crop pixels
    const v = judgeFrame({ width: OUTPUT_SIZE, height: OUTPUT_SIZE, boxes: [{ originX: 410, originY: 410, width: 205, height: 205 }], meshCount: 1, outside: null, faces: 1, scale: o?.scale });
    return Promise.resolve(v.kind === 'zoom' ? zoomed() : v);
  };
  it.each([
    ['a 300px photo: the square is 120 own px, refused as far', 300, 'photo-refused'],
    ['a 4000px photo: the square is 410 of the 1024 output, zoomed', 4000, 'zoom-confirm'],
  ])('%s', async (_n, side, shown) => {
    photoScreenDeps.decode = vi.fn(async () => ({ ...fakeDecoded, rawW: side, rawH: side, w: side, h: side }));
    frame.mockImplementation(real);
    await open();
    await toCrop();
    await next();
    await screen.findByTestId(shown);
    // never under 1 (brief face-photo2-far-fix): a large photo keeps main's rule on the 1024 output
    expect(frame.mock.calls[0][1]).toEqual({ faces: 1, scale: Math.max(1, OUTPUT_SIZE / side) });
    expect(uploaded).toEqual([]);
  });

  // brief face-photo2-far-fix: the zoom square is cut from the 1024 output and saved as is, so it is never under 200px.
  it('a 4000px photo with a tiny face (square 52 of the 1024 output) is refused as far; no saved square is under 200px', async () => {
    const sides: number[] = [];
    frame.mockImplementation((_b: Blob, o?: { faces?: 1 | 2; scale?: number }): Promise<FrameResult> => {
      const v = judgeFrame({ width: OUTPUT_SIZE, height: OUTPUT_SIZE, boxes: [{ originX: 487, originY: 487, width: 26, height: 26 }], meshCount: 1, outside: null, faces: 1, scale: o?.scale });
      if (v.kind === 'zoom') sides.push(v.square.side);
      return Promise.resolve(v.kind === 'zoom' ? { ...zoomed(), square: v.square } : v);
    });
    photoScreenDeps.decode = vi.fn(async () => ({ ...fakeDecoded, rawW: 4000, rawH: 4000, w: 4000, h: 4000 }));
    await open();
    await toCrop();
    await next();
    await screen.findByTestId('photo-refused');
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(sides.every((s) => s >= 200)).toBe(true);
    expect(uploaded).toEqual([]);
  });
});

describe('zoom (spec 2)', () => {
  it('sign-up poster: the zoom card has no "Back to setup" (owner 2026-12-17); off = it stays', async () => {
    for (const poster of [false, true]) {
      h.flags.signupPoster = poster;
      frame.mockResolvedValue(zoomed());
      await open('/app/me/photo?return=/app/welcome');
      await toCrop();
      await next();
      await screen.findByTestId('zoom-confirm');
      expect(screen.queryByText('Back to setup') === null).toBe(poster);
      cleanup();
      resetShell();
    }
  });

  it('shows the crop beside the square; nothing uploads until "Use this photo", then only the square', async () => {
    frame.mockResolvedValue(zoomed());
    const { backend, location } = await open();
    await toCrop();
    await next();
    await screen.findByTestId('zoom-confirm');
    expect(screen.getByText('We zoomed in on your face')).toBeTruthy();
    expect(URL.createObjectURL).toHaveBeenCalledWith(crops[0]);
    expect(URL.createObjectURL).toHaveBeenCalledWith(SQUARE);
    expect(screen.queryByTestId('photo-preview')).toBeNull();
    expect(uploaded).toEqual([]);
    expect(backend.writes).toBe(0);
    await tap(/Use this photo/);
    await waitFor(() => expect(location()).toBe('/app/me'));
    expect(uploaded).toEqual([SQUARE]);
    expect(backend.writes).toBe(1);
    expect(backend.current()?.avatar_url).toBe(NEW);
  });

  it('a failed save keeps the zoomed square; "Use this photo" again saves it', async () => {
    frame.mockResolvedValue(zoomed());
    let n = 0;
    photoScreenDeps.flow.upload = async (b) => { uploaded.push(b); if (n++ === 0) throw new Error('boom'); return NEW; };
    const { backend, location } = await open();
    await toCrop();
    await next();
    await screen.findByTestId('zoom-confirm');
    await tap(/Use this photo/);
    await screen.findByTestId('photo-failure');
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Use this photo/ }) as HTMLButtonElement).disabled).toBe(false);
    await tap(/Use this photo/);
    await waitFor(() => expect(location()).toBe('/app/me'));
    expect(uploaded).toEqual([SQUARE, SQUARE]);
    expect(backend.writes).toBe(1);
    expect(frame).toHaveBeenCalledTimes(1);
  });

  it('"Choose another photo" drops the zoom: back to picking, nothing saved, the old photo stays', async () => {
    frame.mockResolvedValue(zoomed());
    const { backend } = await open();
    await toCrop();
    await next();
    await screen.findByTestId('zoom-confirm');
    await tap(/Choose another photo/);
    await screen.findByTestId('photo-pick');
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(uploaded).toEqual([]);
    expect(backend.writes).toBe(0);
    expect(backend.current()?.avatar_url).toBe(OLD);
  });
});

describe('zoom: Saving locks the screen (review 3367-r1 B2)', () => {
  it('no Back while Saving; leaving by a tab during Saving: the save lands, no second redirect', async () => {
    frame.mockResolvedValue(zoomed());
    const up = deferred<string>();
    photoScreenDeps.flow.upload = async (b) => { uploaded.push(b); return up.promise; };
    undo.push(() => up.resolve(NEW));
    const { backend, location } = await open('/app/me/photo?return=/app/home');
    await toCrop();
    await next();
    await screen.findByTestId('zoom-confirm');
    expect(screen.getByTestId('photo-back')).toBeTruthy();
    await tap(/Use this photo/);
    expect(screen.getByText(/Saving/)).toBeTruthy();
    expect(screen.queryByTestId('photo-back')).toBeNull();
    expect((screen.getByRole('button', { name: /Use this photo/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: /Choose another photo/ }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { fireEvent.click(screen.getByTestId('dancer-app-tab-nights')); });
    const there = location();
    expect(there).not.toBe('/app/home');
    await act(async () => { up.resolve(NEW); });
    await waitFor(() => expect(backend.writes).toBe(1));
    expect(location()).toBe(there);
  });

  it('offline: "Use this photo" is disabled and looks it; Choose another still works', async () => {
    frame.mockResolvedValue(zoomed());
    const { backend } = await open();
    await toCrop();
    await next();
    await screen.findByTestId('zoom-confirm');
    undo.push(() => window.dispatchEvent(new Event('online')));
    await act(async () => { window.dispatchEvent(new Event('offline')); });
    const use = screen.getByRole('button', { name: /Use this photo/ }) as HTMLButtonElement;
    expect(use.disabled).toBe(true);
    expect(use.style.opacity).toBe('0.6');
    await tap(/Use this photo/);
    expect(uploaded).toEqual([]);
    expect(backend.writes).toBe(0);
    expect((screen.getByRole('button', { name: /Choose another photo/ }) as HTMLButtonElement).disabled).toBe(false);
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(use.disabled).toBe(false);
    expect(use.style.opacity).toBe('1');
  });
});

describe('stale answers', () => {
  it('Back during the frame check: a late zoom shows nothing and uploads nothing', async () => {
    const d = deferred<FrameResult>();
    frame.mockReturnValueOnce(d.promise);
    const { backend, location } = await open('/app/me/photo?return=/app/home');
    await toCrop();
    await next();
    await act(async () => { fireEvent.click(screen.getByTestId('photo-back')); });
    await waitFor(() => expect(location()).toBe('/app/home'));
    const created = (URL.createObjectURL as ReturnType<typeof vi.fn>).mock.calls.length;
    await act(async () => { d.resolve(zoomed()); });
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(uploaded).toEqual([]);
    expect(backend.writes).toBe(0);
    expect((URL.createObjectURL as ReturnType<typeof vi.fn>).mock.calls.length).toBe(created);
  });

  it('a late refusal after leaving shows no box', async () => {
    const d = deferred<FrameResult>();
    frame.mockReturnValueOnce(d.promise);
    const { location } = await open('/app/me/photo?return=/app/home');
    await toCrop();
    await next();
    await act(async () => { fireEvent.click(screen.getByTestId('dancer-app-tab-me')); });
    await act(async () => { d.resolve({ kind: 'refused', reason: 'far' }); });
    expect(location()).toBe('/app/me');
    expect(screen.queryByTestId('face-refusal')).toBeNull();
  });
});

describe('one check at a time (ported from the face-photo-s5 tests)', () => {
  it('the face rule keeps its 14px/19.6px rule on the dancer screen', () => {
    // The shared FaceRule sets 15px inline; this comes from a scoped !important rule (jsdom does not load css).
    const css = readFileSync(resolve(__dirname, '../posterPhoto.css'), 'utf8');
    expect(css).toMatch(/\[data-testid="face-rule"\]\s*\{\s*font-size: 14px !important;\s*line-height: 19\.6px !important;/);
  });

  it('while checking: the crop is frozen, Back stays live, Choose another carries the checking marker', async () => {
    const d = deferred<FrameResult>();
    frame.mockReturnValueOnce(d.promise);
    await open('/app/me/photo?return=/app/welcome');
    await toCrop();
    const mark = () => screen.getByTestId('photo-crop-another').hasAttribute('data-checking');
    expect(mark()).toBe(false);
    await next();
    expect(mark()).toBe(true);
    const zoom = screen.getByTestId('photo-zoom') as HTMLInputElement;
    expect(zoom.disabled).toBe(true);
    const before = zoom.value;
    fireEvent.keyDown(screen.getByTestId('photo-crop-box'), { key: '+' });
    expect(zoom.value).toBe(before);
    expect(screen.getByTestId('photo-back').getAttribute('href')).toBe('/app/welcome');
    expect(screen.getByTestId('photo-back').hasAttribute('data-checking')).toBe(false);
    await act(async () => { d.resolve({ kind: 'ok' }); });
    await screen.findByTestId('photo-preview');
    expect(screen.getByTestId('photo-another').hasAttribute('data-checking')).toBe(false);
  });

  it('a double tap on Next starts one check', async () => {
    const d = deferred<FrameResult>();
    frame.mockReturnValueOnce(d.promise);
    await open();
    await toCrop();
    await act(async () => {
      fireEvent.click(screen.getByTestId('photo-crop-done'));
      fireEvent.click(screen.getByTestId('photo-crop-done'));
    });
    await act(async () => { d.resolve({ kind: 'ok' }); });
    await screen.findByTestId('photo-preview');
    expect(frame).toHaveBeenCalledTimes(1);
  });
});
