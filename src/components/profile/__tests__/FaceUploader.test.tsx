// @vitest-environment jsdom
/** face-photo3: the one shared uploader, state by state (brief face-photo3-s1, "Failure list"). */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ frame: vi.fn(), find: vi.fn(), warm: vi.fn(), cut: vi.fn(), session: vi.fn(), invoke: vi.fn() }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame, findFace: h.find, warmFaceFinder: h.warm }));
vi.mock('@/lib/photoCutout', () => ({ cutOutPhoto: h.cut }));

vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ auth: { getSession: h.session }, functions: { invoke: h.invoke } }) }));

import { DecodeError } from '@/modules/dancer-app/screens/photo/decodeImage';
import { photoScreenDeps } from '@/modules/dancer-app/screens/photo/photoScreenDeps';
import { FaceSendError, FaceUploader, faceSendError, type FaceStage } from '../FaceUploader';
import { acceptZoom, crop, flush, input, jpg, pick, press, stubFaceBrowser, tap } from './faceUploaderHarness';

const realDecode = photoScreenDeps.decode;
let stages: FaceStage[] = [];
const mount = (p: Partial<React.ComponentProps<typeof FaceUploader>> = {}) => {
  const send = vi.fn(async (_b: Blob) => undefined);
  const onSignIn = vi.fn();
  const ui = (q = {}) => <FaceUploader value={null} send={send} tone="light" onSignIn={onSignIn} onStage={(s) => stages.push(s)} {...p} {...q} />;
  const r = render(ui());
  return { ...r, send, onSignIn, again: (q: object) => r.rerender(ui(q)) };
};
const stage = () => screen.getByTestId('face-uploader').getAttribute('data-stage');
const isOff = (id: string) => (screen.getByTestId(id) as HTMLButtonElement).disabled;
const toPreview = async () => { await pick(); await tap('face-next'); };
const setOnline = (on: boolean) => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: on });
  act(() => { window.dispatchEvent(new Event(on ? 'online' : 'offline')); });
};

beforeEach(() => {
  stages = [];
  stubFaceBrowser();
  h.frame.mockReset().mockResolvedValue({ kind: 'ok' });
  h.find.mockReset().mockResolvedValue(null);
  h.warm.mockReset();
  h.cut.mockReset().mockImplementation(async (b: Blob) => b);
  h.session.mockReset().mockResolvedValue({ data: { session: { user: { id: 'u1' } } }, error: null });
  h.invoke.mockReset().mockResolvedValue({ data: { result: 'real' }, error: null });
});
afterEach(() => { cleanup(); setOnline(true); photoScreenDeps.decode = realDecode; });

describe('before a pick', () => {
  it('shows the rule, five examples and Upload photo, and starts loading the face finder', () => {
    mount();
    expect(stage()).toBe('idle');
    expect(screen.getByTestId('face-rule').textContent).toBe('Just you. A close photo of your face, looking at the camera.A real photo: no drawings, no AI pictures.');
    expect([...screen.getByTestId('face-examples').querySelectorAll('figcaption')].map((c) => c.textContent)).toEqual(['Like this', 'Too far', 'Turned away', 'A group', 'Drawing or AI']);
    expect(screen.getByTestId('face-pick').textContent).toBe('Upload photo');
    expect(h.warm).toHaveBeenCalledTimes(1);
  });

  it('a saved photo that no longer loads shows the plain disc, not a broken picture', () => {
    mount({ value: 'https://cdn/gone.jpg' });
    fireEvent.error(screen.getByTestId('face-live'));
    expect(screen.queryByTestId('face-live')).toBeNull();
    expect(screen.getByTestId('face-empty')).toBeTruthy();
  });

  it('the picker lets an iPhone HEIC photo in, and it is opened like any other', async () => {
    mount();
    expect(input().accept).toBe('image/*');
    await pick(jpg('IMG_1.HEIC', 'image/heic'));
    expect(stage()).toBe('move');
    cleanup();
    mount();
    await pick(jpg('IMG_1.HEIC', '')); // some phones give no type
    expect(stage()).toBe('move');
  });
});

describe('the move box', () => {
  /** The square drawn in the box, read back from the last canvas transform. */
  const drawn = () => {
    const ctx = document.createElement('canvas').getContext('2d') as unknown as { setTransform: ReturnType<typeof vi.fn> };
    const [k, , , , e, f] = ctx.setTransform.mock.calls.at(-1) as number[];
    const side = 600 / k;
    return { side: Math.round(side), cx: Math.round(-e / k + side / 2), cy: Math.round(-f / k + side / 2) };
  };
  const side = Math.round(1200 / 1.15);
  it.each([
    ['a face low in the picture', { x: 0.5, y: 0.6 }, { cx: 600, cy: 960 }],
    ['a face near the edge stays inside the picture', { x: 0.02, y: 0.05 }, { cx: Math.round(1200 / 2.3), cy: Math.round(1200 / 2.3) }],
    ['no face found: near the top', null, { cx: 600, cy: Math.round(1200 / 2.3) }],
  ])('%s', async (_n, face, at) => {
    h.find.mockResolvedValue(face);
    mount();
    await pick();
    expect(drawn()).toEqual({ side, ...at });
  });

  it('a finger left on the box when the check starts does not turn the next drag into a zoom', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'cut' });
    mount();
    await pick();
    fireEvent.pointerDown(screen.getByTestId('face-move-box'), { pointerId: 1, clientX: 10, clientY: 10 });
    await tap('face-next');
    await tap('face-move');
    const before = drawn();
    const again = screen.getByTestId('face-move-box');
    fireEvent.pointerDown(again, { pointerId: 2, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(again, { pointerId: 2, clientX: 100, clientY: 60 });
    expect(drawn().side).toBe(before.side);
    expect(drawn().cy).toBeGreaterThan(before.cy);
  });

  it('a see-through PNG is saved on white, not black', async () => {
    mount();
    await toPreview();
    const ctx = document.createElement('canvas').getContext('2d') as unknown as { fillStyle: string; fillRect: { mock: { calls: number[][] } } };
    expect(ctx.fillStyle).toBe('#ffffff');
    expect(ctx.fillRect.mock.calls).toContainEqual([0, 0, 1024, 1024]);
  });

  it('a face finder that throws still opens the box', async () => {
    h.find.mockRejectedValue(new Error('no model'));
    mount();
    await pick();
    expect(stage()).toBe('move');
  });

  it('counts as busy from the pick, before the box opens, and takes no second pick meanwhile', async () => {
    h.find.mockReturnValue(new Promise(() => undefined));
    mount();
    await pick();
    expect(stage()).toBe('checking');
    expect(isOff('face-pick')).toBe(true);
    expect(input().disabled).toBe(true);
  });

  it('checks the crop with the strict rules, scaled to the photo\u2019s own pixels', async () => {
    mount();
    await toPreview();
    expect(h.frame).toHaveBeenCalledWith(crop, { faces: 1, scale: 1 }); // 1043 own pixels: not enlarged
    await tap('face-move');
    fireEvent.change(screen.getByTestId('face-zoom'), { target: { value: '4' } });
    await tap('face-next');
    expect(h.frame.mock.lastCall?.[1].scale).toBeCloseTo(1024 / 300);
  });
});

describe('what the check answers', () => {
  const WORDS = {
    none: 'We can\u2019t see a real face.', many: 'We found more than one person.', cut: 'Your whole face isn\u2019t in the picture.',
    far: 'You\u2019re too far away.', turned: 'Look at the camera.', drawn: 'Use a real photo of you, not a drawing or AI picture.',
    'one-small': 'One face is too small.', 'too-many': 'Only the two of you, please.',
  } as const;
  it.each([
    ['none', true], ['cut', true], ['many', true], ['far', false], ['turned', false], ['drawn', false], ['one-small', false], ['too-many', false],
  ] as const)('refused %s: says why, sends nothing, offers Move the photo: %s', async (reason, canMove) => {
    h.frame.mockResolvedValue({ kind: 'refused', reason });
    const { send } = mount({ value: 'https://cdn/old.jpg' });
    await toPreview();
    expect(stage()).toBe('refused');
    expect(screen.getByTestId('face-refusal').textContent).toContain(WORDS[reason]);
    expect(screen.getByTestId('face-refusal').textContent).toContain('This photo was not saved.');
    expect(screen.queryByTestId('face-move') !== null).toBe(canMove);
    expect(screen.queryByTestId('face-use')).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it.each([['ok'], ['unchecked']])('%s goes to the preview, with no cut-out spinner, and nothing is sent yet', async (kind) => {
    h.frame.mockResolvedValue({ kind });
    const { send } = mount();
    await toPreview();
    expect(stage()).toBe('preview');
    expect(screen.queryByTestId('face-cutting')).toBeNull();
    expect(send).not.toHaveBeenCalled();
    await tap('face-use');
    expect(send.mock.calls).toEqual([[crop, 'removed']]);
    expect(stage()).toBe('idle');
  });

  it('zoom: shows the zoomed square; only that square is sent, only after Use this photo', async () => {
    const square = new Blob(['square']);
    h.frame.mockResolvedValue({ kind: 'zoom', blob: square });
    const { send } = mount();
    await toPreview();
    expect(stage()).toBe('zoom');
    await acceptZoom();
    expect(stage()).toBe('preview');
    expect(send).not.toHaveBeenCalled();
    await tap('face-use');
    expect(send.mock.calls).toEqual([[square, 'removed']]);
  });

  it('zoom: opening another photo says it is being checked, not saved', async () => {
    h.frame.mockResolvedValue({ kind: 'zoom', blob: new Blob(['z']) });
    mount();
    await toPreview();
    photoScreenDeps.decode = vi.fn(() => new Promise<never>(() => undefined));
    await pick();
    expect(screen.getByTestId('zoom-confirm').querySelector('button')?.textContent).toBe('Checking your photo\u2026');
  });

  it('while checking: the panel shows, buttons and picker are off, and a double Next checks once', async () => {
    h.frame.mockReturnValue(new Promise(() => undefined));
    mount();
    await pick();
    act(() => { const next = screen.getByTestId('face-next'); next.click(); next.click(); });
    await flush();
    expect(h.frame).toHaveBeenCalledTimes(1);
    expect(stage()).toBe('checking');
    expect(screen.getByTestId('face-checking').textContent).toContain('Nothing is saved yet.');
    expect([isOff('face-next'), isOff('face-another'), input().disabled]).toEqual([true, true, true]);
  });

  it('the second refused photo offers Message us, with nothing personal in the link', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'turned' });
    mount({ value: 'https://cdn/old.jpg' });
    await toPreview();
    expect(screen.queryByTestId('face-help')).toBeNull();
    await toPreview();
    expect(decodeURIComponent((screen.getByTestId('face-help') as HTMLAnchorElement).href)).not.toMatch(/cdn|blob|me\.jpg/);
  });

  it('couple act: offered only with allowCouple and after "many"; ticking checks the same photo for two, not counted again', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'many' });
    mount();
    await toPreview();
    expect(screen.queryByTestId('couple-tick')).toBeNull();
    cleanup();
    mount({ allowCouple: true });
    await toPreview();
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'one-small' });
    fireEvent.click(screen.getByRole('checkbox'));
    await flush();
    expect(h.frame.mock.lastCall?.[1].faces).toBe(2);
    expect(screen.queryByTestId('face-help')).toBeNull();
    h.frame.mockResolvedValue({ kind: 'ok' });
    await toPreview();
    expect(h.frame.mock.lastCall?.[1].faces).toBe(2);
    expect(stage()).toBe('preview');
  });
});

describe('the server check: is it a real photo', () => {
  const says = (result: string) => h.invoke.mockResolvedValue({ data: { result }, error: null });
  /** A picture no other test picked: answers are remembered by the file. */
  const fresh = (body: string) => jpg('me.jpg', 'image/jpeg', body);
  const check = async (file: File) => { await pick(file); await tap('face-next'); };

  it('drawn: says so, sends and saves nothing, the old photo and what was typed on the page stay', async () => {
    says('drawn');
    const send = vi.fn(async (_b: Blob) => undefined);
    render(
      <>
        <input aria-label="Name" />
        <FaceUploader value="https://cdn/old.jpg" send={send} tone="light" onSignIn={vi.fn()} />
      </>,
    );
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } });
    await check(fresh('drawing'));
    expect(stage()).toBe('refused');
    expect(screen.getByTestId('face-refusal').textContent).toContain('Use a real photo of you, not a drawing or AI picture.');
    expect(screen.queryByTestId('face-use')).toBeNull();
    expect(screen.getByTestId('face-refusal').textContent).toContain('This photo was not saved.');
    expect(send).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Ana');
    await check(fresh('drawing')); // the same file again
    expect(stage()).toBe('refused');
    expect(h.invoke).toHaveBeenCalledTimes(1);
    says('real');
    await check(fresh('a real one'));
    expect(stage()).toBe('preview');
  });

  it.each([
    ['with a photo', 'https://cdn/old.jpg', false, 'Your old photo is still up.'],
    ['without one, needed', null, true, 'You need a photo to carry on. Come back tomorrow and upload a real photo of you.'],
    ['without one, not needed', null, false, 'Come back tomorrow and upload a real photo of you.'],
  ])('tomorrow, %s: nothing is saved and no other photo can be picked', async (name, value, required, words) => {
    says('tomorrow');
    const { send } = mount({ value, required });
    await check(fresh(`tomorrow ${name}`));
    expect(stage()).toBe('tomorrow');
    expect(screen.getByTestId('face-refusal').textContent).toContain('Try again tomorrow.');
    expect(screen.getByTestId('face-tomorrow').textContent).toBe(words);
    expect(screen.queryByTestId('face-live')?.getAttribute('src') ?? null).toBe(value);
    expect(screen.queryByTestId('face-use')).toBeNull();
    await pick(fresh('another'));
    expect(stage()).toBe('tomorrow');
    expect(h.invoke).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
  });

  it('a couple act is checked too', async () => {
    h.frame.mockResolvedValueOnce({ kind: 'refused', reason: 'many' });
    says('drawn');
    mount({ allowCouple: true });
    await check(fresh('a drawn couple'));
    expect(h.invoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox'));
    await flush();
    expect(h.invoke).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('face-refusal').textContent).toContain('not a drawing or AI picture');
  });

  it('while the server answers: checking, and a double Next asks once', async () => {
    let done!: (v: unknown) => void;
    h.invoke.mockReturnValue(new Promise((r) => { done = r; }));
    mount();
    await pick(fresh('slow'));
    act(() => { const next = screen.getByTestId('face-next'); next.click(); next.click(); });
    await flush();
    expect([stage(), isOff('face-next'), isOff('face-another')]).toEqual(['checking', true, true]);
    expect(h.invoke).toHaveBeenCalledTimes(1);
    done({ data: null, error: new Error('500') });
    await flush();
    expect(stage()).toBe('preview');
  });

  it('no signal: no call, the photo passes the check', async () => {
    setOnline(false);
    mount();
    await check(fresh('offline'));
    expect(stage()).toBe('preview');
    expect(isOff('face-use')).toBe(true);
    expect(h.invoke).not.toHaveBeenCalled();
  });
});

describe('the cut-out', () => {
  const fail = () => h.cut.mockResolvedValue(null);
  const shown = (...ids: string[]) => ids.filter((id) => screen.queryByTestId(id));
  /** Picks a photo and lets one removal run, with no help from the harness. */
  const removeOnce = async (file?: File) => { await pick(file); await press('face-next'); };

  it('works: only the cut-out is shown and sent, and the original cannot be kept', async () => {
    const cut = new Blob(['cut']);
    h.cut.mockResolvedValue(cut);
    const { send } = mount();
    await removeOnce();
    expect([...screen.getByTestId('face-actions').querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Use this photo', 'Move the photo', 'Choose another photo']);
    expect(screen.queryByText(/keep/i)).toBeNull();
    await press('face-use');
    expect(send.mock.calls).toEqual([[cut, 'removed']]);
  });

  it.each([
    ['answers nothing', () => h.cut.mockResolvedValue(null)],
    ['cannot load', () => h.cut.mockRejectedValue(new Error('no'))],
  ])('a removal that %s: the first time, try again or another photo; the second time the original is accepted', async (_n, breaks) => {
    breaks();
    const { send } = mount();
    await removeOnce();
    expect(screen.getByTestId('face-cut-failed').textContent).toBe('That did not workWe could not remove the background. Try again, or choose another photo.');
    expect(shown('face-cut-again', 'face-another', 'face-as-is', 'face-use')).toEqual(['face-cut-again', 'face-another']);
    await press('face-cut-again');
    expect(h.cut.mock.calls.map((c) => c[0])).toEqual([crop, crop]);
    expect(shown('face-cut-again', 'face-another', 'face-as-is', 'face-use')).toEqual(['face-cut-again', 'face-another', 'face-as-is']);
    expect(send).not.toHaveBeenCalled();
    await press('face-as-is');
    await press('face-use');
    expect(send.mock.calls).toEqual([[crop, 'as-is']]);
  });

  it('the count survives Choose another photo; a removal that works starts it again', async () => {
    fail();
    mount();
    await removeOnce();
    await removeOnce(jpg('two.jpg'));
    expect(shown('face-as-is')).toEqual(['face-as-is']);
    h.cut.mockResolvedValueOnce(new Blob(['cut']));
    await press('face-cut-again');
    expect(stage()).toBe('preview');
    await removeOnce(jpg('three.jpg'));
    expect(shown('face-cut-again', 'face-as-is')).toEqual(['face-cut-again']);
  });

  it('a double tap on Try again counts as one', async () => {
    fail();
    mount();
    await removeOnce();
    h.cut.mockReset().mockImplementationOnce((_b, s: AbortSignal) => new Promise((r) => s.addEventListener('abort', () => r(null)))).mockReturnValue(new Promise(() => undefined));
    act(() => { const again = screen.getByTestId('face-cut-again'); again.click(); again.click(); });
    await flush();
    expect(shown('face-cutting', 'face-as-is')).toEqual(['face-cutting']);
  });

  it.each([
    ['https://cdn/old.jpg', true, 'Keep my old photo'],
    [null, false, 'Cancel'],
    [null, true, undefined],
  ])('failed, old photo %s, needed %s: the way out is %s, and the old photo stays', async (value, required, words) => {
    fail();
    const { send } = mount({ value, required });
    await removeOnce();
    expect(screen.queryByTestId('face-cancel')?.textContent).toBe(words);
    if (!words) return;
    await press('face-cancel');
    expect([stage(), screen.queryByTestId('face-live')?.getAttribute('src') ?? null]).toEqual(['idle', value]);
    expect(send).not.toHaveBeenCalled();
  });

  it('a page with its own head gets every step, and the uploader leaves its own picture and words out', async () => {
    h.cut.mockImplementation(() => new Promise((r) => { setTimeout(() => r(null), 20); }));
    const wait = () => act(() => new Promise<void>((r) => { setTimeout(r, 40); }));
    const steps: string[] = [];
    mount({ head: (step, photo) => { if (steps.at(-1) !== step) steps.push(step); return <div data-testid="head">{photo}</div>; } });
    expect(shown('face-rule', 'face-examples', 'face-empty')).toEqual([]);
    await pick();
    // P987: the wrong picture can be swapped on "Move the photo", on this page too.
    expect(shown('face-next', 'face-another')).toEqual(['face-next', 'face-another']);
    await press('face-next');
    await wait();
    h.cut.mockImplementation(() => new Promise((r) => { setTimeout(() => r(new Blob(['cut'])), 20); }));
    expect(shown('face-cut-failed')).toEqual([]);
    await press('face-cut-again');
    await wait();
    expect(screen.getByTestId('head').querySelector('[data-testid="face-preview"]')).toBeTruthy();
    expect(steps).toEqual(['start', 'move', 'cutting', 'failed', 'cutting', 'ready']);
  });

  describe('while it runs', () => {
    let finish!: (cut: Blob | null) => void;
    const signal = () => h.cut.mock.calls[0][1] as AbortSignal;
    beforeEach(() => { h.cut.mockImplementation(() => new Promise((r) => { finish = r; })); });

    it('Use this photo waits, and nothing is stopped', async () => {
      const { send } = mount();
      await toPreview();
      expect(screen.getByTestId('face-cutting')).toBeTruthy();
      expect(isOff('face-use')).toBe(true);
      await tap('face-use');
      expect(send).not.toHaveBeenCalled();
      expect(signal().aborted).toBe(false);
      await act(async () => { finish(new Blob(['cut'])); });
      expect(isOff('face-use')).toBe(false);
      expect(signal().aborted).toBe(false);
    });

    it('offers no way to skip it', async () => {
      mount();
      await toPreview();
      expect(screen.queryByText(/skip|keep/i)).toBeNull();
    });

    it('another photo stops it, and a late cut of the old photo is not shown on the new one', async () => {
      mount();
      await toPreview();
      const old = finish;
      await pick(jpg('two.jpg'));
      expect(signal().aborted).toBe(true);
      await tap('face-next');
      expect(h.cut).toHaveBeenCalledTimes(2);
      await act(async () => { old(new Blob(['late'])); });
      expect(screen.getByTestId('face-cutting')).toBeTruthy();
      expect((h.cut.mock.calls[1][1] as AbortSignal).aborted).toBe(false);
    });

    it('leaving the page stops it', async () => {
      const { unmount } = mount();
      await toPreview();
      expect(signal().aborted).toBe(false);
      unmount();
      expect(signal().aborted).toBe(true);
    });
  });
});

describe('sending', () => {
  it('a double tap on Use this photo sends once; the buttons wait', async () => {
    let done!: () => void;
    const send = vi.fn(() => new Promise<void>((r) => { done = r; }));
    mount({ send });
    await toPreview();
    act(() => { const use = screen.getByTestId('face-use'); use.click(); use.click(); });
    fireEvent.click(screen.getByTestId('face-use'));
    expect(send).toHaveBeenCalledTimes(1);
    expect(stage()).toBe('saving');
    expect([isOff('face-use'), isOff('face-move'), isOff('face-another')]).toEqual([true, true, true]);
    await act(async () => { done(); });
    expect(stage()).toBe('idle');
  });

  it.each([
    ['upload failed', new TypeError('Failed to fetch'), 'Photo upload failed. Check your connection and try again.'],
    ['uploaded but not saved', new FaceSendError('save'), 'Your photo uploaded but we could not save it to your profile.'],
  ])('%s: says so, keeps the photo, and Try again sends the same one', async (_n, err, words) => {
    const send = vi.fn(async (_b: Blob) => undefined).mockRejectedValueOnce(err);
    mount({ send, value: 'https://cdn/old.jpg' });
    await toPreview();
    await tap('face-use');
    expect(screen.getByTestId('face-failure').textContent).toContain(words);
    expect(screen.getByTestId('face-failure').textContent).toContain('Your old photo is still up.');
    expect(screen.getByTestId('face-use').textContent).toBe('Try again');
    await tap('face-use');
    expect(send.mock.calls[1][0]).toBe(send.mock.calls[0][0]);
    expect(stage()).toBe('idle');
  });

  it('signed out part-way: says it was not saved and offers Sign in instead of sending again', async () => {
    const send = vi.fn(async () => { throw new Error('Your session has expired. Please sign in again, then retry the upload.'); });
    const { onSignIn } = mount({ send });
    await toPreview();
    await tap('face-use');
    expect(screen.getByTestId('face-failure').textContent).toBe('You were signed out, so your new photo was not saved.');
    expect(screen.queryByTestId('face-use')).toBeNull();
    await tap('face-sign-in');
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['upload failed', new TypeError('Failed to fetch'), true],
    ['upload failed, then no signal', new TypeError('Failed to fetch'), false],
    ['uploaded but not saved', new FaceSendError('save'), true],
    ['signed out', new FaceSendError('signed-out'), true],
  ])('%s: Cancel, last in the list, drops the new photo and goes back to the start', async (_n, err, on) => {
    const send = vi.fn(async (_b: Blob) => { throw err; });
    const { onSignIn } = mount({ send, value: 'https://cdn/old.jpg' });
    await toPreview();
    expect(screen.queryByTestId('face-cancel')).toBeNull();
    await tap('face-use');
    setOnline(on);
    const buttons = [...screen.getByTestId('face-actions').querySelectorAll('button')];
    expect(buttons.at(-1)?.textContent).toBe('Cancel');
    expect(buttons.at(-1)?.getAttribute('style')).toBe(screen.getByTestId('face-another').getAttribute('style'));
    await tap('face-cancel');
    expect(stage()).toBe('idle');
    expect(stages.at(-1)).toBe('idle');
    expect(screen.queryByTestId('face-failure')).toBeNull();
    expect(screen.queryByTestId('face-preview')).toBeNull();
    expect(screen.getByTestId('face-live').getAttribute('src')).toBe('https://cdn/old.jpg');
    expect(isOff('face-pick')).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
    expect(onSignIn).not.toHaveBeenCalled();
    await toPreview(); // a new pick starts clean
    expect(screen.queryByTestId('face-cancel')).toBeNull();
  });

  it('no Cancel while saving, not even on Try again after a failure', async () => {
    let fail!: (e: Error) => void;
    mount({ send: vi.fn(() => new Promise<void>((_r, no) => { fail = no; })) });
    await toPreview();
    await tap('face-use');
    expect([stage(), screen.queryByTestId('face-cancel')]).toEqual(['saving', null]);
    await act(async () => { fail(new TypeError('Failed to fetch')); });
    expect(screen.getByTestId('face-cancel')).toBeTruthy();
    await tap('face-use');
    expect([stage(), screen.queryByTestId('face-cancel')]).toEqual(['saving', null]);
  });

  it('no signal: can pick and crop, Use this photo is off until back online', async () => {
    setOnline(false);
    const { send } = mount();
    expect(screen.getByTestId('face-offline').textContent).toContain('You are offline.');
    await toPreview();
    expect(isOff('face-use')).toBe(true);
    expect(screen.getByTestId('face-use-off').textContent).toBe('Use this photo is off until you are back online.');
    setOnline(true);
    expect(isOff('face-use')).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it('faceSendError keeps its own kinds and reads the session message as signed out', () => {
    expect(faceSendError(new FaceSendError('save')).kind).toBe('save');
    expect(faceSendError(new Error('Your session has expired. Please sign in again, then retry the upload.')).kind).toBe('signed-out');
    expect(faceSendError(new Error('That photo is blank')).message).toBe('That photo is blank');
  });
});

describe('files that cannot be used', () => {
  it.each([
    ['a pdf', jpg('cv.pdf', 'application/pdf'), null, /Only image files are allowed/],
    ['a photo the browser cannot open', jpg(), new DecodeError('This phone photo type (HEIC) cannot be opened here.'), /HEIC/],
    ['any other decode error', jpg(), new Error('boom'), /We could not open that photo/],
  ])('%s: says why and goes back to the start', async (_n, file, err, words) => {
    if (err) photoScreenDeps.decode = vi.fn(async () => { throw err; });
    const { send } = mount();
    await pick(file);
    expect(screen.getByTestId('face-wrong').textContent).toMatch(words);
    expect(stage()).toBe('idle');
    expect(isOff('face-pick')).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it('running out of memory while preparing the photo says so and does not lock the box', async () => {
    mount();
    await pick();
    HTMLCanvasElement.prototype.toBlob = function toBlob(cb: BlobCallback) { cb(null); };
    await tap('face-next');
    expect(screen.getByTestId('face-wrong').textContent).toMatch(/could not prepare/);
    expect(isOff('face-next')).toBe(false);
  });
});

describe('the page around it', () => {
  it('hears every stage, and idle when the uploader goes away', async () => {
    const { unmount } = mount();
    await toPreview();
    expect(stages).toEqual(['idle', 'checking', 'move', 'checking', 'preview']);
    unmount();
    expect(stages.at(-1)).toBe('idle');
  });
  it('gone mid-check: nothing follows, and every blob URL is released', async () => {
    let answer!: (v: unknown) => void;
    h.frame.mockReturnValue(new Promise((r) => { answer = r; }));
    const { unmount, send } = mount();
    await toPreview();
    unmount();
    await act(async () => { answer({ kind: 'ok' }); });
    expect(send).not.toHaveBeenCalled();
    expect(vi.mocked(URL.revokeObjectURL).mock.calls.length).toBe(vi.mocked(URL.createObjectURL).mock.calls.length);
  });
  it('disabled (the page is saving): no new photo can be picked', () => {
    mount({ disabled: true });
    expect([isOff('face-pick'), input().disabled]).toEqual([true, true]);
  });
});
