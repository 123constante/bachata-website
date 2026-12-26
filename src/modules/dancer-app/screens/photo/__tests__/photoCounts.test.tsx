// @vitest-environment jsdom
/** The four photo counts: which step sends which name, once per page load, never on a preview, never holding up a save. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { FrameResult } from '@/lib/faceFrame';

const h = vi.hoisted(() => ({ host: 'www.bachatacalendar.co.uk', rpc: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/signedInHint', async (orig) => ({ ...(await orig<typeof import('@/lib/signedInHint')>()), currentHost: () => h.host }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'facePhoto2' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { makeProfile, CITY_LONDON } from '@/modules/dancer-app/api/fixtures';
import { DecodeError, decodePhoto } from '../decodeImage';
import { photoScreenDeps } from '../photoScreenDeps';
import { realPhotoDeps } from '../photoFlow';
import { countPhoto, resetPhotoCounts } from '../photoCount';
import { PhotoCard } from '../../onboarding/steps';

const NO_PHOTO = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Leader', avatar_url: null });
const real = { ...photoScreenDeps };
const upload = vi.fn();
let framed: FrameResult = { kind: 'ok' };
const counts = () => h.rpc.mock.calls.filter((c) => c[0] === 'record_auth_funnel_step_v1').map((c) => `${c[1].p_step}:${c[1].p_outcome}`);

beforeEach(() => {
  h.host = 'www.bachatacalendar.co.uk';
  h.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  resetPhotoCounts();
  framed = { kind: 'ok' };
  upload.mockReset().mockResolvedValue('https://img.example/new.jpg');
  photoScreenDeps.decode = vi.fn(async () => ({ source: {} as ImageBitmap, rawW: 800, rawH: 600, orientation: 1 as const, w: 800, h: 600 }));
  photoScreenDeps.frame = (async () => framed) as typeof photoScreenDeps.frame;
  photoScreenDeps.flow = { ...realPhotoDeps, upload, deleteOld: async () => undefined, log: () => undefined };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ setTransform: vi.fn(), clearRect: vi.fn(), drawImage: vi.fn() } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => cb(new Blob(['jpeg'], { type: 'image/jpeg' })));
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); resetShell(); vi.restoreAllMocks(); Object.assign(photoScreenDeps, real, { flow: realPhotoDeps, decode: decodePhoto }); });

const open = async () => {
  const r = renderInShell({ path: '/app/me/photo?return=/app/home', backend: { profile: NO_PHOTO } });
  await screen.findByTestId('photo-pick', undefined, { timeout: 10_000 });
  return r;
};
const pick = (file = new File(['x'], 'me.jpg', { type: 'image/jpeg' })) =>
  act(async () => { fireEvent.change(screen.getAllByTestId('photo-input-library')[0], { target: { files: [file] } }); });
const next = async () => fireEvent.click(await screen.findByTestId('photo-crop-done'));
const use = async () => {
  await waitFor(() => expect((screen.getByTestId('photo-use') as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByTestId('photo-use'));
};

describe('the photo screen', () => {
  it('reached, picked, saved; the save still lands when every count fails', async () => {
    h.rpc.mockRejectedValue(new Error('counter down'));
    const r = await open();
    await pick();
    await next();
    await use();
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(counts()).toEqual(['photo_reached:ok', 'photo_picked:ok', 'photo_saved:ok']);
  });
  it('a failed save, then a good one: both, once each', async () => {
    upload.mockRejectedValueOnce(new Error('x')).mockRejectedValueOnce(new Error('x'));
    const r = await open();
    await pick();
    await next();
    await use();
    await screen.findByTestId('photo-failure');
    await use();
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
    await use();
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(counts()).toEqual(['photo_reached:ok', 'photo_picked:ok', 'photo_saved:error', 'photo_saved:ok']);
  });
  it('the face check says no: refused', async () => {
    framed = { kind: 'refused', reason: 'none' } as FrameResult;
    await open();
    await pick();
    await next();
    await waitFor(() => expect(counts()).toEqual(['photo_reached:ok', 'photo_picked:ok', 'photo_refused:refused']));
  });
  it('a wrong file, twice, and one that will not open: wrong, once', async () => {
    await open();
    await pick(new File(['x'], 'a.pdf', { type: 'application/pdf' }));
    await pick(new File(['x'], 'b.pdf', { type: 'application/pdf' }));
    photoScreenDeps.decode = async () => { throw new DecodeError('no'); };
    await pick();
    expect(counts()).toEqual(['photo_reached:ok', 'photo_picked:ok', 'photo_refused:wrong']);
  });
});

it('question 8, then the photo screen, in one page load: reached once', async () => {
  render(<MemoryRouter><PhotoCard tag={null} /></MemoryRouter>);
  expect(counts()).toEqual(['photo_reached:ok']);
  cleanup();
  await open();
  expect(counts()).toEqual(['photo_reached:ok']);
});

it.each(['localhost', 'bachata-git-x.vercel.app', 'bachatacalendar.co.uk.evil.com'])('%s: not our site, not counted', (host) => {
  h.host = host;
  countPhoto('photo_saved', 'ok');
  expect(h.rpc).not.toHaveBeenCalled();
});

it('nothing is kept on the phone', () => {
  localStorage.clear();
  sessionStorage.clear();
  countPhoto('photo_reached', 'ok');
  expect([localStorage.length, sessionStorage.length, document.cookie.includes('photo')]).toEqual([0, 0, false]);
});
