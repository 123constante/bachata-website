// @vitest-environment jsdom
/** The dancer photo screen around the shared uploader (components/profile/FaceUploader has its own tests for what is inside it). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

// The shell still reads the sign-up poster switch (P505): on, as in production.
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const check = vi.hoisted(() => vi.fn());
const cut = vi.hoisted(() => vi.fn());
vi.mock('@/lib/photoAiCheck', () => ({ checkFacePhoto: check }));
vi.mock('@/lib/photoCutout', () => ({ cutOutPhoto: cut }));
vi.mock('@/lib/faceFrame', () => ({ findFace: async () => null, warmFaceFinder: () => undefined }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { DANCER_SHAPES, type DancerShapeName } from '@/modules/dancer-app/api/fixtures';
import { DecodeError, TOO_SMALL_COPY, decodePhoto } from '../decodeImage';
import { photoScreenDeps, returnPathFor } from '../photoScreenDeps';
import { realPhotoDeps } from '../photoFlow';
import { jpegWithOrientation } from './jpegFixture';

const NEW = 'https://img.example/new.jpg';
const EDIT = '/app/me/photo?return=/app/me/edit';
const SIGNUP = '/app/me/photo?return=/app/welcome';
let order: string[] = [];
const fakeDecoded = { source: {} as ImageBitmap, rawW: 800, rawH: 600, orientation: 1 as const, w: 800, h: 600 };
const flowOf = () => photoScreenDeps.flow;

beforeEach(() => {
  order = [];
  check.mockReset().mockResolvedValue({ kind: 'ok' });
  cut.mockReset().mockResolvedValue(new Blob(['cut']));
  photoScreenDeps.decode = vi.fn(async () => fakeDecoded);
  photoScreenDeps.flow = {
    upload: async () => { order.push('upload'); return NEW; },
    isSignedIn: async () => true,
    save: (url, current) => { order.push('save'); return realPhotoDeps.save(url, current); },
    deleteOld: async () => { order.push('delete'); },
    log: () => { order.push('log'); },
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ setTransform() {}, fillRect() {}, drawImage() {} } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => cb(new Blob(['jpeg'], { type: 'image/jpeg' })));
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { vi.useRealTimers(); cleanup(); resetShell(); vi.restoreAllMocks(); photoScreenDeps.flow = realPhotoDeps; photoScreenDeps.decode = decodePhoto; });

const open = async (path = EDIT, shape: DancerShapeName = 'completeAllExtras') => {
  const r = renderInShell({ path, backend: { shape } });
  await screen.findByTestId('face-pick');
  await waitFor(() => expect(screen.queryByText('Loading\u2026')).toBeNull());
  return r;
};
const pick = async (file = new File(['x'], 'me.jpg', { type: 'image/jpeg' })) => {
  await act(async () => { fireEvent.change(screen.getByTestId('face-input'), { target: { files: [file] } }); });
};
const next = async () => { fireEvent.click(await screen.findByTestId('face-next')); };
const use = () => screen.getByTestId('face-use') as HTMLButtonElement;
const toPreview = async () => {
  await pick();
  await next();
  await screen.findByAltText('Your new photo');
  await waitFor(() => expect(use().textContent).toBe('Use this photo'));
  await waitFor(() => expect(screen.queryByTestId('face-cutting')).toBeNull());
};
const count = (what: string) => order.filter((o) => o === what).length;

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
  it(had ? 'replacing: upload -> save -> delete' : 'first photo: upload -> save only', async () => {
    const { backend, location } = await open('/app/me/photo', shape);
    expect(Boolean(screen.queryByTestId('face-live'))).toBe(had);
    await toPreview();
    expect(order).toEqual([]);
    fireEvent.click(use());
    await waitFor(() => expect(location()).toBe('/app/me'));
    expect(order).toEqual(had ? ['upload', 'save', 'delete'] : ['upload', 'save']);
    expect(backend.writes).toBe(1);
    expect(backend.current()?.avatar_url).toBe(NEW);
  });
});

describe('the failure list', () => {
  it('a. Back with a photo in hand saves nothing', async () => {
    const r = await open();
    await toPreview();
    fireEvent.click(screen.getByTestId('photo-back'));
    await waitFor(() => expect(r.location()).toBe('/app/me/edit'));
    expect([order, r.backend.writes]).toEqual([[], 0]);
  });
  it('b. a double tap on "Use this photo" is one upload and one save; the button is off and Back is gone while saving', async () => {
    let land = (_u: string) => {};
    flowOf().upload = () => { order.push('upload'); return new Promise((ok) => { land = ok; }); };
    const r = await open();
    await toPreview();
    const b = use();
    fireEvent.click(b);
    fireEvent.click(b);
    expect([use().disabled, use().textContent]).toEqual([true, 'Saving\u2026']);
    await waitFor(() => expect(screen.queryByTestId('photo-back')).toBeNull());
    await act(async () => land(NEW));
    await waitFor(() => expect(r.location()).toBe('/app/me/edit'));
    expect([count('upload'), count('save')]).toEqual([1, 1]);
  });
  it.each(['area_closed', 'rate_limited', 'unknown'] as const)('c. uploaded but the save failed (%s): says so, Try again saves the same file with no second upload', async (code) => {
    const r = await open();
    await toPreview();
    r.backend.failNextWith(code);
    fireEvent.click(use());
    const said = (await screen.findByTestId('face-failure')).textContent ?? '';
    expect(said).toMatch(/Your old photo is still up\.$/);
    if (code === 'unknown') expect(said).toMatch(/^Your photo uploaded but we could not save it to your profile\./);
    if (code === 'rate_limited') expect(said).toMatch(/Wait a few minutes/);
    expect([use().textContent, count('delete')]).toEqual(['Try again', 0]);
    fireEvent.click(use());
    await waitFor(() => expect(r.location()).toBe('/app/me/edit'));
    expect(order).toEqual(['upload', 'save', 'save', 'delete']);
  });
  // d. signed out between pick and save, or another account: photoWayBack.test.tsx.
  it('e. the upload fails: the photo is kept, Try again sends the same picture', async () => {
    const sent: Blob[] = [];
    flowOf().upload = async (b) => { sent.push(b); if (sent.length === 1) throw new TypeError('Failed to fetch'); return NEW; };
    const { backend } = await open();
    await toPreview();
    fireEvent.click(use());
    expect((await screen.findByTestId('face-failure')).textContent).toMatch(/^Photo upload failed\. Check your connection and try again\./);
    expect(screen.getByAltText('Your new photo')).toBeTruthy();
    expect(backend.writes).toBe(0);
    fireEvent.click(use());
    await waitFor(() => expect(backend.writes).toBe(1));
    expect(sent[1]).toBe(sent[0]);
  });
  it('f. a refusal sends nothing and keeps the old photo', async () => {
    check.mockResolvedValue({ kind: 'refused', reason: 'none' });
    const { backend } = await open();
    const old = backend.current()?.avatar_url;
    await pick();
    await next();
    await screen.findByTestId('face-refusal');
    expect([order, backend.writes, backend.current()?.avatar_url]).toEqual([[], 0, old]);
  });
  it('g. the profile has not loaded: "Use this photo" is off and says why', async () => {
    renderInShell({ path: '/app/me/photo', backend: { shape: 'authUserNoPersona' } });
    await screen.findByText(/could not load your profile/);
    expect(screen.getByText('Try again')).toBeTruthy();
    await toPreview();
    expect(use().disabled).toBe(true);
    expect(screen.getByTestId('face-use-off').textContent).toBe('Use this photo is off until your profile has loaded. Press Try again above.');
  });
});

describe('"Saving" always ends', () => {
  it.each([
    ['upload', 60_000, /^Photo upload failed\. Check your connection/],
    ['save', 20_000, /^Your photo uploaded but we could not save it to your profile\./],
  ] as const)('%s never answers: the failed words after the limit; it lands late: no redirect, and Try again does not send it twice', async (step, ms, words) => {
    let land = () => {};
    let asked = false;
    const real = flowOf()[step] as (...a: unknown[]) => Promise<unknown>;
    (flowOf() as unknown as Record<string, unknown>)[step] = (...a: unknown[]) => new Promise((ok) => { asked = true; land = () => void real(...a).then(ok); });
    const r = await open();
    await toPreview();
    vi.useFakeTimers();
    fireEvent.click(use());
    // The limit starts when the step is asked; a busy runner asks late, so wait for that before moving time.
    await act(async () => { await vi.waitFor(() => expect(asked).toBe(true), { timeout: 4000 }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(ms - 1000); });
    expect(use().textContent).toBe('Saving\u2026');
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    expect(screen.getByTestId('face-failure').textContent).toMatch(words);
    vi.useRealTimers();
    await act(async () => { land(); await new Promise((ok) => setTimeout(ok, 20)); });
    expect(r.location()).toBe(EDIT);
    expect(use().textContent).toBe('Try again');
    fireEvent.click(use());
    await waitFor(() => expect(r.location()).toBe('/app/me/edit'));
    expect(order).toEqual(['upload', 'save', 'delete']);
    expect(r.backend.writes).toBe(1);
  });
  it('left during Saving: the save lands, no second redirect', async () => {
    let land = (_u: string) => {};
    flowOf().upload = () => new Promise((ok) => { land = ok; });
    const r = await open('/app/me/photo?return=/app/home');
    await toPreview();
    fireEvent.click(use());
    fireEvent.click(document.querySelector('a[href="/app/nights"]') as HTMLElement);
    await waitFor(() => expect(r.location()).toBe('/app/nights'));
    await act(async () => { land(NEW); await new Promise((ok) => setTimeout(ok, 20)); });
    expect(r.backend.writes).toBe(1);
    expect(r.location()).toBe('/app/nights');
  });
});

describe('the cream badge', () => {
  const title = () => screen.getAllByRole('heading', { level: 1 }).map((x) => x.textContent);
  it.each(SHAPES)('%s: one title, the name and the line on the badge, live photo or the empty disc', async (shape) => {
    const p = DANCER_SHAPES[shape].profile;
    const name = p?.first_name?.trim() || 'Your name';
    const line = [p?.dance_role, p?.city_name].filter(Boolean).join(' \u00b7 ') || 'Your dancer card';
    await open(EDIT, shape);
    expect(title()).toEqual(['Show us your face']);
    expect(screen.getByTestId('photo-badge').textContent).toBe(`${name}${line}`);
    const has = Boolean(p?.avatar_url);
    expect([Boolean(screen.queryByTestId('face-live')), Boolean(screen.queryByTestId('face-empty'))]).toEqual([has, !has]);
    expect(Boolean(screen.queryByText('Add a photo to continue.'))).toBe(!has);
  });
  it('the title follows the steps: move, ready, failed; the cut-out is the one saved', async () => {
    const sent: Blob[] = [];
    flowOf().upload = async (b) => { sent.push(b); return NEW; };
    const r = await open();
    await pick();
    await screen.findByTestId('face-next');
    expect(title()).toEqual(['Move the photo']);
    cut.mockResolvedValueOnce(null);
    await next();
    await screen.findByTestId('face-cut-again');
    expect(title()).toEqual(['That did not work']);
    expect(screen.getByRole('alert').textContent).toBe('We could not remove the background. Try again, or choose another photo.');
    const good = new Blob(['good']);
    cut.mockResolvedValueOnce(good);
    fireEvent.click(screen.getByTestId('face-cut-again'));
    await screen.findByAltText('Your new photo');
    expect(title()).toEqual(['Your photo']);
    expect(screen.getByText('This is how people will see you.')).toBeTruthy();
    fireEvent.click(use());
    await waitFor(() => expect(sent).toEqual([good]));
    // Wait for the save to finish: a save still running is counted by the next test.
    await waitFor(() => expect(r.location()).toBe('/app/me/edit'));
  });
  it.each([[EDIT, '/app/me/edit'], [SIGNUP, '/app/welcome']])('Back while the background is being removed leaves and saves nothing (%s)', async (path, to) => {
    cut.mockReturnValue(new Promise(() => undefined));
    const r = await open(path, 'nameCityOnly');
    await pick();
    await next();
    await screen.findByTestId('face-cutting');
    fireEvent.click(screen.getByTestId('photo-back'));
    await waitFor(() => expect(r.location()).toContain(to));
    expect((cut.mock.calls[0][1] as AbortSignal).aborted).toBe(true);
    expect([order, r.backend.writes]).toEqual([[], 0]);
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
});

describe('sign-up (return starts with /app/welcome)', () => {
  it('another entry: no poster look, no step count', async () => {
    const edit = await open(EDIT, 'nameCityOnly');
    expect(edit.container.querySelector('.photo-signup')).toBeNull();
    expect(screen.queryByText('8 of 9')).toBeNull();
  });
  it('step 8 of 9, one "Upload photo" button, why it cannot go on, and no way past it', async () => {
    await open(SIGNUP, 'nameCityOnly');
    expect(screen.getByText('8 of 9')).toBeTruthy();
    expect(screen.getByText('Show us your face')).toBeTruthy();
    expect(screen.getByTestId('face-pick').textContent).toBe('Upload photo');
    expect(screen.getByTestId('photo-signup-why').textContent).toBe('Add a photo to continue.');
    expect(screen.queryByTestId('face-use')).toBeNull();
    expect(screen.queryByText(/skip|later|not now/i)).toBeNull();
    expect(screen.getByTestId('photo-back').getAttribute('href')).toBe('/app/welcome');
  });
  it('a file that will not open says why and keeps the button; then the photo saves and sign-up goes on', async () => {
    const r = await open(SIGNUP, 'nameCityOnly');
    photoScreenDeps.decode = async () => { throw new DecodeError(TOO_SMALL_COPY); };
    await pick();
    expect((await screen.findByTestId('face-wrong')).textContent).toContain('too small');
    expect(screen.getByTestId('face-pick')).toBeTruthy();
    photoScreenDeps.decode = async () => fakeDecoded;
    await toPreview();
    fireEvent.click(use());
    // The start address holds "/app/welcome" too, so wait for the save and for the photo screen to be left.
    await waitFor(() => expect(r.backend.writes).toBe(1));
    await waitFor(() => expect(r.location()).not.toContain('/app/me/photo'));
  });
  it('no signal: says so, can still pick and move the photo, and nothing is lost when it is back', async () => {
    await open(SIGNUP, 'nameCityOnly');
    await act(async () => { window.dispatchEvent(new Event('offline')); });
    expect(screen.getByTestId('face-offline').textContent).toMatch(/^You are offline\./);
    await toPreview();
    expect(use().disabled).toBe(true);
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(use().disabled).toBe(false);
    expect(screen.getByAltText('Your new photo')).toBeTruthy();
  });
});
