// @vitest-environment jsdom
/** Audit L11 (a way back from pick and crop) and M22 (unknown upload errors are one plain sentence). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

// The check and the cut-out belong to the shared uploader (its own tests cover them): here they answer at once.
const check = vi.hoisted(() => vi.fn());
vi.mock('@/lib/photoAiCheck', () => ({ checkFacePhoto: check }));
vi.mock('@/lib/photoCutout', () => ({ cutOutPhoto: async () => new Blob(['cut']) }));
vi.mock('@/lib/faceFrame', () => ({ findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { makeProfile, CITY_LONDON } from '@/modules/dancer-app/api/fixtures';
import { BLANK_PHOTO_MESSAGE } from '@/lib/blankness';
import { CANNOT_OPEN_MESSAGE, HEIC_MESSAGE, UPLOAD_NETWORK_MESSAGE } from '@/lib/upload-validation';
import { signUploadMessage } from '@/lib/uploadToR2';
import { photoScreenDeps } from '../photoScreenDeps';
import { realPhotoDeps } from '../photoFlow';
import { decodePhoto } from '../decodeImage';
import { UPLOAD_FAILED_MESSAGE, photoUploadFailureMessage } from '../uploadFailure';

const ctxStub = { setTransform: vi.fn(), fillRect: vi.fn(), drawImage: vi.fn() };
const fakeDecoded = { source: {} as ImageBitmap, rawW: 800, rawH: 600, orientation: 1 as const, w: 800, h: 600 };
// Prod shape: half-finished setup whose stored photo URL is broken (404).
const HALF = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Leader', avatar_url: 'https://img.example/missing-404.jpg' });

beforeEach(() => {
  check.mockReset().mockResolvedValue({ kind: 'ok' });
  photoScreenDeps.decode = vi.fn(async () => fakeDecoded);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctxStub as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb: BlobCallback) {
    cb(new Blob(['jpeg'], { type: 'image/jpeg' }));
  });
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); resetShell(); vi.restoreAllMocks(); photoScreenDeps.flow = realPhotoDeps; photoScreenDeps.decode = decodePhoto; });

const jpeg = () => new File(['x'], 'me.jpg', { type: 'image/jpeg' });
const pick = async () => {
  await act(async () => { fireEvent.change(screen.getByTestId('face-input'), { target: { files: [jpeg()] } }); });
};

describe('L11: pick and crop have a way back to the return= target', () => {
  it.each([
    ['/app/me/photo?return=/app/welcome', '/app/welcome'],
    [`/app/me/photo?return=${encodeURIComponent('/app/welcome?returnTo=/account/o')}`, '/app/welcome?returnTo=/account/o'],
  ])('sign-up %s', async (path, href) => {
    renderInShell({ path, backend: { profile: HALF } });
    await screen.findByTestId('face-pick');
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe(href);
  });

  it('from Edit: Back stays on the pick and crop steps', async () => {
    renderInShell({ path: '/app/me/photo?return=/app/me/edit', backend: { profile: HALF } });
    await screen.findByTestId('photo-pick');
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/app/me/edit');
    await pick();
    await screen.findByTestId('face-move-box');
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/app/me/edit');
  });

  it('no return= (reached from the Me tab): no extra link, the tabs are the way back', async () => {
    renderInShell({ path: '/app/me/photo', backend: { profile: HALF } });
    await screen.findByTestId('photo-pick');
    expect(screen.queryByTestId('photo-back')).toBeNull();
  });
});

describe('M22: upload failures', () => {
  const failWith = async (err: unknown) => {
    photoScreenDeps.flow = { ...realPhotoDeps, isSignedIn: async () => true, upload: async () => { throw err; }, deleteOld: async () => {}, log: () => {} };
    renderInShell({ path: '/app/me/photo', backend: { profile: HALF } });
    await screen.findByTestId('photo-pick');
    await waitFor(() => expect(screen.getByTestId('photo-pick')).toBeTruthy());
    await pick();
    await screen.findByTestId('face-move-box');
    fireEvent.click(screen.getByTestId('face-next'));
    await screen.findByTestId('face-preview');
    await waitFor(() => expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('face-use'));
    return ((await screen.findByTestId('face-failure')).textContent ?? '').replace(' Your old photo is still up.', '');
  };

  it('an unknown server message is never shown word for word; it is logged', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const text = await failWith(new Error('storage-sign-upload: 500 bucket avatars policy violation'));
    expect(text).toBe(UPLOAD_FAILED_MESSAGE);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('photo upload failed'), expect.stringContaining('policy violation'));
  });

  it('a refusal uploadToR2 already words keeps its sentence', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await failWith(new Error(signUploadMessage(403)))).toBe(signUploadMessage(403));
  });

  // Photo nudge decision 9: an ended session has its own words and a button; "retry the upload" could not work.
  it('an expired session says so and offers Sign in again', async () => {
    expect(await failWith(new Error(signUploadMessage(401)))).toBe('You were signed out, so your new photo was not saved.');
    expect(screen.getByTestId('face-sign-in').textContent).toBe('Sign in');
  });

  it('a blank-photo refusal shows its own sentence, not try again', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await failWith(new Error(BLANK_PHOTO_MESSAGE))).toBe(BLANK_PHOTO_MESSAGE);
  });

  it('a network failure keeps the connection sentence', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await failWith(new TypeError('Failed to fetch'))).toBe(UPLOAD_NETWORK_MESSAGE);
  });

  it.each([
    ['network', new TypeError('Failed to fetch'), UPLOAD_NETWORK_MESSAGE],
    ...[401, 403, 413, 422].map((s) => [String(s), new Error(signUploadMessage(s)), signUploadMessage(s)] as const),
    ['presign', new Error(signUploadMessage(422, 'presign_not_allowed')), signUploadMessage(422, 'presign_not_allowed')],
    ['blank', new Error(BLANK_PHOTO_MESSAGE), BLANK_PHOTO_MESSAGE],
    ['too large', new Error('That photo is 12.0 MB. The limit is 10 MB. Please choose a smaller photo.'), 'That photo is 12.0 MB. The limit is 10 MB. Please choose a smaller photo.'],
    ['HEIC', new Error(HEIC_MESSAGE), HEIC_MESSAGE],
    ['will not open', new Error(CANNOT_OPEN_MESSAGE), CANNOT_OPEN_MESSAGE],
    ['unknown', new Error('raw'), UPLOAD_FAILED_MESSAGE],
  ] as const)('the photo is required, so no failure sentence offers to skip it: %s', (_n, cause, want) => {
    const text = photoUploadFailureMessage(cause, () => {});
    expect(want).toBeTruthy();
    expect(text).toBe(want);
    expect(text).not.toMatch(/later|skip/i);
  });
});
