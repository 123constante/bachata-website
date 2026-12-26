// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ZoomConfirm } from '@/components/profile/ZoomConfirm';

const signupFlag = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? signupFlag.on : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { DANCER_SHAPES, type DancerShapeName } from '@/modules/dancer-app/api/fixtures';
import { DecodeError, TOO_SMALL_COPY, decodePhoto } from '../decodeImage';
import { photoScreenDeps, returnPathFor } from '../photoScreenDeps';
import { realPhotoDeps } from '../photoFlow';
import { jpegWithOrientation } from './jpegFixture';
import { HEIC_MESSAGE } from '@/lib/upload-validation';

const NEW = 'https://img.example/new.jpg';
let order: string[] = [];
const ctxStub = { setTransform: vi.fn(), clearRect: vi.fn(), drawImage: vi.fn() };
const fakeDecoded = { source: {} as ImageBitmap, rawW: 800, rawH: 600, orientation: 1 as const, w: 800, h: 600 };

const savedFlow = { ...realPhotoDeps };
const savedFrame = photoScreenDeps.frame;
beforeEach(() => {
  order = [];
  photoScreenDeps.decode = vi.fn(async () => fakeDecoded);
  // The photo check answers ok: these tests are about the screen around it (photoFace2.test covers the check).
  photoScreenDeps.frame = vi.fn(async () => ({ kind: 'ok' })) as typeof savedFrame;
  photoScreenDeps.flow = {
    upload: async () => { order.push('upload'); return NEW; },
    save: (url, current) => { order.push('save'); return savedFlow.save(url, current); },
    deleteOld: async () => { order.push('delete'); },
    log: () => { order.push('log'); },
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctxStub as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb: BlobCallback, type?: string, q?: unknown) {
    order.push(`toBlob:${type}:${String(q)}`);
    cb(new Blob(['jpeg'], { type: 'image/jpeg' }));
  });
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); resetShell(); vi.restoreAllMocks(); photoScreenDeps.flow = realPhotoDeps; photoScreenDeps.decode = decodePhoto; photoScreenDeps.frame = savedFrame; });

const jpeg = (name = 'me.jpg', size = 1000) => {
  const f = new File(['x'], name, { type: 'image/jpeg' });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};
const pick = async (file: File, id = 'photo-input-library') => {
  await act(async () => { fireEvent.change(screen.getByTestId(id), { target: { files: [file] } }); });
};
const heic = () => new File(['x'], 'a.heic', { type: 'image/heic' });
/** The real decoder in a browser that cannot open the file. */
const cannotDecode = () => {
  photoScreenDeps.decode = vi.fn((f: Blob) => decodePhoto(f, { readBytes: async () => new ArrayBuffer(0), createBitmap: async () => { throw new Error('x'); } }));
};
const toPreview = async (file = jpeg()) => {
  await pick(file);
  await screen.findByTestId('photo-crop');
  fireEvent.click(screen.getByTestId('photo-crop-done'));
  await screen.findByTestId('photo-preview');
};
const ready = async () => { await waitFor(() => expect(screen.getByTestId('photo-pick')).toBeTruthy()); await screen.findByTestId('photo-input-library'); };

describe('pick', () => {
  it('offers one "Upload photo" input with no capture (the phone\'s picker offers camera and library)', async () => {
    renderInShell({ path: '/app/me/photo' });
    await ready();
    expect(screen.queryByTestId('photo-input-camera')).toBeNull();
    expect(screen.getByTestId('photo-input-library').hasAttribute('capture')).toBe(false);
    expect(screen.getByLabelText('Upload photo')).toBeTruthy();
  });

  it.each([
    ['svg', new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }), /SVG images/],
    ['pdf', new File(['x'], 'a.pdf', { type: 'application/pdf' }), /Only image files are allowed/],
    ['oversized', jpeg('big.jpg', 26 * 1024 * 1024), /too big to open/],
  ])('refuses %s with the existing validator copy and a way to pick again', async (_n, file, copy) => {
    renderInShell({ path: '/app/me/photo' });
    await ready();
    await pick(file);
    expect((await screen.findByTestId('photo-refusal')).textContent).toMatch(copy);
    expect(screen.getByTestId('photo-refusal').textContent).toMatch(/Pick another photo/);
    expect(screen.getByTestId('photo-input-library')).toBeTruthy();
  });

  it.each([['Edit', '/app/me/photo', false], ['sign-up', '/app/me/photo?return=/app/welcome', true]] as const)(
    '%s: a 7.3 MB photo is cropped and saved; HEIC opens where the phone can, else says why',
    async (_n, path, poster) => {
      signupFlag.on = poster;
      try {
        const { backend } = renderInShell({ path });
        await ready();
        cannotDecode();
        await pick(heic());
        expect((await screen.findByTestId('photo-refusal')).textContent).toContain(HEIC_MESSAGE);
        expect(screen.queryByTestId('photo-input-camera') !== null).toBe(poster);
        expect(screen.getByTestId('photo-input-library')).toBeTruthy();
        photoScreenDeps.decode = vi.fn(async () => fakeDecoded);
        await pick(heic());
        fireEvent.click(await screen.findByTestId('photo-crop-another'));
        await ready();
        await toPreview(jpeg('IMG_1.jpg', 7.3 * 1024 * 1024));
        fireEvent.click(screen.getByTestId('photo-use'));
        await waitFor(() => expect(backend.writes).toBe(1));
        expect(order.filter((o) => o === 'upload')).toHaveLength(1);
      } finally {
        signupFlag.on = false;
      }
    },
  );

  it('a tiny photo is refused with our own copy (the validator has none)', async () => {
    photoScreenDeps.decode = vi.fn(async () => { throw new DecodeError(TOO_SMALL_COPY); });
    renderInShell({ path: '/app/me/photo' });
    await ready();
    await pick(jpeg());
    expect((await screen.findByTestId('photo-refusal')).textContent).toContain('too small');
  });
});

describe('decodePhoto', () => {
  const bitmap = (w: number, h: number) => ({ width: w, height: h }) as ImageBitmap;
  it('refuses under 256px on the short side, AFTER rotation', async () => {
    await expect(decodePhoto(new Blob(['x']), { readBytes: async () => new ArrayBuffer(0), createBitmap: async () => bitmap(200, 900) })).rejects.toThrow(/too small/);
  });
  it('rotates a bitmap the browser left sideways (exif 6, size unchanged)', async () => {
    const d = await decodePhoto(new Blob(['x']), { readBytes: async () => jpegWithOrientation(6, 4000, 3000), createBitmap: async () => bitmap(4000, 3000) });
    expect(d.orientation).toBe(6);
    expect([d.w, d.h]).toEqual([3000, 4000]);
  });
  it('leaves a bitmap the browser already rotated alone', async () => {
    const d = await decodePhoto(new Blob(['x']), { readBytes: async () => jpegWithOrientation(6, 4000, 3000), createBitmap: async () => bitmap(3000, 4000) });
    expect(d.orientation).toBe(1);
  });
  it('asks the decoder for from-image', async () => {
    const createBitmap = vi.fn(async () => bitmap(500, 500));
    await decodePhoto(new Blob(['x']), { readBytes: async () => new ArrayBuffer(0), createBitmap });
    expect(createBitmap).toHaveBeenCalledWith(expect.anything(), { imageOrientation: 'from-image' });
  });
  it.each([
    ['landscape', 1, [8000, 6000], [4096, 3072], [4096, 3072]],
    ['exif 6 the browser ignored', 6, [8000, 6000], [4096, 3072], [3072, 4096]],
    ['exif 6 the browser applied', 6, [6000, 8000], [3072, 4096], [3072, 4096]],
    ['a panorama keeps 1024 on the short side', 1, [12000, 1500], [8192, 1024], [8192, 1024]],
  ] as const)('a very large photo is shrunk and the original closed: %s', async (_n, exif, size, small, shown) => {
    const big = { ...bitmap(size[0], size[1]), close: vi.fn() };
    const createBitmap = vi.fn(async (src: unknown, o: ImageBitmapOptions) => (src === big ? bitmap(o.resizeWidth!, o.resizeHeight!) : big));
    const d = await decodePhoto(new Blob(['x']), { readBytes: async () => jpegWithOrientation(exif, 8000, 6000), createBitmap });
    expect([d.rawW, d.rawH]).toEqual(small);
    expect([d.source.width, d.source.height]).toEqual(small);
    expect([d.w, d.h]).toEqual(shown);
    expect(d.orientation).toBe(exif === 6 && size[0] === 8000 ? 6 : 1);
    expect(big.close).toHaveBeenCalledTimes(1);
  });
  it('a browser that cannot shrink keeps the original, still open', async () => {
    const big = { ...bitmap(8000, 6000), close: vi.fn() };
    const d = await decodePhoto(new Blob(['x']), { readBytes: async () => new ArrayBuffer(0), createBitmap: async (src) => { if ((src as unknown) === big) throw new Error('x'); return big; } });
    expect([d.source, d.w, d.h]).toEqual([big, 8000, 6000]);
    expect(big.close).not.toHaveBeenCalled();
  });
  it('5000x200 is judged on its own size: too small, never shrunk', async () => {
    const createBitmap = vi.fn(async () => bitmap(5000, 200));
    await expect(decodePhoto(new Blob(['x']), { readBytes: async () => new ArrayBuffer(0), createBitmap })).rejects.toThrow(TOO_SMALL_COPY);
    expect(createBitmap).toHaveBeenCalledTimes(1);
  });
  it('an undecodable file is refused with copy, not thrown raw', async () => {
    await expect(decodePhoto(new Blob(['x']), { readBytes: async () => new ArrayBuffer(0), createBitmap: async () => { throw new Error('x'); } })).rejects.toBeInstanceOf(DecodeError);
  });
});

const SHAPES: DancerShapeName[] = ['emptyStub', 'nameCityOnly', 'fourFieldComplete', 'completeAllExtras', 'adminUnclaimedPhotoless', 'claimedAdmin', 'paused', 'namelessProfile'];

describe.each(SHAPES)('save order x shape %s', (shape) => {
  const had = Boolean(DANCER_SHAPES[shape].profile?.avatar_url);
  it(had ? 'replacing: crop output is a 1024 JPEG at 0.86; upload -> save -> delete' : 'first photo: upload -> save only', async () => {
    const { backend, location } = renderInShell({ path: '/app/me/photo', backend: { shape } });
    await ready();
    await toPreview();
    expect(order).toEqual(['toBlob:image/jpeg:0.86']);
    fireEvent.click(await screen.findByTestId('photo-use'));
    await waitFor(() => expect(location()).toBe('/app/me'));
    expect(order.slice(1)).toEqual(had ? ['upload', 'save', 'delete'] : ['upload', 'save']);
    expect(backend.writes).toBe(1);
    expect(backend.current()?.avatar_url).toBe(NEW);
  });
});

describe('failures each have a way out', () => {
  it('upload fails: message, crop kept, Try again uploads again and succeeds', async () => {
    let n = 0;
    photoScreenDeps.flow.upload = async () => { order.push('upload'); if (n++ === 0) throw new Error('storage-sign-upload: 500'); return NEW; };
    const { backend } = renderInShell({ path: '/app/me/photo' });
    await ready();
    await toPreview();
    fireEvent.click(screen.getByTestId('photo-use'));
    // Audit M22: an unknown upload message is mapped to one plain sentence (photo/uploadFailure.ts).
    expect((await screen.findByTestId('photo-failure')).textContent).toMatch(/could not upload your photo/i);
    expect(screen.getByTestId('photo-another')).toBeTruthy();
    expect(backend.writes).toBe(0);
    fireEvent.click(screen.getByTestId('photo-use'));
    await waitFor(() => expect(backend.writes).toBe(1));
    expect(order.filter((o) => o === 'upload')).toHaveLength(2);
  });

  it.each(['area_closed', 'rate_limited', 'unknown'] as const)('save fails with %s: the INTERFACE copy, old photo NOT deleted, retry skips the upload', async (code) => {
    const { backend } = renderInShell({ path: '/app/me/photo' });
    await ready();
    await toPreview();
    backend.failNextWith(code);
    fireEvent.click(screen.getByTestId('photo-use'));
    const msg = (await screen.findByTestId('photo-failure')).textContent ?? '';
    expect(msg.length).toBeGreaterThan(10);
    expect(order).not.toContain('delete');
    if (code === 'rate_limited') expect(msg).toMatch(/Wait a few minutes/);
    fireEvent.click(screen.getByTestId('photo-use'));
    await waitFor(() => expect(order).toContain('delete'));
    expect(order.filter((o) => o === 'upload')).toHaveLength(1);
  });

  it('offline: Use this photo is disabled and says why', async () => {
    renderInShell({ path: '/app/me/photo' });
    await ready();
    await toPreview();
    await act(async () => { window.dispatchEvent(new Event('offline')); });
    expect((screen.getByTestId('photo-use') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/off until you are back online/)).toBeTruthy();
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect((screen.getByTestId('photo-use') as HTMLButtonElement).disabled).toBe(false);
  });

  it('Take another returns to the pick step and clears the crop', async () => {
    renderInShell({ path: '/app/me/photo' });
    await ready();
    await toPreview();
    fireEvent.click(screen.getByTestId('photo-another'));
    expect(screen.getByTestId('photo-pick')).toBeTruthy();
  });

  it('a profile that cannot load: says so and offers Try again', async () => {
    renderInShell({ path: '/app/me/photo', backend: { shape: 'authUserNoPersona' } });
    expect((await screen.findByText(/could not load your profile/)).textContent).toBeTruthy();
    expect(screen.getByText('Try again')).toBeTruthy();
  });
});

describe('crop interactions', () => {
  it('keyboard arrows and plus/minus change the view; the guide overlay is present', async () => {
    renderInShell({ path: '/app/me/photo' });
    await ready();
    await pick(jpeg());
    const box = await screen.findByTestId('photo-crop-box');
    expect(screen.getByTestId('photo-guide')).toBeTruthy();
    const zoom = screen.getByTestId('photo-zoom') as HTMLInputElement;
    fireEvent.keyDown(box, { key: '+' });
    expect(Number(zoom.value)).toBeGreaterThan(1);
    const before = ctxStub.setTransform.mock.calls.length;
    fireEvent.keyDown(box, { key: 'ArrowLeft' });
    await waitFor(() => expect(ctxStub.setTransform.mock.calls.length).toBeGreaterThan(before));
  });
});

describe('return path', () => {
  it.each([
    [null, '/app/me'],
    ['/app/home', '/app/home'],
    ['/app/me/photo', '/app/me'],
    ['//evil.example', '/app/me'],
    ['https://evil.example', '/app/me'],
    ['/auth?x=1', '/app/me'],
  ])('?return=%s -> %s', (raw, want) => {
    expect(returnPathFor(raw)).toBe(want);
  });

  it('honours ?return= after a save', async () => {
    const { location } = renderInShell({ path: '/app/me/photo?return=/app/home' });
    await ready();
    await toPreview();
    fireEvent.click(screen.getByTestId('photo-use'));
    await waitFor(() => expect(location()).toBe('/app/home'));
  });
});

describe('flags.dancerSignupPoster: sign-up poster look', () => {
  const SIGNUP = '/app/me/photo?return=/app/welcome';
  afterEach(() => { signupFlag.on = false; });

  it('flag OFF: the sign-up entry is today\'s screen (no poster hooks, no step count)', async () => {
    signupFlag.on = false;
    const { container } = renderInShell({ path: SIGNUP });
    await ready();
    expect(container.querySelector('.photo-signup')).toBeNull();
    expect(screen.queryByText('8 of 9')).toBeNull();
    expect(screen.getByText('Add your photo')).toBeTruthy();
  });

  it('flag ON but another entry (Edit): unchanged', async () => {
    signupFlag.on = true;
    const { container } = renderInShell({ path: '/app/me/photo?return=/app/me/edit' });
    await ready();
    expect(container.querySelector('.photo-signup')).toBeNull();
  });

  it('flag ON from sign-up: step 8 of 9, compulsory (Use this photo off, why, no skip), both pickers', async () => {
    signupFlag.on = true;
    const { container } = renderInShell({ path: SIGNUP });
    await ready();
    expect(container.querySelector('.photo-signup')).not.toBeNull();
    expect(screen.getByText('8 of 9')).toBeTruthy();
    expect(screen.getByText('Show us your face')).toBeTruthy();
    expect((screen.getByTestId('photo-use') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Add a photo to continue.')).toBeTruthy();
    expect(screen.queryByText(/skip|later|not now/i)).toBeNull();
    expect(screen.getByTestId('photo-input-camera').getAttribute('capture')).toBe('user');
    expect(screen.getByTestId('photo-input-library')).toBeTruthy();
  });

  it('refused file (HEIC that will not open / over 25 MB): words in the poster error, pickers stay, nothing is lost', async () => {
    signupFlag.on = true;
    renderInShell({ path: SIGNUP });
    await ready();
    await pick(jpeg('big.jpg', 26 * 1024 * 1024));
    expect((await screen.findByTestId('photo-refusal')).textContent).toMatch(/too big to open/i);
    expect(screen.getByTestId('photo-input-library')).toBeTruthy();
    cannotDecode();
    await pick(heic());
    expect((await screen.findByTestId('photo-refusal')).textContent).toBe(HEIC_MESSAGE);
  });

  it('crop then preview, upload fails: crop result kept, Try again uploads and saves', async () => {
    signupFlag.on = true;
    let n = 0;
    photoScreenDeps.flow.upload = async () => { order.push('upload'); if (n++ === 0) throw new Error('x'); return NEW; };
    const { backend } = renderInShell({ path: SIGNUP });
    await ready();
    await toPreview();
    expect(screen.queryByText('8 of 9')).toBeNull(); // spec Offline / Photo-not-saved: no step label on the preview
    fireEvent.click(screen.getByTestId('photo-use'));
    expect((await screen.findByTestId('photo-failure')).textContent).toMatch(/could not upload/i);
    expect(screen.getByTestId('photo-another')).toBeTruthy();
    fireEvent.click(screen.getByTestId('photo-use'));
    await waitFor(() => expect(backend.writes).toBe(1));
  });

  it('no signal on the compulsory step: the words never promise to skip it', async () => {
    signupFlag.on = true;
    photoScreenDeps.flow.upload = async () => { throw new TypeError('Failed to fetch'); };
    renderInShell({ path: SIGNUP });
    await ready();
    await toPreview();
    fireEvent.click(screen.getByTestId('photo-use'));
    const text = (await screen.findByTestId('photo-failure')).textContent;
    expect(text).toMatch(/Check your connection and try again/);
    expect(text).not.toMatch(/later|skip/i);
  });

  it('crop (spec Crop-photo): 194px circle, empty 44px top row, Choose a different photo inline, only Next in the bar', async () => {
    signupFlag.on = true;
    const { container } = renderInShell({ path: SIGNUP });
    await ready();
    await pick(jpeg());
    const crop = await screen.findByTestId('photo-crop');
    expect((screen.getByTestId('photo-crop-box') as HTMLElement).style.width).toBe('194px');
    expect(container.querySelector('.photo-signup-top')).not.toBeNull();
    const another = screen.getByTestId('photo-crop-another');
    expect(another.textContent).toBe('Choose a different photo');
    expect(crop.querySelector('[data-sticky-actions]')?.contains(another)).toBe(false);
    expect(crop.querySelector('[data-sticky-actions]')?.contains(screen.getByTestId('photo-crop-done'))).toBe(true);
    // walk fixes B: no rule line, no Zoom label text (slider keeps its aria-label), no Back to setup, no dashed guide
    expect(screen.queryByTestId('face-rule')).toBeNull();
    expect(screen.queryByText('Zoom')).toBeNull();
    expect(screen.getByTestId('photo-zoom').getAttribute('aria-label')).toBe('Zoom');
    expect(screen.queryByText('Back to setup')).toBeNull();
    expect(screen.queryByTestId('photo-guide')).toBeNull();
  });

  it('walk fixes F: crop CSS has line-height normal, left-aligned outline button, Next pinned', () => {
    const css = readFileSync(resolve(__dirname, '../posterPhoto.css'), 'utf8');
    expect(css).toMatch(/photo-crop"\] p \{ line-height: normal/);
    expect(css).toMatch(/photo-signup-o \{ justify-content: flex-start; text-align: left/);
    expect(css).toMatch(/align-content: space-between;\s+min-height: calc\(100dvh/);
  });

  it('walk fixes F: ZoomConfirm gets poster colours only when poster is set', () => {
    const props = { original: new Blob(['a']), zoomed: new Blob(['b']), faces: 1 as const, tone: 'dark' as const, onUse: () => {}, onChooseAnother: () => {} };
    const off = render(<ZoomConfirm {...props} />);
    const use0 = off.getByText('Use this photo');
    expect(use0.style.background).not.toMatch(/226, 58, 36/);
    off.unmount();
    const on = render(<ZoomConfirm {...props} poster />);
    expect(on.getByText('Use this photo').style.background).toMatch(/226, 58, 36/);
    expect(on.getByText('Choose another photo').style.background).toMatch(/255, 250, 240/);
    expect(on.getByTestId('zoom-confirm').style.color).toBe('rgb(21, 19, 17)');
  });

  it('refused file: line under the title, no "Pick another photo" tail', async () => {
    signupFlag.on = true;
    renderInShell({ path: SIGNUP });
    await ready();
    cannotDecode();
    await pick(heic());
    const err = await screen.findByTestId('photo-refusal');
    expect(err.textContent).not.toMatch(/Pick another photo/);
    expect(screen.getByText('Head and shoulders, facing the camera. This is how people find you.')).toBeTruthy();
  });

  it('offline: Use this photo is off and says why', async () => {
    signupFlag.on = true;
    renderInShell({ path: SIGNUP });
    await ready();
    await toPreview();
    await act(async () => { window.dispatchEvent(new Event('offline')); });
    expect((screen.getByTestId('photo-use') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('photo-offline').textContent).toBe('You are offline. You can still pick and crop a photo; saving needs a connection.');
    expect(screen.getAllByTestId('photo-offline')).toHaveLength(1);
    // G3: the offline line replaces the preview line and "Take another" goes; both come back online.
    expect(screen.queryByText('This is how people will see you.')).toBeNull();
    expect(screen.queryByTestId('photo-another')).toBeNull();
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(screen.queryByTestId('photo-offline')).toBeNull();
    expect(screen.getByText('This is how people will see you.').className).toContain('photo-signup-hint');
    // G4: the preview line sits above the photo circle, same slot as the offline line.
    const line = screen.getByText('This is how people will see you.');
    const circle = screen.getByAltText('Your new photo');
    expect(line.compareDocumentPosition(circle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('photo-another')).toBeTruthy();
    expect((screen.getByTestId('photo-use') as HTMLButtonElement).disabled).toBe(false);
  });
  it('preview line order: signup puts it before the photo, not-signup after (as main)', async () => {
    signupFlag.on = true;
    renderInShell({ path: SIGNUP });
    await ready();
    await toPreview();
    let line = screen.getByText('This is how people will see you.');
    let circle = screen.getByAltText('Your new photo');
    expect(line.compareDocumentPosition(circle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    signupFlag.on = false;
    renderInShell({ path: '/app/me/photo' });
    await ready();
    await toPreview();
    line = screen.getByText('This is how people will see you.');
    circle = screen.getByAltText('Your new photo');
    expect(circle.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.className).not.toContain('photo-signup-hint');
  });
});
