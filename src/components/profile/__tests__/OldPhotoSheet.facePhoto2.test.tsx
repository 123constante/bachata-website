// @vitest-environment jsdom
/**
 * Brief face-photo2-s5: the old-photo sheet (specs 23-27). Each state, the flag off,
 * photo_url mismatch, signed out, a stale check ignored, "Not now" off while busy.
 * Reads the real model (oldPhotoSheetModel); the server, check and upload are mocked.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import type { FrameResult } from '@/lib/faceFrame';

const h = vi.hoisted(() => ({
  flags: { facePhoto2: true },
  user: { id: 'u1' } as null | { id: string; is_anonymous?: boolean },
  rpc: vi.fn(),
  frame: vi.fn(),
  upload: vi.fn(),
  toast: vi.fn(),
  getSession: vi.fn(),
}));
// The live session the save guard reads (supabase.auth.getSession), apart from useAuth's user.
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ auth: { getSession: h.getSession } }) }));
const session = (id: string | null) => h.getSession.mockResolvedValue({ data: { session: id ? { user: { id } } : null }, error: null });
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'facePhoto2' ? h.flags.facePhoto2 : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: h.upload }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/hooks/useAuth', async (orig) => ({ ...(await orig<typeof import('@/hooks/useAuth')>()), useAuth: () => ({ user: h.user }) }));
vi.mock('@/components/GlobalHeader', () => ({ GlobalHeader: () => null }));
vi.mock('@/components/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('@/components/layout/GlobalFooter', () => ({ GlobalFooter: () => null }));
vi.mock('@/components/GlobalBackground', () => ({ GlobalBackground: () => null }));
vi.mock('@/components/profile/ProfileCompletionChrome', () => ({ default: () => null }));

import OldPhotoSheet from '../OldPhotoSheet';
import { MY_DANCER_SUMMARY_ROOT } from '@/lib/myPersona';
import { AppChrome } from '@/components/AppChrome';
import {
  oldPhotoSheetPathAllowed,
  parseMyPhotoFlag,
  resetOldPhotoSheetSeenForTests,
  shouldShowOldPhotoSheet,
} from '../oldPhotoSheetModel';

const OLD = 'https://cdn.example/old.jpg';
const NEW = 'https://cdn.example/new.jpg';
const zoomed = new Blob(['z'], { type: 'image/jpeg' });
const file = () => new File(['x'], 'me.png', { type: 'image/png' });
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const btn = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const pick = (f: File = file()) => fireEvent.change(screen.getByTestId('old-photo-input'), { target: { files: [f] } });
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);

/** Server shapes: the flag answer and the photo up. */
function server({ flag = { flagged: true } as unknown, avatar = OLD as string | null, save = { data: {}, error: null } as unknown } = {}) {
  h.rpc.mockImplementation((fn: string) => {
    if (fn === 'get_my_photo_flag_v1') return Promise.resolve({ data: flag, error: null });
    if (fn === 'my_dancer_edit_v1') return Promise.resolve({ data: { profile_id: 'p1', avatar_url: avatar }, error: null });
    if (fn === 'save_my_dancer_profile_v2') return Promise.resolve(save);
    return Promise.resolve({ data: null, error: { message: 'unexpected ' + fn } });
  });
}

const wrap = (node: React.ReactNode, path = '/city/london') => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
  </QueryClientProvider>
);
async function mount(path = '/city/london') {
  const r = render(wrap(<OldPhotoSheet userId="u1" />, path));
  await flush();
  await flush();
  return r;
}

beforeEach(() => {
  h.flags.facePhoto2 = true;
  h.user = { id: 'u1' };
  h.rpc.mockReset();
  h.frame.mockReset();
  h.upload.mockReset().mockResolvedValue(NEW);
  h.toast.mockReset();
  h.getSession.mockReset();
  session('u1');
  sessionStorage.clear();
  resetOldPhotoSheetSeenForTests();
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  server();
});
afterEach(cleanup);

describe('model', () => {
  it.each([
    ['/city/london', true], ['/event/abc', true], ['/app/home', true], ['/account/t/details', true],
    ['/auth', false], ['/auth/callback', false], ['/finish-profile', false], ['/app/me/photo', false],
    ['/app/me/edit', false], ['/app/welcome', false], ['/claim/tok', false], ['/join/class/tok', false],
    ['/invite/tok', false], ['/raffle/win/tok', false], ['/start-organiser', false], ['/account/t', false],
    ['/account/dj/', false], ['/organiser/you/details', false], ['/account/p3/start', false],
    ['/account/p3/you/details', false], ['/account/restore', false], ['/account/deleted', false],
    ['/account/settings/delete', false], ['/account/new', false], ['/account/settings', true], ['/account/p3/home', true],
  ])('%s: sheet allowed %s', (path, ok) => expect(oldPhotoSheetPathAllowed(path)).toBe(ok));

  it.each([
    ['flagged, same photo', { flagged: true }, OLD, true],
    ['flagged, photo_url equals avatar (trimmed)', { flagged: true, photo_url: OLD }, ` ${OLD} `, true],
    ['flagged, photo_url mismatch', { flagged: true, photo_url: 'https://cdn.example/older.jpg' }, OLD, false],
    ['not flagged', { flagged: false }, OLD, false],
    ['flagged, no photo up', { flagged: true }, null, false],
    ['flagged, blank photo', { flagged: true }, '  ', false],
    ['junk answer', null, OLD, false],
  ])('%s -> %s', (_n, raw, avatar, show) => expect(shouldShowOldPhotoSheet(parseMyPhotoFlag(raw), avatar)).toBe(show));
});

describe('when it shows', () => {
  it('spec 23: flagged photo still up -> the sheet, the old photo, two buttons', async () => {
    await mount();
    expect(screen.getByRole('dialog').textContent).toContain('Time for a new photo');
    expect(screen.getByText('People can\u2019t recognise you in this one. Add a close photo of your face.')).toBeTruthy();
    expect(screen.getByTestId('old-photo').getAttribute('src')).toBe(OLD);
    expect(btn('Upload photo').disabled).toBe(false);
    expect(btn('Not now').disabled).toBe(false);
  });

  it('flag off: no request, nothing drawn', async () => {
    h.flags.facePhoto2 = false;
    await mount();
    expect(h.rpc).not.toHaveBeenCalled();
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('photo_url mismatch (photo changed since the flag): no sheet', async () => {
    server({ flag: { flagged: true, photo_url: 'https://cdn.example/older.jpg' } });
    await mount();
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('server says not flagged: no sheet and no second read', async () => {
    server({ flag: { flagged: false } });
    await mount();
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
    expect(calls('my_dancer_edit_v1')).toHaveLength(0);
  });

  it('flag read fails: no sheet, page untouched', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await mount();
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it.each(['/auth', '/finish-profile', '/app/me/photo'])('%s: no request, no sheet', async (path) => {
    await mount(path);
    expect(h.rpc).not.toHaveBeenCalled();
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('once per visit: Not now closes it, photo stays, a new mount asks nothing', async () => {
    const r = await mount();
    fireEvent.click(btn('Not now'));
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
    expect(calls('save_my_dancer_profile_v2')).toHaveLength(0);
    expect(h.upload).not.toHaveBeenCalled();
    r.unmount();
    h.rpc.mockClear();
    await mount();
    expect(h.rpc).not.toHaveBeenCalled();
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });
});

describe('AppChrome mount', () => {
  const chrome = async (path = '/city/london') => {
    render(wrap(<AppChrome><div /></AppChrome>, path));
    for (let i = 0; i < 6; i++) await flush();
  };
  it('signed in, flag on: the sheet', async () => {
    await chrome();
    expect(await screen.findByTestId('old-photo-sheet')).toBeTruthy();
  });
  it('not signed in: no request, no sheet', async () => {
    h.user = null;
    await chrome();
    expect(h.rpc).not.toHaveBeenCalled();
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });
  it('anonymous session: no request', async () => {
    h.user = { id: 'anon', is_anonymous: true };
    await chrome();
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('flag off: no request', async () => {
    h.flags.facePhoto2 = false;
    await chrome();
    expect(h.rpc).not.toHaveBeenCalled();
  });
});

describe('the photo flow', () => {
  it('spec 24 checking: both buttons off, Not now cannot close', async () => {
    h.frame.mockReturnValue(new Promise(() => {}));
    await mount();
    pick();
    await flush();
    expect(btn('Checking your photo\u2026').disabled).toBe(true);
    expect(btn('Not now').disabled).toBe(true);
    fireEvent.click(btn('Not now'));
    expect(screen.getByTestId('old-photo-sheet')).toBeTruthy();
  });

  it('a good photo goes up as picked, saves, closes and does not return', async () => {
    h.frame.mockResolvedValue({ kind: 'ok' } satisfies FrameResult);
    const r = await mount();
    const f = file();
    pick(f);
    await flush();
    await flush();
    expect(h.upload).toHaveBeenCalledWith(f, 'avatars', expect.stringMatching(/^u1-.*\.png$/));
    expect(calls('save_my_dancer_profile_v2')[0][1]).toEqual({ p_payload: { avatar_url: NEW } });
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
    r.unmount();
    h.rpc.mockClear();
    await mount();
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('spec 25 we zoomed: nothing uploads until "Use this photo"; only the square saves', async () => {
    h.frame.mockResolvedValue({ kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 900, height: 900, blob: zoomed } satisfies FrameResult);
    await mount();
    pick();
    await flush();
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();
    expect(h.upload).not.toHaveBeenCalled();
    fireEvent.click(btn('Use this photo'));
    await flush();
    await flush();
    expect(h.upload).toHaveBeenCalledTimes(1);
    expect(h.upload.mock.calls[0][0]).toBe(zoomed);
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('zoom -> Choose another photo: back to the sheet, nothing uploaded', async () => {
    h.frame.mockResolvedValue({ kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 900, height: 900, blob: zoomed } satisfies FrameResult);
    await mount();
    pick();
    await flush();
    fireEvent.click(btn('Choose another photo'));
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(btn('Upload photo')).toBeTruthy();
    expect(h.upload).not.toHaveBeenCalled();
  });

  it('spec 26 refused: never uploads, old photo stays, words from frameWords', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'many' } satisfies FrameResult);
    await mount();
    pick();
    await flush();
    expect(screen.getByTestId('face-refusal').textContent).toContain('We found more than one person. Choose a photo of just you.');
    expect(screen.getByRole('dialog').textContent).toContain('Time for a new photo');
    expect(btn('Choose another photo').disabled).toBe(false);
    expect(btn('Not now').disabled).toBe(false);
    expect(h.upload).not.toHaveBeenCalled();
    expect(calls('save_my_dancer_profile_v2')).toHaveLength(0);
  });

  it('spec 27 did not save: Try again keeps the picked photo (no second upload)', async () => {
    h.frame.mockResolvedValue({ kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 900, height: 900, blob: zoomed } satisfies FrameResult);
    server({ save: { data: null, error: { message: 'Failed to fetch' } } });
    await mount();
    pick();
    await flush();
    fireEvent.click(btn('Use this photo'));
    await flush();
    await flush();
    expect(screen.getByTestId('old-photo-error').textContent).toBe('That didn\u2019t save. Your old photo is still up.');
    expect(btn('Not now').disabled).toBe(false);
    server();
    fireEvent.click(btn('Try again'));
    await flush();
    await flush();
    expect(h.upload).toHaveBeenCalledTimes(1);
    // the failed save, then the retry with the SAME uploaded URL
    expect(calls('save_my_dancer_profile_v2').map((c) => c[1])).toEqual([{ p_payload: { avatar_url: NEW } }, { p_payload: { avatar_url: NEW } }]);
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('upload fails: did not save; Try again uploads the same square', async () => {
    h.frame.mockResolvedValue({ kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 900, height: 900, blob: zoomed } satisfies FrameResult);
    h.upload.mockRejectedValueOnce(new Error('net'));
    await mount();
    pick();
    await flush();
    fireEvent.click(btn('Use this photo'));
    await flush();
    expect(screen.getByTestId('old-photo-error')).toBeTruthy();
    fireEvent.click(btn('Try again'));
    await flush();
    await flush();
    expect(h.upload).toHaveBeenCalledTimes(2);
    expect(h.upload.mock.calls[1][0]).toBe(zoomed);
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('saving: Not now is off', async () => {
    h.frame.mockResolvedValue({ kind: 'ok' } satisfies FrameResult);
    h.upload.mockReturnValue(new Promise(() => {}));
    await mount();
    pick();
    await flush();
    expect(btn('Saving your photo\u2026').disabled).toBe(true);
    expect(btn('Not now').disabled).toBe(true);
  });

  it('stale check ignored: a second pick while checking is dropped; an unmounted check uploads nothing', async () => {
    let resolve!: (r: FrameResult) => void;
    h.frame.mockReturnValueOnce(new Promise<FrameResult>((r) => { resolve = r; }));
    const r = await mount();
    pick();
    pick();
    await flush();
    expect(h.frame).toHaveBeenCalledTimes(1);
    r.unmount();
    resolve({ kind: 'ok' });
    await flush();
    expect(h.upload).not.toHaveBeenCalled();
  });

  it('a bad file type: the reason on the sheet (not a toast under it), nothing checked', async () => {
    await mount();
    pick(new File(['x'], 'doc.pdf', { type: 'application/pdf' }));
    await flush();
    expect(h.frame).not.toHaveBeenCalled();
    expect(h.toast).not.toHaveBeenCalled();
    expect(screen.getByTestId('old-photo-error').textContent).not.toBe('');
    expect(btn('Upload photo')).toBeTruthy();
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'far' } satisfies FrameResult);
    pick();
    await flush();
    expect(screen.queryByTestId('old-photo-error')).toBeNull();
  });

  it('Escape closes like Not now; not while checking', async () => {
    h.frame.mockReturnValue(new Promise(() => {}));
    await mount();
    pick();
    await flush();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('old-photo-sheet')).toBeTruthy();
    cleanup();
    sessionStorage.clear();
    resetOldPhotoSheetSeenForTests();
    await mount();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
    expect(h.upload).not.toHaveBeenCalled();
  });

  it('moving to a photo or sign-in screen closes it', async () => {
    let go!: (to: string) => void;
    const Nav = () => { go = useNavigate(); return null; };
    render(wrap(<><Nav /><OldPhotoSheet userId="u1" /></>));
    await flush();
    await flush();
    expect(screen.getByTestId('old-photo-sheet')).toBeTruthy();
    act(() => go('/app/me/photo'));
    await flush();
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
    act(() => go('/city/london'));
    await flush();
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('s5b: /door/... (staff door screen) never gets the sheet', () => {
    expect(oldPhotoSheetPathAllowed('/door/abc123')).toBe(false);
    expect(oldPhotoSheetPathAllowed('/door')).toBe(false);
    expect(oldPhotoSheetPathAllowed('/doorbell')).toBe(true);
  });

  it('s5b: zoomed photo saving shows "Saving your photo" and the buttons are off', async () => {
    h.frame.mockResolvedValue({ kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 900, height: 900, blob: zoomed } satisfies FrameResult);
    h.upload.mockReturnValue(new Promise(() => {}));
    await mount();
    pick();
    await flush();
    fireEvent.click(btn('Use this photo'));
    await flush();
    expect(btn('Saving your photo\u2026').disabled).toBe(true);
    expect(btn('Choose another photo').disabled).toBe(true);
  });

  // As in the real app: AppChrome mounts the sheet with key={userId}, so a switch or a
  // sign-out UNMOUNTS the sheet whose upload is still running. Only the live session can tell.
  it.each([
    ['another account signs in', { id: 'u2' }, 'u2'],
    ['signed out', null, null],
  ] as const)('s5b: %s during the upload (sheet unmounted): saves nothing', async (_n, next, live) => {
    let done!: (u: string) => void;
    h.frame.mockResolvedValue({ kind: 'ok' } satisfies FrameResult);
    h.upload.mockReturnValueOnce(new Promise<string>((r) => { done = r; }));
    const r = render(wrap(<AppChrome><div /></AppChrome>));
    for (let i = 0; i < 6; i++) await flush();
    pick();
    await flush();
    expect(h.upload).toHaveBeenCalledTimes(1);
    h.user = next ? { ...next } : null;
    session(live);
    r.rerender(wrap(<AppChrome><div /></AppChrome>));
    for (let i = 0; i < 3; i++) await flush();
    await act(async () => { done(NEW); });
    for (let i = 0; i < 3; i++) await flush();
    expect(h.getSession).toHaveBeenCalled();
    expect(calls('save_my_dancer_profile_v2')).toHaveLength(0);
  });

  it.each([
    ['another account', () => session('u2')],
    ['no session', () => session(null)],
    ['session read errors', () => h.getSession.mockResolvedValue({ data: { session: null }, error: { message: 'x' } })],
    ['session read throws', () => h.getSession.mockRejectedValue(new Error('x'))],
  ])('s5b: live session is %s at save time: no save, and the sheet closes (never stuck busy)', async (_n, set) => {
    h.frame.mockResolvedValue({ kind: 'ok' } satisfies FrameResult);
    set();
    await mount();
    pick();
    await flush();
    await flush();
    expect(calls('save_my_dancer_profile_v2')).toHaveLength(0);
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('s5b: same account: saves, and refreshes my-dancer-summary', async () => {
    h.frame.mockResolvedValue({ kind: 'ok' } satisfies FrameResult);
    h.upload.mockResolvedValue(NEW);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const spy = vi.spyOn(qc, 'invalidateQueries');
    render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/city/london']}><OldPhotoSheet userId="u1" /></MemoryRouter></QueryClientProvider>);
    await flush();
    await flush();
    pick();
    await flush();
    await flush();
    expect(calls('save_my_dancer_profile_v2')).toHaveLength(1);
    expect(spy.mock.calls.some((c) => JSON.stringify((c[0] as { queryKey: unknown }).queryKey) === JSON.stringify([MY_DANCER_SUMMARY_ROOT]))).toBe(true);
  });
});
