// @vitest-environment jsdom
/** The photo check: browser rules first, then photo-face-check (brief face-photo3-s2, "Failure list"). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ frame: vi.fn(), session: vi.fn(), invoke: vi.fn(), report: vi.fn(), client: vi.fn() }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: h.report }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: h.client }));

const crop = new Blob(['crop'], { type: 'image/jpeg' });
const file = (body = 'x') => new File([body], 'my name.jpg', { type: 'image/jpeg' });
const as = (id: string | null) => ({ data: { session: id ? { user: { id } } : null }, error: null });
const says = (result: unknown) => ({ data: { result }, error: null });
const status = (n: number) => ({ data: null, error: Object.assign(new Error('non-2xx'), { name: 'FunctionsHttpError', context: new Response('{}', { status: n }) }) });
const tags = () => h.report.mock.calls.map((c) => (c[0] as Error).message);
const OPTS = { faces: 1, scale: 2 } as const;
const ZOOM = { kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 1024, height: 1024, blob: new Blob(['z']) };

let checkFacePhoto: typeof import('@/lib/photoAiCheck')['checkFacePhoto'];
/** A fresh module, as after a reload: nothing remembered. */
const reload = async () => { vi.resetModules(); ({ checkFacePhoto } = await import('@/lib/photoAiCheck')); };
let canvas: { w: number; h: number; type?: string; quality?: number } | null;
const bitmap = vi.fn();
const setOnline = (on: boolean) => Object.defineProperty(navigator, 'onLine', { configurable: true, value: on });

beforeEach(async () => {
  Object.values(h).forEach((f) => f.mockReset());
  h.frame.mockResolvedValue({ kind: 'ok' });
  h.session.mockResolvedValue(as('u1'));
  h.invoke.mockResolvedValue(says('real'));
  h.client.mockResolvedValue({ auth: { getSession: h.session }, functions: { invoke: h.invoke } });
  canvas = null;
  bitmap.mockReset().mockResolvedValue({ width: 1024, height: 1024, close: vi.fn() });
  vi.stubGlobal('createImageBitmap', bitmap);
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage: vi.fn() })) as never;
  HTMLCanvasElement.prototype.toDataURL = function toDataURL(type?: string, quality?: number) {
    canvas = { w: this.width, h: this.height, type, quality };
    return 'data:image/jpeg;base64,/9j/AAAA';
  };
  await reload();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); setOnline(true); });

const DRAWN = { kind: 'refused', reason: 'drawn' };
const SERVER: Array<[string, () => void, 'pass' | 'drawn' | 'tomorrow']> = [
  ['real', () => h.invoke.mockResolvedValue(says('real')), 'pass'],
  ['drawn', () => h.invoke.mockResolvedValue(says('drawn')), 'drawn'],
  ['tomorrow', () => h.invoke.mockResolvedValue(says('tomorrow')), 'tomorrow'],
  ...[400, 401, 403, 404, 405, 500].map((n): [string, () => void, 'pass'] => [`status ${n}`, () => h.invoke.mockResolvedValue(status(n)), 'pass']),
  ['an unknown result', () => h.invoke.mockResolvedValue(says('maybe')), 'pass'],
  ['an empty reply', () => h.invoke.mockResolvedValue({ data: null, error: null }), 'pass'],
  ['a throw', () => h.invoke.mockRejectedValue(new Error('network')), 'pass'],
];
const BROWSER = [{ kind: 'ok' }, ZOOM, { kind: 'unchecked' }, { kind: 'refused', reason: 'turned' }, { kind: 'refused', reason: 'none' }];

describe.each(BROWSER)('the browser says $kind $reason', (framed) => {
  it.each(SERVER)('the server says %s', async (name, set, want) => {
    h.frame.mockResolvedValue(framed);
    set();
    const r = await checkFacePhoto(crop, file(), OPTS);
    expect(h.frame).toHaveBeenCalledWith(crop, OPTS);
    if (framed.kind === 'refused') {
      expect(r).toBe(framed);
      expect(h.client).not.toHaveBeenCalled();
      expect(h.report).not.toHaveBeenCalled();
      return;
    }
    expect(h.invoke).toHaveBeenCalledTimes(1);
    if (want === 'pass') expect(r).toBe(framed);
    else expect(r).toEqual(want === 'drawn' ? DRAWN : { kind: 'tomorrow' });
    expect(tags()).toEqual(want === 'drawn' ? ['face_photo2:drawn'] : want === 'pass' && name !== 'real' ? ['face_photo2:check_failed'] : []);
  });
});

describe('what is sent', () => {
  it.each([[1024, 1024, 512, 512], [1024, 512, 512, 256], [300, 300, 300, 300]])('a %i x %i crop goes as %i x %i', async (width, height, w, hh) => {
    bitmap.mockResolvedValue({ width, height });
    await checkFacePhoto(crop, file());
    expect(bitmap.mock.calls[0][0]).toBe(crop); // never the original file
    expect(canvas).toEqual({ w, h: hh, type: 'image/jpeg', quality: 0.85 });
    expect(h.invoke.mock.calls).toEqual([['photo-face-check', { body: { image: '/9j/AAAA', media_type: 'image/jpeg' }, timeout: 8000 }]]);
  });
});

describe('no call, and the photo passes', () => {
  it.each([
    ['signed out', () => h.session.mockResolvedValue(as(null))],
    ['offline', () => setOnline(false)],
    ['the client cannot load', () => h.client.mockRejectedValue(new Error('chunk'))],
    ['the picture cannot be shrunk', () => bitmap.mockRejectedValue(new Error('memory'))],
    ['the browser gives no JPEG', () => { HTMLCanvasElement.prototype.toDataURL = () => 'data:,'; }],
  ])('%s', async (_n, set) => {
    set();
    expect(await checkFacePhoto(crop, file())).toEqual({ kind: 'ok' });
    expect(h.invoke).not.toHaveBeenCalled();
    expect(tags()).toEqual(['face_photo2:check_failed']);
  });
});

describe('8 seconds at most', () => {
  const never = () => new Promise<never>(() => undefined);
  it.each([
    ['the server', () => h.invoke.mockReturnValue(never()), h.invoke, 1],
    ['the session', () => h.session.mockReturnValue(never()), h.session, 0],
    ['the shrinking', () => bitmap.mockReturnValue(never()), bitmap, 0],
  ])('%s hangs: the photo passes', async (_n, hang, hung, calls) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    hang();
    const done = vi.fn();
    const p = checkFacePhoto(crop, file()).then(done);
    // The real work before it (the fingerprint) is not on the fake clock: wait until the step that hangs is reached.
    // setImmediate is not faked, so waiting here spends none of the 8 seconds (vi.waitFor would move the fake clock).
    while (hung.mock.calls.length === 0) await new Promise((r) => setImmediate(r));
    await vi.advanceTimersByTimeAsync(7999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await p;
    expect(done).toHaveBeenCalledWith({ kind: 'ok' });
    expect(h.invoke).toHaveBeenCalledTimes(calls);
    expect(tags()).toEqual(['face_photo2:check_failed']);
  });

  it('shrinking that ends after the limit sends nothing', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let ready!: (b: unknown) => void;
    bitmap.mockReturnValue(new Promise((r) => { ready = r; }));
    const p = checkFacePhoto(crop, file());
    await vi.waitFor(() => expect(bitmap).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(8000);
    await p;
    ready({ width: 10, height: 10 });
    await vi.advanceTimersByTimeAsync(10);
    expect(canvas).not.toBeNull();
    expect(h.invoke).not.toHaveBeenCalled();
  });
});

describe('remembered answers', () => {
  it.each([['real', { kind: 'ok' }], ['drawn', DRAWN]])('%s: the same picture again makes no second call', async (result, want) => {
    h.invoke.mockResolvedValue(says(result));
    expect(await checkFacePhoto(crop, file())).toEqual(want);
    expect(await checkFacePhoto(new Blob(['other crop']), file())).toEqual(want);
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });

  it.each([['tomorrow', says('tomorrow')], ['a failure', status(500)], ['an unknown result', says('?')]])('%s is not remembered', async (_n, reply) => {
    h.invoke.mockResolvedValueOnce(reply);
    await checkFacePhoto(crop, file());
    expect(await checkFacePhoto(crop, file())).toEqual({ kind: 'ok' });
    expect(h.invoke).toHaveBeenCalledTimes(2);
  });

  it('another picture, another account and a reload each ask again', async () => {
    h.invoke.mockResolvedValue(says('drawn'));
    await checkFacePhoto(crop, file());
    await checkFacePhoto(crop, file('y'));
    expect(h.invoke).toHaveBeenCalledTimes(2);
    h.session.mockResolvedValue(as('u2'));
    h.invoke.mockResolvedValue(says('real'));
    expect(await checkFacePhoto(crop, file())).toEqual({ kind: 'ok' });
    expect(h.invoke).toHaveBeenCalledTimes(3);
    h.session.mockResolvedValue(as('u1'));
    await reload();
    await checkFacePhoto(crop, file());
    expect(h.invoke).toHaveBeenCalledTimes(4);
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });
});
