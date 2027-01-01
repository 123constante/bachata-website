// @vitest-environment jsdom
/**
 * Brief face-photo2-s5: the old-photo sheet (specs 23-27). Each state,
 * photo_url mismatch, signed out, a stale check ignored, "Not now" off while busy.
 * Reads the real model (oldPhotoSheetModel); the server, check and upload are mocked.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import type { FrameResult } from '@/lib/faceFrame';

const h = vi.hoisted(() => ({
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
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame, findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/lib/photoAiCheck', () => ({ checkFacePhoto: h.frame }));
vi.mock('@/lib/uploadToR2', async (orig) => ({ ...(await orig<typeof import('@/lib/uploadToR2')>()), uploadToR2: h.upload }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/hooks/useAuth', async (orig) => ({ ...(await orig<typeof import('@/hooks/useAuth')>()), useAuth: () => ({ user: h.user }) }));
vi.mock('@/components/GlobalHeader', () => ({ GlobalHeader: () => null }));
vi.mock('@/components/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('@/components/layout/GlobalFooter', () => ({ GlobalFooter: () => null }));
vi.mock('@/components/GlobalBackground', () => ({ GlobalBackground: () => null }));
vi.mock('@/components/profile/ProfileCompletionChrome', () => ({ default: () => null }));

import OldPhotoSheet from '../OldPhotoSheet';
import { signUploadMessage } from '@/lib/uploadToR2';
import { acceptZoom, crop, flush, jpg, pick, stubFaceBrowser, tap } from './faceUploaderHarness';
import { MY_DANCER_SUMMARY_ROOT } from '@/lib/myPersona';
import { AppChrome } from '@/components/AppChrome';
import {
  markOldPhotoSheetSeen,
  oldPhotoSheetPathAllowed,
  parseMyPhotoFlag,
  resetOldPhotoSheetSeenForTests,
  shouldShowOldPhotoSheet,
} from '../oldPhotoSheetModel';

const OLD = 'https://cdn.example/old.jpg';
const NEW = 'https://cdn.example/new.jpg';
const zoomed = new Blob(['z'], { type: 'image/jpeg' });
const btn = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const toPreview = async () => { await pick(); await tap('face-next'); };
const saves = () => calls('save_my_dancer_profile_v2').map((c) => c[1]);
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
  h.user = { id: 'u1' };
  h.rpc.mockReset();
  h.frame.mockReset().mockResolvedValue({ kind: 'ok' });
  h.upload.mockReset().mockResolvedValue(NEW);
  h.toast.mockReset();
  h.getSession.mockReset();
  session('u1');
  sessionStorage.clear();
  resetOldPhotoSheetSeenForTests();
  stubFaceBrowser();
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
    expect(screen.getByTestId('face-live').getAttribute('src')).toBe(OLD);
    expect(btn('Upload photo').disabled).toBe(false);
    expect(btn('Not now').disabled).toBe(false);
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

it('after the sign-in photo ask in the same visit: no sheet, and nothing is asked', async () => {
  markOldPhotoSheetSeen('u1');
  await mount();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(h.rpc).not.toHaveBeenCalled();
});

describe('AppChrome mount', () => {
  const chrome = async (path = '/city/london') => {
    render(wrap(<AppChrome><div /></AppChrome>, path));
    for (let i = 0; i < 6; i++) await flush();
  };
  it('signed in: the sheet', async () => {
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
});

describe('the photo flow (face-photo3-a2: the shared uploader)', () => {
  it('checking: Not now and Escape cannot close', async () => {
    h.frame.mockReturnValue(new Promise(() => {}));
    await mount();
    await toPreview();
    expect(btn('Not now').disabled).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('old-photo-sheet')).toBeTruthy();
  });

  it('a good photo saves only after "Use this photo", closes and does not return', async () => {
    const r = await mount();
    await toPreview();
    expect(h.upload).not.toHaveBeenCalled();
    await tap('face-use');
    expect(h.upload).toHaveBeenCalledWith(crop, 'avatars', expect.stringMatching(/^u1-.*\.jpg$/));
    expect(saves()).toEqual([{ p_payload: { avatar_url: NEW } }]);
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
    r.unmount();
    h.rpc.mockClear();
    await mount();
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('far but sharp: only the zoomed square goes up', async () => {
    h.frame.mockResolvedValue({ kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 900, height: 900, blob: zoomed } satisfies FrameResult);
    await mount();
    await toPreview();
    await acceptZoom();
    await tap('face-use');
    expect(h.upload.mock.calls.map((c) => c[0])).toEqual([zoomed]);
  });

  it('refused: never uploads, title and Not now stay', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'many' } satisfies FrameResult);
    await mount();
    await toPreview();
    expect(screen.getByTestId('face-refusal')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Time for a new photo' })).toBeTruthy();
    expect(btn('Not now').disabled).toBe(false);
    expect(h.upload).not.toHaveBeenCalled();
    expect(saves()).toEqual([]);
  });

  it('a: Not now or Escape with a photo in hand saves nothing', async () => {
    await mount();
    await toPreview();
    fireEvent.click(btn('Not now'));
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
    cleanup();
    sessionStorage.clear();
    resetOldPhotoSheetSeenForTests();
    await mount();
    await pick();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
    expect(h.upload).not.toHaveBeenCalled();
    expect(saves()).toEqual([]);
  });

  it('b: a double tap uploads once; Not now is off while saving', async () => {
    h.upload.mockReturnValue(new Promise(() => {}));
    await mount();
    await toPreview();
    const use = screen.getByTestId('face-use');
    fireEvent.click(use);
    fireEvent.click(use);
    await flush();
    expect(h.upload).toHaveBeenCalledTimes(1);
    expect(btn('Not now').disabled).toBe(true);
  });

  it.each([
    ['answers', async () => ({ data: { ok: true }, error: null })],
    ['is refused', async () => ({ data: null, error: { message: 'function does not exist' } })],
    ['throws', async () => { throw new TypeError('Failed to fetch'); }],
  ])('the background is noted once, before the save; the note %s: saved all the same', async (_n, note) => {
    await mount();
    const rest = h.rpc.getMockImplementation()!;
    h.rpc.mockImplementation((fn: string) => (fn === 'note_my_photo_background_v1' ? note() : rest(fn)));
    await toPreview();
    await tap('face-use');
    const order = h.rpc.mock.calls.map(([fn]) => fn).filter((fn) => /^(note|save)/.test(fn as string));
    expect(order).toEqual(['note_my_photo_background_v1', 'save_my_dancer_profile_v2']);
    expect(calls('note_my_photo_background_v1')[0][1]).toEqual({ p_url: NEW, p_background: 'as-is' });
    expect(saves()).toEqual([{ p_payload: { avatar_url: NEW } }]);
  });

  it('c: uploaded but not saved: says so; Try again saves the same file, no second upload', async () => {
    server({ save: { data: null, error: { message: 'Failed to fetch' } } });
    await mount();
    await toPreview();
    await tap('face-use');
    expect(screen.getByTestId('face-failure').textContent).toContain('Your photo uploaded but we could not save it');
    expect(btn('Not now').disabled).toBe(false);
    server();
    await tap('face-use');
    expect(h.upload).toHaveBeenCalledTimes(1);
    expect(saves()).toEqual([{ p_payload: { avatar_url: NEW } }, { p_payload: { avatar_url: NEW } }]);
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('m: the upload fails: Try again sends the same picture', async () => {
    h.upload.mockRejectedValueOnce(new Error('net'));
    await mount();
    await toPreview();
    await tap('face-use');
    expect(screen.getByTestId('face-failure').textContent).toContain('Your old photo is still up.');
    await tap('face-use');
    expect(h.upload.mock.calls.map((c) => c[0])).toEqual([crop, crop]);
    expect(screen.queryByTestId('old-photo-sheet')).toBeNull();
  });

  it('d: signed out at the upload: sign in returns to the same page', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    h.upload.mockRejectedValue(new Error(signUploadMessage(401)));
    await mount('/city/london?tab=2');
    await toPreview();
    await tap('face-use');
    expect(saves()).toEqual([]);
    await tap('face-sign-in');
    expect(assign.mock.calls[0][0]).toContain(encodeURIComponent('/city/london?tab=2'));
    vi.unstubAllGlobals();
  });

  it('no signal: pick and crop work, "Use this photo" is off', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await mount();
    await toPreview();
    expect(screen.getByTestId('face-offline')).toBeTruthy();
    expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(true);
    online.mockRestore();
  });

  it('a check that did not load lets the photo pass', async () => {
    h.frame.mockResolvedValue({ kind: 'unchecked' });
    await mount();
    await toPreview();
    await tap('face-use');
    expect(saves()).toHaveLength(1);
  });

  it('a bad file type: the reason on the sheet, nothing checked', async () => {
    await mount();
    await pick(jpg('doc.pdf', 'application/pdf'));
    expect(h.frame).not.toHaveBeenCalled();
    expect(h.toast).not.toHaveBeenCalled();
    expect(screen.getByTestId('face-wrong').textContent).toContain('Only image files are allowed');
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
    await toPreview();
    await tap('face-use');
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
  ])('s5b: live session is %s at save time: no save, says so, offers sign in, never stuck busy', async (_n, set) => {
    h.frame.mockResolvedValue({ kind: 'ok' } satisfies FrameResult);
    set();
    await mount();
    await toPreview();
    await tap('face-use');
    expect(saves()).toEqual([]);
    expect(screen.getByTestId('face-failure').textContent).toContain('You were signed out, so your new photo was not saved.');
    expect(screen.getByTestId('face-sign-in')).toBeTruthy();
    expect(btn('Not now').disabled).toBe(false);
  });

  it('s5b: same account: saves, and refreshes my-dancer-summary', async () => {
    h.frame.mockResolvedValue({ kind: 'ok' } satisfies FrameResult);
    h.upload.mockResolvedValue(NEW);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const spy = vi.spyOn(qc, 'invalidateQueries');
    render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/city/london']}><OldPhotoSheet userId="u1" /></MemoryRouter></QueryClientProvider>);
    await flush();
    await flush();
    await toPreview();
    await tap('face-use');
    expect(calls('save_my_dancer_profile_v2')).toHaveLength(1);
    expect(spy.mock.calls.some((c) => JSON.stringify((c[0] as { queryKey: unknown }).queryKey) === JSON.stringify([MY_DANCER_SUMMARY_ROOT]))).toBe(true);
  });
});
