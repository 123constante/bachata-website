// @vitest-environment jsdom
/** The photo screen opened from a door: where Back goes, the failed-save words, and "Sign in again" with the way back kept. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ face2: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'facePhoto2' ? h.face2 : k === 'facePhoto' ? false : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));

import { DancerApiError } from '@/modules/dancer-app/api/errors';
import type { FrameResult } from '@/lib/faceFrame';
import { signUploadMessage } from '@/lib/uploadToR2';
import { sanitizeReturnTo } from '@/lib/authRouting';
import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { testAuth } from '@/modules/dancer-app/shell/testAuth';
import { backPathFor, photoScreenDeps } from '../photoScreenDeps';

const saved = { ...photoScreenDeps };
const URL_TICKETS = '/app/me/photo?return=%2Fapp%2Fnights&back=%2Fapp%2Ftickets';
const SAVE_FAILED = 'Your photo uploaded but we could not save it to your profile. Check your connection and try again.';
const SIGNED_OUT = 'You are signed out. Sign in again to carry on.';
let upload: ReturnType<typeof vi.fn>;
let save: ReturnType<typeof vi.fn>;

beforeEach(() => {
  h.face2 = false;
  upload = vi.fn(async () => 'https://img.example/new.jpg');
  save = vi.fn(saved.flow.save);
  photoScreenDeps.decode = async () => ({ source: {} as ImageBitmap, rawW: 800, rawH: 600, orientation: 1, w: 800, h: 600 });
  photoScreenDeps.flow = { upload: upload as never, save: save as never, deleteOld: async () => {}, log: () => {} };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ setTransform() {}, clearRect() {}, drawImage() {} } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => cb(new Blob(['x'], { type: 'image/jpeg' })));
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); resetShell(); vi.restoreAllMocks(); Object.assign(photoScreenDeps, saved); });

const open = async (path: string, shape = 'noPhoto') => {
  const r = renderInShell({ path, backend: { shape } as never });
  await screen.findByTestId('photo-pick');
  return r;
};
const toPreview = async (shown = 'photo-preview') => {
  await act(async () => {
    fireEvent.change(screen.getByTestId('photo-input-library'), { target: { files: [new File(['x'], 'me.jpg', { type: 'image/jpeg' })] } });
  });
  await screen.findByTestId('photo-crop');
  fireEvent.click(screen.getByTestId('photo-crop-done'));
  await screen.findByTestId(shown);
};
const use = () => screen.getByTestId('photo-use') as HTMLButtonElement;
const usable = () => waitFor(() => expect(use().disabled).toBe(false));

describe('Back', () => {
  it.each([
    // back, return, where Back goes while the photo is missing
    ['/app/tickets', '/app/nights', '/app/tickets'],
    [null, '/app/home', '/app/home'],
    [null, '/account/my-tickets', '/account/my-tickets'],
    [null, `/event-return?to=${encodeURIComponent('https://salsa.bachatacalendar.co.uk/')}`, `/event-return?to=${encodeURIComponent('https://salsa.bachatacalendar.co.uk/')}`],
    ['//evil.example', '/app/nights', '/app/home'],
    ['/app/me/photo', '/app/nights', '/app/home'],
    ['/app/welcome', '/app/home', '/app/home'],
    ['/account/o', '/app/home', '/app/home'],
    ['/account', '/app/home', '/app/home'],
    [null, '/account/o', '/app/home'],
    [null, '/auth?mode=signin', '/app/home'],
    [null, null, '/app/home'],
    [null, '/app/welcome?returnTo=/account/o', '/app/welcome?returnTo=/account/o'],
  ])('back=%s return=%s -> %s', (back, ret, to) => {
    expect(backPathFor(back, ret, true)).toBe(to);
  });
  it('a finished dancer changing the photo goes back as today, a gated page included', () => {
    expect(backPathFor(null, '/account/o', false)).toBe('/account/o');
    expect(backPathFor(null, null, false)).toBe('/app/me');
  });
  it('from a locked tab: Back is the screen the sheet opened on, a save opens the tab', async () => {
    const r = await open(URL_TICKETS);
    await waitFor(() => expect(screen.getByTestId('photo-back').getAttribute('href')).toBe('/app/tickets'));
    await toPreview();
    await usable();
    fireEvent.click(use());
    await waitFor(() => expect(r.location()).toBe('/app/nights'));
  });
  it('tapping Back saves nothing', async () => {
    const r = await open('/app/me/photo?return=%2Fapp%2Fhome');
    fireEvent.click(screen.getByTestId('photo-back'));
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(r.backend.writes).toBe(0);
  });
});

describe('saving', () => {
  it('a save that fails for no known reason: the words, the photo kept, Try again does not upload twice', async () => {
    const r = await open(URL_TICKETS);
    await toPreview();
    await usable();
    save.mockRejectedValueOnce(new DancerApiError('unknown'));
    fireEvent.click(use());
    expect((await screen.findByTestId('photo-failure')).textContent).toBe(SAVE_FAILED);
    expect(screen.getByAltText('Your new photo')).toBeTruthy();
    expect(use().textContent).toBe('Try again');
    fireEvent.click(use());
    await waitFor(() => expect(r.location()).toBe('/app/nights'));
    expect(upload).toHaveBeenCalledTimes(1);
  });
  it('a known refusal keeps its own words', async () => {
    await open(URL_TICKETS);
    await toPreview();
    await usable();
    save.mockRejectedValueOnce(new DancerApiError('rate_limited'));
    fireEvent.click(use());
    expect((await screen.findByTestId('photo-failure')).textContent).toMatch(/Wait a few minutes/);
  });
  it('a double tap saves once', async () => {
    const r = await open(URL_TICKETS);
    await toPreview();
    await usable();
    const b = use();
    fireEvent.click(b);
    fireEvent.click(b);
    await waitFor(() => expect(r.location()).toBe('/app/nights'));
    expect([upload.mock.calls.length, save.mock.calls.length]).toEqual([1, 1]);
  });
});

describe('session ended', () => {
  const checkSignIn = async (r: { location: () => string }) => {
    expect((await screen.findByTestId('photo-failure')).textContent).toBe(SIGNED_OUT);
    const b = screen.getByTestId('photo-sign-in');
    expect(b.textContent).toBe('Sign in again');
    fireEvent.click(b);
    await waitFor(() => expect(r.location()).toMatch(/^\/auth\?/));
    // Back on the photo screen afterwards, `return` and `back` intact.
    expect(sanitizeReturnTo(new URLSearchParams(r.location().split('?')[1]).get('returnTo'))).toBe(URL_TICKETS);
  };
  it('signing out on this phone fails: stays here, says so, and the button works again', async () => {
    const r = await open(URL_TICKETS);
    await toPreview();
    await usable();
    save.mockRejectedValueOnce(new DancerApiError('not_signed_in'));
    fireEvent.click(use());
    testAuth.signOut = 'failed';
    fireEvent.click(await screen.findByTestId('photo-sign-in'));
    await waitFor(() => expect(screen.getByTestId('photo-failure').textContent).toBe('That did not work. Check your connection and press Sign in again.'));
    expect(r.location()).toBe(URL_TICKETS);
    testAuth.signOut = 'signed-out';
    fireEvent.click(screen.getByTestId('photo-sign-in'));
    await waitFor(() => expect(r.location()).toMatch(/^\/auth\?/));
  });
  it.each([
    ['at the save', () => save.mockRejectedValueOnce(new DancerApiError('not_signed_in'))],
    ['at the upload', () => upload.mockRejectedValueOnce(new Error(signUploadMessage(401)))],
  ])('%s: plain words, one way on, the way back kept', async (_n, breakIt) => {
    const r = await open(URL_TICKETS);
    await toPreview();
    await usable();
    breakIt();
    fireEvent.click(use());
    await screen.findByTestId('photo-sign-in');
    expect(screen.queryByTestId('photo-use')).toBeNull();
    await checkSignIn(r);
  });
  it('on the zoom step too', async () => {
    h.face2 = true;
    const square = new Blob(['z'], { type: 'image/jpeg' });
    photoScreenDeps.frame = (async (): Promise<FrameResult> => ({ kind: 'zoom', square: { x: 0, y: 0, side: 400 }, width: 1024, height: 1024, blob: square })) as never;
    const r = await open(URL_TICKETS);
    await toPreview('zoom-confirm');
    save.mockRejectedValueOnce(new DancerApiError('not_signed_in'));
    const go = screen.getByRole('button', { name: /Use this photo/ }) as HTMLButtonElement;
    await waitFor(() => expect(go.disabled).toBe(false));
    await act(async () => { fireEvent.click(go); });
    await screen.findByTestId('photo-sign-in');
    expect(go.disabled).toBe(true);
    await checkSignIn(r);
  });
  it('another photo clears it', async () => {
    await open(URL_TICKETS);
    await toPreview();
    await usable();
    save.mockRejectedValueOnce(new DancerApiError('not_signed_in'));
    fireEvent.click(use());
    await screen.findByTestId('photo-sign-in');
    fireEvent.click(screen.getByTestId('photo-another'));
    await toPreview();
    expect(use().textContent).toBe('Use this photo');
  });
});

it('finished in another tab: today\u2019s change-photo screen, Back as before', async () => {
  await open('/app/me/photo?return=%2Fapp%2Fhome', 'completeAllExtras');
  expect(screen.getByTestId('photo-back').getAttribute('href')).toBe('/app/home');
  expect(await screen.findByText(/Your current photo stays until you save a new one/)).toBeTruthy();
});
