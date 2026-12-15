// @vitest-environment jsdom
/**
 * Brief face-photo-s5: with flags.facePhoto on, the dancer photo screen judges the CROP before the preview,
 * re-checks an unchecked crop once at "Use this photo", and ignores answers that arrive after leaving.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import type { FaceVerdict } from '@/lib/facePhoto';

const h = vi.hoisted(() => ({ flags: { facePhoto: true } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'facePhoto' ? h.flags.facePhoto : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { photoScreenDeps } from '../photoScreenDeps';
import { realPhotoDeps } from '../photoFlow';
import { decodePhoto } from '../decodeImage';
import { checkFacePhoto } from '@/lib/facePhoto';

const NEW = 'https://img.example/new.jpg';
const ctxStub = { setTransform: vi.fn(), clearRect: vi.fn(), drawImage: vi.fn() };
const fakeDecoded = { source: {} as ImageBitmap, rawW: 800, rawH: 600, orientation: 1 as const, w: 800, h: 600 };
let uploads = 0;
let crops: Blob[] = [];
let check: ReturnType<typeof vi.fn>;
const savedFlow = { ...realPhotoDeps };

beforeEach(() => {
  h.flags.facePhoto = true;
  uploads = 0;
  crops = [];
  check = vi.fn(async (): Promise<FaceVerdict> => 'ok');
  photoScreenDeps.check = check as typeof checkFacePhoto;
  photoScreenDeps.decode = vi.fn(async () => fakeDecoded);
  photoScreenDeps.flow = {
    upload: async () => { uploads += 1; return NEW; },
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
  cleanup();
  resetShell();
  vi.restoreAllMocks();
  photoScreenDeps.flow = realPhotoDeps;
  photoScreenDeps.decode = decodePhoto;
  photoScreenDeps.check = checkFacePhoto;
});

const FILE = new File(['original'], 'me.jpg', { type: 'image/jpeg' });
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
};
const open = async (path = '/app/me/photo') => {
  const r = renderInShell({ path });
  await screen.findByText(/Choose from my photos/);
  return r;
};
const toCrop = async () => {
  await act(async () => { fireEvent.change(screen.getByTestId('photo-input-library'), { target: { files: [FILE] } }); });
  await screen.findByTestId('photo-crop');
};
const next = async () => { await act(async () => { fireEvent.click(screen.getByTestId('photo-crop-done')); }); };
const use = async () => { await act(async () => { fireEvent.click(screen.getByTestId('photo-use')); }); };

describe('pick: the rule and the three examples sit above the words', () => {
  it('flag on: rule at 14px/19.6px, examples, then the existing words', async () => {
    await open();
    const rule = screen.getByTestId('face-rule');
    // The shared FaceRule sets 15px inline; the 14px/19.6px comes from a scoped !important rule (jsdom does not load css).
    const css = readFileSync(resolve(__dirname, '../posterPhoto.css'), 'utf8');
    expect(css).toMatch(/\[data-testid="face-rule"\]\s*\{\s*font-size: 14px !important;\s*line-height: 19\.6px !important;/);
    expect(screen.getByTestId('face-examples')).toBeTruthy();
    const card = screen.getByTestId('photo-pick');
    const text = card.textContent ?? '';
    expect(text.indexOf('Just you.')).toBeLessThan(text.indexOf('This is how people find you.'));
  });
});

describe('Next judges the crop', () => {
  it('ok: judges the rendered crop (not the original file) and shows the preview', async () => {
    await open();
    await toCrop();
    await next();
    await screen.findByTestId('photo-preview');
    expect(check).toHaveBeenCalledTimes(1);
    expect(check.mock.calls[0][0]).toBe(crops[0]);
    expect(check.mock.calls[0][0]).not.toBe(FILE);
  });

  it.each([
    ['none', /can\u2019t see your face/],
    ['many', /more than one person/],
    ['small', /Zoom in or choose a closer photo/],
    ['cut', /Drag to fit your face in/],
  ] as const)('%s: stays in the crop, the box under the zoom with the refused crop, nothing uploaded', async (verdict, words) => {
    check.mockResolvedValue(verdict);
    const { backend } = await open();
    await toCrop();
    await next();
    const box = await screen.findByTestId('face-refusal');
    expect(box.textContent).toMatch(words);
    expect(screen.queryByTestId('photo-preview')).toBeNull();
    expect(screen.getByTestId('photo-crop')).toBeTruthy();
    expect(URL.createObjectURL).toHaveBeenCalledWith(crops[0]);
    expect(box.querySelector('img')?.getAttribute('src')).toMatch(/^blob:url-/);
    expect(screen.getByTestId('photo-zoom').compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((screen.getByTestId('photo-crop-done') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByTestId('face-help')).toBeNull();
    expect(uploads).toBe(0);
    expect(backend.writes).toBe(0);
  });

  it('the 2nd refusal shows the help link; the box goes when the next check starts', async () => {
    check.mockResolvedValue('none');
    await open();
    await toCrop();
    await next();
    await screen.findByTestId('face-refusal');
    const d = deferred<FaceVerdict>();
    check.mockReturnValueOnce(d.promise);
    await next();
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    await act(async () => { d.resolve('many'); });
    expect((await screen.findByTestId('face-refusal')).textContent).toMatch(/more than one person/);
    expect(screen.getByTestId('face-help')).toBeTruthy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:url-1');
  });

  it('while checking: Next and Choose a different photo are off, the crop is frozen, Back stays live', async () => {
    const d = deferred<FaceVerdict>();
    check.mockReturnValueOnce(d.promise);
    await open('/app/me/photo?return=/app/welcome');
    await toCrop();
    await next();
    const nextBtn = screen.getByTestId('photo-crop-done') as HTMLButtonElement;
    expect(nextBtn.textContent).toBe('Checking your photo\u2026');
    expect(nextBtn.disabled).toBe(true);
    expect((screen.getByTestId('photo-crop-another') as HTMLButtonElement).disabled).toBe(true);
    const zoom = screen.getByTestId('photo-zoom') as HTMLInputElement;
    expect(zoom.disabled).toBe(true);
    const before = zoom.value;
    fireEvent.keyDown(screen.getByTestId('photo-crop-box'), { key: '+' });
    expect(zoom.value).toBe(before);
    expect(screen.getByTestId('photo-back').getAttribute('href')).toBe('/app/welcome');
    await act(async () => { d.resolve('ok'); });
    await screen.findByTestId('photo-preview');
  });

  it('a double tap on Next starts one check', async () => {
    const d = deferred<FaceVerdict>();
    check.mockReturnValueOnce(d.promise);
    await open();
    await toCrop();
    await act(async () => {
      fireEvent.click(screen.getByTestId('photo-crop-done'));
      fireEvent.click(screen.getByTestId('photo-crop-done'));
    });
    await act(async () => { d.resolve('ok'); });
    await screen.findByTestId('photo-preview');
    expect(check).toHaveBeenCalledTimes(1);
  });
});

describe('unchecked: one more check at Use this photo', () => {
  it('unchecked, then refused at save: back to the crop with the box, nothing uploaded', async () => {
    check.mockResolvedValueOnce('unchecked').mockResolvedValueOnce('cut');
    const { backend } = await open();
    await toCrop();
    await next();
    await screen.findByTestId('photo-preview');
    await use();
    expect((await screen.findByTestId('face-refusal')).textContent).toMatch(/Drag to fit/);
    expect(screen.getByTestId('photo-crop')).toBeTruthy();
    expect(check.mock.calls[1][0]).toBe(crops[0]);
    expect(uploads).toBe(0);
    expect(backend.writes).toBe(0);
  });

  it('unchecked twice (with a double tap on Use): saves once', async () => {
    check.mockResolvedValueOnce('unchecked');
    const d = deferred<FaceVerdict>();
    check.mockReturnValueOnce(d.promise);
    const { backend, location } = await open();
    await toCrop();
    await next();
    await screen.findByTestId('photo-preview');
    await act(async () => {
      fireEvent.click(screen.getByTestId('photo-use'));
      fireEvent.click(screen.getByTestId('photo-use'));
    });
    expect(screen.getByTestId('photo-use').textContent).toBe('Checking your photo\u2026');
    expect(uploads).toBe(0);
    await act(async () => { d.resolve('unchecked'); });
    await waitFor(() => expect(location()).toBe('/app/me'));
    expect(check).toHaveBeenCalledTimes(2);
    expect(uploads).toBe(1);
    expect(backend.writes).toBe(1);
  });

  it('an ok crop is not checked again on a retry after an upload error', async () => {
    let n = 0;
    photoScreenDeps.flow.upload = async () => { uploads += 1; if (n++ === 0) throw new Error('boom'); return NEW; };
    const { backend } = await open();
    await toCrop();
    await next();
    await screen.findByTestId('photo-preview');
    await use();
    await screen.findByTestId('photo-failure');
    await use();
    await waitFor(() => expect(backend.writes).toBe(1));
    expect(check).toHaveBeenCalledTimes(1);
    expect(uploads).toBe(2);
  });
});

describe('stale answers', () => {
  it('leaving during the check: the late answer uploads nothing, shows nothing, goes nowhere', async () => {
    const d = deferred<FaceVerdict>();
    check.mockReturnValueOnce(d.promise);
    const { backend, location } = await open('/app/me/photo?return=/app/home');
    await toCrop();
    await next();
    await act(async () => { fireEvent.click(screen.getByTestId('photo-back')); });
    await waitFor(() => expect(location()).toBe('/app/home'));
    const created = (URL.createObjectURL as ReturnType<typeof vi.fn>).mock.calls.length;
    await act(async () => { d.resolve('none'); });
    expect(location()).toBe('/app/home');
    expect(uploads).toBe(0);
    expect(backend.writes).toBe(0);
    expect((URL.createObjectURL as ReturnType<typeof vi.fn>).mock.calls.length).toBe(created);
  });

  it('leaving during the re-check at Use this photo: nothing uploaded', async () => {
    check.mockResolvedValueOnce('unchecked');
    const d = deferred<FaceVerdict>();
    check.mockReturnValueOnce(d.promise);
    // return=/app/home: a save that went ahead would land there, not on the Me tab.
    const { backend, location } = await open('/app/me/photo?return=/app/home');
    await toCrop();
    await next();
    await screen.findByTestId('photo-preview');
    await use();
    await act(async () => { fireEvent.click(screen.getByTestId('dancer-app-tab-me')); });
    await act(async () => { d.resolve('ok'); });
    expect(uploads).toBe(0);
    expect(backend.writes).toBe(0);
    expect(location()).toBe('/app/me');
  });
});

describe('checking marker on the ghost buttons', () => {
  const mark = (id: string) => screen.getByTestId(id).hasAttribute('data-checking');
  it('crop: on "Choose a different photo" only while checking', async () => {
    const d = deferred<FaceVerdict>();
    check.mockReturnValueOnce(d.promise);
    await open('/app/me/photo?return=/app/welcome');
    await toCrop();
    expect(mark('photo-crop-another')).toBe(false);
    await next();
    expect(mark('photo-crop-another')).toBe(true);
    expect(screen.getByTestId('photo-back').hasAttribute('data-checking')).toBe(false);
    await act(async () => { d.resolve('ok'); });
    await screen.findByTestId('photo-preview');
    expect(mark('photo-another')).toBe(false);
  });
  it('preview: on "Take another" while the re-check runs, gone after', async () => {
    check.mockResolvedValueOnce('unchecked');
    await open();
    await toCrop();
    await next();
    await screen.findByTestId('photo-preview');
    const d = deferred<FaceVerdict>();
    check.mockReturnValueOnce(d.promise);
    await use();
    expect(mark('photo-another')).toBe(true);
    await act(async () => { d.resolve('none'); });
    await screen.findByTestId('face-refusal');
    expect(screen.queryByTestId('photo-another')).toBeNull();
  });
  it('flag off: never present', async () => {
    h.flags.facePhoto = false;
    await open();
    await toCrop();
    expect(mark('photo-crop-another')).toBe(false);
    await next();
    await screen.findByTestId('photo-preview');
    expect(mark('photo-another')).toBe(false);
  });
});

describe('flag off', () => {
  it('never calls the check; the pick words and Next are main', async () => {
    h.flags.facePhoto = false;
    const { location } = await open();
    expect(screen.queryByTestId('face-rule')).toBeNull();
    expect(screen.getByText(/Head and shoulders, facing the camera/)).toBeTruthy();
    await toCrop();
    await next();
    await screen.findByTestId('photo-preview');
    await use();
    await waitFor(() => expect(location()).toBe('/app/me'));
    expect(check).not.toHaveBeenCalled();
  });
});
