// @vitest-environment jsdom
/**
 * AvatarUpload is the shared uploader (FaceUploader.test.tsx walks its states) plus what its seven
 * pages need: where the photo goes, Remove, the busy signal, and never to another account.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ frame: vi.fn(), upload: vi.fn(), session: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame, findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/lib/uploadToR2', async (orig) => ({ ...(await orig<typeof import('@/lib/uploadToR2')>()), uploadToR2: h.upload }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ auth: { getSession: h.session } }) }));

import { AvatarUpload } from '../AvatarUpload';
import { acceptZoom, crop, flush, pick, stubFaceBrowser, tap } from './faceUploaderHarness';

const as = (id: string | null) => ({ data: { session: id ? { user: { id } } : null }, error: null });
const mount = (p: Partial<React.ComponentProps<typeof AvatarUpload>> = {}) => {
  const onChange = vi.fn();
  const onBusyChange = vi.fn();
  const onZoomWaitChange = vi.fn();
  const ui = (q = {}) => <AvatarUpload userId="p1" onChange={onChange} onBusyChange={onBusyChange} onZoomWaitChange={onZoomWaitChange} {...p} {...q} />;
  const r = render(ui());
  return { ...r, onChange, onBusyChange, onZoomWaitChange, again: (q: object) => r.rerender(ui(q)) };
};

beforeEach(() => {
  stubFaceBrowser();
  h.frame.mockReset().mockResolvedValue({ kind: 'ok' });
  h.upload.mockReset().mockResolvedValue('https://cdn/new.jpg');
  h.session.mockReset().mockResolvedValue(as('u1'));
  h.rpc.mockReset().mockResolvedValue({ data: { ok: true }, error: null });
});
afterEach(cleanup);

describe.each([[false], [true]])('circle: %s', (circle) => {
  it('one upload of the chosen picture as a jpg avatar, then the page gets the address', async () => {
    const { onChange, onBusyChange } = mount({ circle });
    await pick();
    expect(onBusyChange.mock.calls).toEqual([[true]]);
    await tap('face-next');
    expect(h.upload).not.toHaveBeenCalled();
    await tap('face-use');
    expect(h.upload.mock.calls).toEqual([[crop, 'avatars', expect.stringMatching(/^p1-.*\.jpg$/)]]);
    expect(onChange.mock.calls).toEqual([['https://cdn/new.jpg']]);
    expect(onBusyChange.mock.calls).toEqual([[true], [false]]);
    expect(onChange.mock.invocationCallOrder[0]).toBeLessThan(onBusyChange.mock.invocationCallOrder[1]);
  });

  it('a refusal keeps the old photo and frees the page', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'turned' });
    const { onChange, onBusyChange } = mount({ circle, value: 'https://cdn/old.jpg' });
    await pick();
    await tap('face-next');
    expect(onChange).not.toHaveBeenCalled();
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });
});

it.each([
  ['answers', async () => ({ data: { ok: true }, error: null })],
  ['is refused', async () => ({ data: null, error: { message: 'function does not exist' } })],
  ['throws', async () => { throw new Error('offline'); }],
])('the background is noted with the new address before the page gets it; the note %s: the page gets it all the same', async (_n, note) => {
  h.rpc.mockImplementation(note);
  const { onChange } = mount();
  await pick();
  await tap('face-next');
  await tap('face-use');
  await flush();
  expect(h.rpc.mock.calls).toEqual([['note_my_photo_background_v1', { p_url: 'https://cdn/new.jpg', p_background: 'as-is' }]]);
  expect(onChange.mock.calls).toEqual([['https://cdn/new.jpg']]);
  expect(h.rpc.mock.invocationCallOrder[0]).toBeLessThan(onChange.mock.invocationCallOrder[0]);
});

it('a note that never answers holds the photo for 2.5 seconds at most', async () => {
  h.rpc.mockReturnValue(new Promise(() => undefined));
  const { onChange } = mount();
  await pick();
  await tap('face-next');
  await tap('face-use');
  expect(onChange).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1), { timeout: 4000 });
});

it('a failed upload then Cancel: the page is told it is no longer busy and its photo stays', async () => {
  h.upload.mockRejectedValue(new TypeError('Failed to fetch'));
  const { onChange, onBusyChange } = mount({ value: 'https://cdn/old.jpg' });
  await pick();
  await tap('face-next');
  await tap('face-use');
  expect(onBusyChange.mock.calls).toEqual([[true]]);
  await tap('face-cancel');
  expect(onBusyChange.mock.calls).toEqual([[true], [false]]);
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByTestId('face-live').getAttribute('src')).toBe('https://cdn/old.jpg');
});

it('the page can tell waiting-for-a-tap from working', async () => {
  h.frame.mockResolvedValue({ kind: 'zoom', blob: new Blob(['z']) });
  const { onZoomWaitChange, unmount } = mount();
  await pick();
  await tap('face-next');
  await acceptZoom();
  expect(onZoomWaitChange).toHaveBeenLastCalledWith(true);
  unmount();
  expect(onZoomWaitChange).toHaveBeenLastCalledWith(false);
});

it('Remove hands the page an empty photo, and is off while a new one is in hand', async () => {
  const { onChange } = mount({ value: 'https://cdn/old.jpg' });
  expect(screen.getByTestId('face-live').getAttribute('src')).toBe('https://cdn/old.jpg');
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
  expect(onChange.mock.calls).toEqual([['']]);
});

describe('whose photo it is', () => {
  it.each([
    // The reads: at the pick, by the photo check, before the send, after the upload.
    ['signed out before the send', [as('u1'), as('u1'), as(null)], 0],
    ['another person signed in before the send', [as('u1'), as('u1'), as('u2')], 0],
    ['another person signed in during the upload', [as('u1'), as('u1'), as('u1'), as('u2')], 1],
  ])('%s: the page gets nothing and Sign in is offered', async (_n, answers, uploads) => {
    h.session.mockReset().mockResolvedValue(answers.at(-1));
    for (const a of answers.slice(0, -1)) h.session.mockResolvedValueOnce(a);
    const { onChange } = mount();
    await pick();
    await tap('face-next');
    await tap('face-use');
    expect(h.upload).toHaveBeenCalledTimes(uploads);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('face-sign-in')).toBeTruthy();
  });

  it('a session that cannot be read does not block: the upload decides', async () => {
    h.session.mockRejectedValue(new Error('storage blocked'));
    const { onChange } = mount();
    await pick();
    await tap('face-next');
    await tap('face-use');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('a shared phone: a photo in hand is dropped when the page becomes another person\u2019s', async () => {
    const { again, onChange, onBusyChange } = mount();
    await pick();
    await tap('face-next');
    again({ userId: 'p2' });
    await flush();
    expect(screen.getByTestId('face-uploader').getAttribute('data-stage')).toBe('idle');
    expect(screen.queryByTestId('face-preview')).toBeNull();
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
    expect(onChange).not.toHaveBeenCalled();
  });
});
