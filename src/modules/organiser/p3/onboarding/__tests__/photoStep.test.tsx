// @vitest-environment jsdom
/** face-photo3-a2: the organiser "Your photo" step is the shared uploader. The brief's failure list, on this screen. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ frame: vi.fn(), ai: vi.fn(), cut: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/photoCutout', () => ({ cutOutPhoto: h.cut }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame, findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(), from: vi.fn() } }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) }, functions: { invoke: h.ai } }) }));
vi.mock('@/modules/organiser/wizard/wizardCountries', () => ({ wizardCountries: () => Promise.resolve([]) }));

import { flush, input, pick, stubFaceBrowser, tap } from '@/components/profile/__tests__/faceUploaderHarness';
import { signUploadMessage } from '@/lib/uploadToR2';
import { PersonScreens } from '../PersonFlow';
import { EMPTY_DRAFT, type PersonCommand } from '../personModel';

const OLD = 'https://img/old.jpg';
const NEW = 'https://img/new.jpg';
function mount({ url = OLD, step = 'photo' as 'photo' | 'name' } = {}) {
  const sent: PersonCommand[] = [];
  const upload = vi.fn(async (_f: File) => NEW);
  const writes = { run: vi.fn(async (c: PersonCommand) => { sent.push(c); }), skipAbout: vi.fn(async () => {}) };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PersonScreens held={{ ...EMPTY_DRAFT, first_name: 'Sam', avatar_url: url }} organiser={null} userId="u1" writes={writes} theme="light" onExit={vi.fn()} onDone={vi.fn()} initialStep={step} upload={upload} />
    </QueryClientProvider>,
  );
  return { sent, upload, writes };
}
const cont = () => screen.queryByTestId('p3-ob-continue');
const next = async () => { await act(async () => { fireEvent.click(cont()!); }); await flush(); };
const toPreview = async () => { await pick(); await tap('face-next'); };
const live = () => screen.getByTestId('face-live').getAttribute('src');

beforeEach(() => {
  stubFaceBrowser();
  h.frame.mockReset().mockResolvedValue({ kind: 'ok' });
  h.ai.mockReset().mockResolvedValue({ data: { result: 'real' }, error: null });
  h.rpc.mockReset().mockResolvedValue({ data: { ok: true }, error: null });
  h.cut.mockReset().mockResolvedValue(null);
});
afterEach(() => { cleanup(); document.body.innerHTML = ''; });

describe('organiser photo step', () => {
  it('no photo: Continue is off and says why; HEIC can be picked', () => {
    mount({ url: '' });
    expect(cont()?.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByTestId('p3-ob-why').textContent).toBe('Add a photo to continue.');
    expect(input().accept).toBe('image/*');
  });

  it('a: with a photo in hand there is no Continue; it is saved only by "Use this photo", then Continue', async () => {
    const f = mount();
    await pick();
    expect(cont()).toBeNull();
    expect(screen.getByTestId('p3-ob-title').className).toBe('p3-ob-sr');
    await tap('face-next');
    expect(cont()).toBeNull();
    expect(f.upload).not.toHaveBeenCalled();
    await tap('face-use');
    expect(live()).toBe(NEW);
    expect(f.sent).toEqual([]);
    await next();
    expect(f.sent).toEqual([{ kind: 'dancer', patch: { avatar_url: NEW } }]);
  });

  it.each([
    ['answers', async () => ({ data: { ok: true }, error: null })],
    ['is refused', async () => ({ data: null, error: { message: 'function does not exist' } })],
    ['throws', async () => { throw new TypeError('Failed to fetch'); }],
  ])('the background is noted; the note %s: the photo is used all the same', async (_n, note) => {
    h.rpc.mockImplementation(note);
    h.cut.mockResolvedValue(new Blob(['cut'], { type: 'image/webp' }));
    mount();
    await toPreview();
    await tap('face-use');
    expect(h.rpc.mock.calls.filter(([fn]) => fn === 'note_my_photo_background_v1')).toEqual([['note_my_photo_background_v1', { p_url: NEW, p_background: 'removed' }]]);
    expect(live()).toBe(NEW);
  });

  it('a WebP cut-out is uploaded as image/webp, so it stays see-through', async () => {
    h.cut.mockResolvedValue(new Blob(['cut'], { type: 'image/webp' }));
    const f = mount();
    await toPreview();
    await tap('face-use');
    expect(f.upload.mock.calls[0][0].type).toBe('image/webp');
  });

  it('b: a double tap on "Use this photo" uploads once', async () => {
    const f = mount();
    await toPreview();
    const use = screen.getByTestId('face-use');
    fireEvent.click(use);
    fireEvent.click(use);
    await flush();
    expect(f.upload).toHaveBeenCalledTimes(1);
  });

  it('c, m: an upload that fails keeps the photo in hand; "Try again" sends the same picture', async () => {
    const f = mount();
    f.upload.mockRejectedValueOnce(new Error('boom'));
    await toPreview();
    await tap('face-use');
    expect(screen.getByTestId('face-failure').textContent).toContain('Your old photo is still up.');
    expect(cont()).toBeNull();
    await tap('face-use');
    expect(f.upload).toHaveBeenCalledTimes(2);
    expect(live()).toBe(NEW);
  });

  it('c: the profile save fails after the upload: Continue saves again with no second upload', async () => {
    const f = mount();
    await toPreview();
    await tap('face-use');
    f.writes.run.mockRejectedValueOnce(new Error('Failed to fetch'));
    await next();
    expect(screen.getByTestId('p3-ob-error')).toBeTruthy();
    expect(live()).toBe(NEW);
    await next();
    expect(f.sent).toEqual([{ kind: 'dancer', patch: { avatar_url: NEW } }]);
    expect(f.upload).toHaveBeenCalledTimes(1);
  });

  it('d: signed out: nothing is saved, and sign in returns to this page', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, pathname: '/account/p3/you/details', search: '?o=1', assign });
    const f = mount();
    f.upload.mockRejectedValue(new Error(signUploadMessage(401)));
    await toPreview();
    await tap('face-use');
    expect(screen.getByTestId('face-failure').textContent).toContain('You were signed out');
    expect(f.sent).toEqual([]);
    await tap('face-sign-in');
    expect(assign.mock.calls[0][0]).toContain(encodeURIComponent('/account/p3/you/details?o=1'));
    vi.unstubAllGlobals();
  });

  it('a refusal uploads nothing, keeps the old photo and frees Continue', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'far' });
    const f = mount();
    await toPreview();
    expect(screen.getByTestId('face-refusal')).toBeTruthy();
    expect(f.upload).not.toHaveBeenCalled();
    await next();
    expect(f.sent).toEqual([]);
  });

  it('a check that does not load lets the photo pass', async () => {
    h.frame.mockResolvedValue({ kind: 'unchecked' });
    h.ai.mockRejectedValue(new Error('down'));
    mount();
    await toPreview();
    await tap('face-use');
    expect(live()).toBe(NEW);
  });

  it('no signal: pick and crop work, "Use this photo" is off', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    mount();
    await toPreview();
    expect(screen.getByTestId('face-offline')).toBeTruthy();
    expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(true);
    online.mockRestore();
  });

  it('Back while it uploads: the late answer is ignored, Continue is free, the typed name stays', async () => {
    const f = mount({ step: 'name' });
    fireEvent.change(screen.getByTestId('p3-ob-name'), { target: { value: 'Alex' } });
    await next();
    let done!: (u: string) => void;
    f.upload.mockReturnValue(new Promise<string>((r) => { done = r; }));
    await toPreview();
    await tap('face-use');
    fireEvent.click(screen.getByTestId('p3-ob-back'));
    done(NEW);
    await flush();
    expect((screen.getByTestId('p3-ob-name') as HTMLInputElement).value).toBe('Alex');
    await next();
    expect(live()).toBe(OLD);
    expect(cont()?.getAttribute('aria-disabled')).toBeNull();
  });
});
