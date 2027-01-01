// @vitest-environment jsdom
/** face-photo3-a2: the raffle photo step is the shared uploader. The brief's failure list, on this screen. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';

const m = vi.hoisted(() => ({ upload: vi.fn(), report: vi.fn(), frame: vi.fn(), ai: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: m.rpc }));
vi.mock('@/lib/uploadToR2', async (orig) => ({ ...(await orig<typeof import('@/lib/uploadToR2')>()), uploadToR2: m.upload }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: m.report }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: m.frame, findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/lib/photoCutout', () => ({ cutOutPhoto: async () => null }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) }, functions: { invoke: m.ai } }) }));

import { crop, flush, input, jpg, pick, stubFaceBrowser, tap } from '@/components/profile/__tests__/faceUploaderHarness';
import { signUploadMessage } from '@/lib/uploadToR2';
import { PhotoStep } from '../PhotoStep';

const OLD = 'https://img/old.jpg';
const NEW = 'https://img/new.jpg';
const chrome = { index: 0, total: 6, intro: null, night: null, onBack: vi.fn(), onBackToPick: vi.fn() };
const onChange = vi.fn();
const onContinue = vi.fn();
function Page({ start }: { start: string }) {
  const [v, setV] = useState(start);
  return <PhotoStep value={v} onChange={(u) => { onChange(u); setV(u); }} onContinue={onContinue} chrome={chrome} userId="u1" />;
}
const mount = (start = '') => render(<Page start={start} />);
const cont = () => screen.queryByRole('button', { name: 'Continue' }) as HTMLButtonElement | null;
const toPreview = async () => { await pick(); await tap('face-next'); };
const live = () => screen.getByTestId('face-live').getAttribute('src');

beforeEach(() => {
  vi.clearAllMocks();
  stubFaceBrowser();
  m.upload.mockReset().mockResolvedValue(NEW);
  m.frame.mockReset().mockResolvedValue({ kind: 'ok' });
  m.rpc.mockReset().mockResolvedValue({ data: { ok: true }, error: null });
  m.ai.mockReset().mockResolvedValue({ data: { result: 'real' }, error: null });
});
afterEach(cleanup);

describe('raffle PhotoStep', () => {
  it('no photo: heading, rule, examples, Continue off; HEIC can be picked', () => {
    mount();
    expect(screen.getByRole('heading', { name: 'Add a photo of you' }).className).not.toBe('sr-only');
    expect(screen.getByTestId('face-examples')).toBeTruthy();
    expect(cont()?.disabled).toBe(true);
    expect(input().accept).toBe('image/*');
  });

  it('a: with a photo in hand there is no Continue, and nothing is uploaded before "Use this photo"', async () => {
    mount(OLD);
    expect(cont()?.disabled).toBe(false);
    await pick();
    expect(cont()).toBeNull();
    await tap('face-next');
    expect(cont()).toBeNull();
    expect(m.upload).not.toHaveBeenCalled();
    await tap('face-use');
    expect(m.upload).toHaveBeenCalledWith(crop, 'avatars', expect.stringMatching(/^u1-.*\.jpg$/));
    expect(onChange.mock.calls).toEqual([[NEW]]);
    expect(live()).toBe(NEW);
    expect(m.report).not.toHaveBeenCalled();
    fireEvent.click(cont()!);
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['answers', async () => ({ data: { ok: true }, error: null })],
    ['is refused', async () => ({ data: null, error: { message: 'function does not exist' } })],
    ['throws', async () => { throw new TypeError('Failed to fetch'); }],
  ])('the background is noted before the page gets the address; the note %s: the page gets it all the same', async (_n, note) => {
    m.rpc.mockImplementation(note);
    mount();
    await toPreview();
    await tap('face-use');
    expect(m.rpc.mock.calls).toEqual([['note_my_photo_background_v1', { p_url: NEW, p_background: 'as-is' }]]);
    expect(onChange.mock.calls).toEqual([[NEW]]);
    expect(m.rpc.mock.invocationCallOrder[0]).toBeLessThan(onChange.mock.invocationCallOrder[0]);
    expect(m.report).not.toHaveBeenCalled();
  });

  it('b: a double tap on "Use this photo" uploads once', async () => {
    mount();
    await toPreview();
    const use = screen.getByTestId('face-use');
    fireEvent.click(use);
    fireEvent.click(use);
    await flush();
    expect(m.upload).toHaveBeenCalledTimes(1);
  });

  it('c, m: an upload that fails keeps the photo; "Try again" sends the same picture', async () => {
    m.upload.mockRejectedValueOnce(new Error('boom'));
    mount(OLD);
    await toPreview();
    await tap('face-use');
    expect(screen.getByTestId('face-failure').textContent).toContain('Your old photo is still up.');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('face-use').textContent).toBe('Try again');
    await tap('face-use');
    expect(m.upload.mock.calls.map((c) => c[0])).toEqual([crop, crop]);
    expect(live()).toBe(NEW);
  });

  it('d: signed out: nothing is set, and sign in returns to this page', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, pathname: '/raffle/win/tok', search: '?a=1', assign });
    m.upload.mockRejectedValue(new Error(signUploadMessage(401)));
    mount();
    await toPreview();
    await tap('face-use');
    expect(screen.getByTestId('face-failure').textContent).toContain('You were signed out');
    expect(onChange).not.toHaveBeenCalled();
    await tap('face-sign-in');
    expect(assign.mock.calls[0][0]).toContain(encodeURIComponent('/raffle/win/tok?a=1'));
    vi.unstubAllGlobals();
  });

  it('a refusal uploads nothing, keeps the old photo and Continue', async () => {
    m.frame.mockResolvedValue({ kind: 'refused', reason: 'many' });
    mount(OLD);
    await toPreview();
    expect(screen.getByTestId('face-refusal')).toBeTruthy();
    expect(m.upload).not.toHaveBeenCalled();
    expect(cont()?.disabled).toBe(false);
  });

  it('far but sharp: only the zoomed square goes up', async () => {
    const square = new Blob(['z'], { type: 'image/jpeg' });
    m.frame.mockResolvedValue({ kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 900, height: 900, blob: square });
    mount();
    await toPreview();
    expect(cont()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Use this photo' }));
    await flush();
    await tap('face-use');
    expect(m.upload.mock.calls.map((c) => c[0])).toEqual([square]);
  });

  it('a check that does not load lets the photo pass', async () => {
    m.frame.mockResolvedValue({ kind: 'unchecked' });
    m.ai.mockRejectedValue(new Error('down'));
    mount();
    await toPreview();
    await tap('face-use');
    expect(onChange).toHaveBeenCalledWith(NEW);
  });

  it('no signal: pick and crop work, "Use this photo" is off', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    mount();
    await toPreview();
    expect(screen.getByTestId('face-offline')).toBeTruthy();
    expect((screen.getByTestId('face-use') as HTMLButtonElement).disabled).toBe(true);
    online.mockRestore();
  });

  it('Back while it uploads: the late answer is ignored', async () => {
    let done!: (u: string) => void;
    m.upload.mockReturnValue(new Promise<string>((r) => { done = r; }));
    const r = mount();
    await toPreview();
    await tap('face-use');
    r.unmount();
    done(NEW);
    await flush();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a file that is not a picture says so and uploads nothing', async () => {
    mount();
    await pick(jpg('cv.pdf', 'application/pdf'));
    expect(screen.getByTestId('face-wrong').textContent).toContain('Only image files are allowed');
    expect(m.upload).not.toHaveBeenCalled();
  });
});

// P311: a failure is counted as a fixed tag: no raw message, file name or user id.
describe('failure reports (P311)', () => {
  it.each([
    ['a server refusal', new Error('R2 said no to ana-selfie.jpg'), 'raffle_photo:upload:failed'],
    ['a dropped connection', new TypeError('Failed to fetch'), 'raffle_photo:upload:network'],
  ])('upload fails with %s', async (_n, cause, tag) => {
    m.upload.mockRejectedValue(cause);
    mount();
    await toPreview();
    await tap('face-use');
    expect(m.report.mock.calls.map(([e, kind]) => [(e as Error).message, kind])).toEqual([[tag, 'error']]);
  });
});
