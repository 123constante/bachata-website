// @vitest-environment jsdom
// Brief face-photo2-s3: the raffle winner photo step frames the photo (flags.facePhoto2) before
// cut-out and upload. Refused never uploads; zoom uploads the square only after the tap;
// raffleCutout on shows one confirm (the cut-out of the square); flags off unchanged.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PhotoStep } from '../PhotoStep';

const m = vi.hoisted(() => ({
  upload: vi.fn(),
  report: vi.fn(),
  hasFace: vi.fn(),
  check: vi.fn(),
  frame: vi.fn(),
  cutout: vi.fn(),
  flags: { raffleCutout: false, facePhoto: false, facePhoto2: true },
}));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: m.upload }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: m.report }));
vi.mock('@/lib/featureFlags', () => ({ flags: m.flags }));
vi.mock('@/lib/facePhoto', async (orig) => ({ ...(await orig<typeof import('@/lib/facePhoto')>()), checkFacePhoto: m.check }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: m.frame }));
vi.mock('../cutout', () => ({ cutOutPerson: m.cutout, hasFace: m.hasFace }));

const chrome = { index: 0, total: 2, intro: null, night: null, onBack: vi.fn(), onBackToPick: vi.fn() };
const zoomed = new Blob(['z'], { type: 'image/jpeg' });
const ZOOM = { kind: 'zoom', square: { x: 0, y: 0, side: 300 }, width: 600, height: 800, blob: zoomed } as const;
beforeEach(() => {
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:u${++n}`);
  URL.revokeObjectURL = vi.fn();
  m.upload.mockResolvedValue('new.jpg');
  m.hasFace.mockResolvedValue(true);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  Object.assign(m.flags, { raffleCutout: false, facePhoto: false, facePhoto2: true });
});

const file = () => new File(['x'], 'a.png', { type: 'image/png' });
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
function setup(value = 'old.jpg') {
  const onChange = vi.fn();
  const view = render(<PhotoStep value={value} onChange={onChange} onContinue={() => {}} chrome={chrome} userId="u" name="Ana" />);
  const pick = async (f = file()) => { fireEvent.change(screen.getByTestId('photo-library'), { target: { files: [f] } }); await flush(); };
  return { onChange, pick, view };
}
const cont = () => screen.getByRole('button', { name: /Continue|Checking/ }) as HTMLButtonElement;

describe('raffle PhotoStep, facePhoto2 on', () => {
  it.each([false, true])('refused (cutout %s): no cut-out, no upload, old photo stays', async (cut) => {
    m.flags.raffleCutout = cut;
    m.frame.mockResolvedValue({ kind: 'refused', reason: 'far' });
    const { onChange, pick } = setup();
    await pick();
    expect(m.frame).toHaveBeenCalledWith(expect.any(File), { faces: 1 });
    expect(m.cutout).not.toHaveBeenCalled();
    expect(m.upload).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('face-refusal')).toBeTruthy();
    expect(m.check).not.toHaveBeenCalled();
  });

  it.each(['ok', 'unchecked'] as const)('%s: uploads the original as picked', async (kind) => {
    m.frame.mockResolvedValue({ kind });
    const f = file();
    const { onChange, pick } = setup();
    await pick(f);
    expect(m.upload).toHaveBeenCalledWith(f, 'avatars', expect.stringMatching(/\.png$/));
    expect(onChange).toHaveBeenCalledWith('new.jpg');
  });

  it('zoom: nothing uploads and Continue waits until "Use this photo"; then only the square goes up', async () => {
    m.frame.mockResolvedValue(ZOOM);
    const { onChange, pick } = setup();
    await pick();
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(m.upload).not.toHaveBeenCalled();
    // Spec 9: the zoom card stands alone; there is no Continue to tap until the zoom is used.
    expect(screen.queryByRole('button', { name: /Continue|Checking/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Use this photo' }));
    await flush();
    expect(m.upload).toHaveBeenCalledTimes(1);
    expect(m.upload.mock.calls[0][0]).toBe(zoomed);
    expect(onChange).toHaveBeenCalledWith('new.jpg');
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
  });

  it('zoom: a failed upload stays on the zoom step and can be tapped again', async () => {
    m.frame.mockResolvedValue(ZOOM);
    m.upload.mockRejectedValueOnce(new Error('net'));
    const { onChange, pick } = setup();
    await pick();
    fireEvent.click(screen.getByRole('button', { name: 'Use this photo' }));
    await flush();
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Use this photo' }));
    await flush();
    expect(onChange).toHaveBeenCalledWith('new.jpg');
  });

  it('zoom: "Choose another photo" drops the square and uploads nothing', async () => {
    m.frame.mockResolvedValue(ZOOM);
    const { pick } = setup();
    await pick();
    fireEvent.click(screen.getByRole('button', { name: 'Choose another photo' }));
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(m.upload).not.toHaveBeenCalled();
    expect(cont().disabled).toBe(false);
  });

  it('raffleCutout on + zoom: the cut-out of the zoomed square is the only confirm', async () => {
    m.flags.raffleCutout = true;
    m.frame.mockResolvedValue(ZOOM);
    m.cutout.mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
    const { onChange, pick } = setup();
    await pick();
    const sent = m.cutout.mock.calls[0][0] as File;
    expect(await sent.text()).toBe('z'); // the zoomed square, not the original
    expect(screen.getByTestId('photo-cutout-preview')).toBeTruthy();
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Use this photo' })).toHaveLength(1);
    expect(m.upload).not.toHaveBeenCalled();
    expect(cont().disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Use this photo' }));
    await flush();
    expect(m.upload).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('new.jpg');
  });

  it('raffleCutout on + zoom, cut-out returns nothing: ZoomConfirm instead, never uploaded unconfirmed', async () => {
    m.flags.raffleCutout = true;
    m.frame.mockResolvedValue(ZOOM);
    m.cutout.mockResolvedValue(null);
    const { pick } = setup();
    await pick();
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(m.upload).not.toHaveBeenCalled();
  });

  it('a refused new pick drops an earlier cut-out preview and frees Continue', async () => {
    m.flags.raffleCutout = true;
    m.frame.mockResolvedValueOnce({ kind: 'ok' }).mockResolvedValueOnce({ kind: 'refused', reason: 'far' });
    m.cutout.mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
    const { pick } = setup();
    await pick();
    expect(screen.getByTestId('photo-cutout-preview')).toBeTruthy();
    await pick();
    expect(screen.queryByTestId('photo-cutout-preview')).toBeNull();
    expect(m.upload).not.toHaveBeenCalled();
    expect(cont().disabled).toBe(false);
  });

  it('"Choose another photo" after a failed upload clears the error', async () => {
    m.frame.mockResolvedValue(ZOOM);
    m.upload.mockRejectedValueOnce(new Error('net'));
    const { pick } = setup();
    await pick();
    fireEvent.click(screen.getByRole('button', { name: 'Use this photo' }));
    await flush();
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Choose another photo' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('leaving mid-check ignores the answer', async () => {
    let done!: (v: unknown) => void;
    m.frame.mockReturnValue(new Promise((r) => { done = r; }));
    const { pick, view } = setup();
    await pick();
    view.unmount();
    await act(async () => { done({ kind: 'ok' }); });
    await flush();
    expect(m.upload).not.toHaveBeenCalled();
  });
});

describe('raffle PhotoStep, facePhoto2 on: matches specs 7-10 (brief s3b)', () => {
  it('spec 9: the zoom screen hides the step heading and Continue; both come back after the tap', async () => {
    m.frame.mockResolvedValue(ZOOM);
    const { pick } = setup();
    await pick();
    expect(screen.getByRole('heading', { name: 'Add a photo of you' }).className).toBe('sr-only');
    expect(screen.getByRole('heading', { name: 'We zoomed in on your face' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Continue/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Use this photo' }));
    await flush();
    expect(screen.getByRole('heading', { name: 'Add a photo of you' }).className).not.toBe('sr-only');
    expect(cont().disabled).toBe(false);
  });

  it('spec 7: 150px avatar, side-by-side buttons, no oval guide, text rgb(245,245,245)', () => {
    m.flags.raffleCutout = true;
    setup('');
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Choose from library' })).toBeTruthy();
    expect(screen.getByTestId('face-rule').parentElement?.style.color).toBe('rgb(245, 245, 245)');
    expect(document.querySelector('[style*="width: 150px"]')).toBeTruthy();
    expect(document.querySelector('[style*="width: 190px"]')).toBeNull();
  });
});

describe('flags off: unchanged', () => {
  it('facePhoto2 off: 190px avatar, the old heading and Continue stay', () => {
    m.flags.facePhoto2 = false;
    setup('');
    expect(document.querySelector('[style*="width: 190px"]')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Add a photo of you' }).className).not.toBe('sr-only');
    expect(cont()).toBeTruthy();
  });

  it.each([false, true])('facePhoto2 off (facePhoto %s): never frames', async (one) => {
    m.flags.facePhoto2 = false;
    m.flags.facePhoto = one;
    m.check.mockResolvedValue('ok');
    const { onChange, pick } = setup();
    await pick();
    expect(m.frame).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith('new.jpg');
  });
});
