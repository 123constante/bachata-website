// @vitest-environment jsdom
// face-photo s7: the raffle winner photo step checks the face (flags.facePhoto).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PhotoStep } from '../PhotoStep';

const m = vi.hoisted(() => ({
  upload: vi.fn(),
  report: vi.fn(),
  hasFace: vi.fn(),
  check: vi.fn(),
  cutout: vi.fn(),
  flags: { raffleCutout: false, raffleWinnerRules: true, facePhoto: true },
}));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: m.upload }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: m.report }));
vi.mock('@/lib/featureFlags', () => ({ flags: m.flags }));
vi.mock('@/lib/facePhoto', async (orig) => ({ ...(await orig<typeof import('@/lib/facePhoto')>()), checkFacePhoto: m.check }));
vi.mock('../cutout', () => ({ cutOutPerson: m.cutout, hasFace: m.hasFace }));

const chrome = { index: 0, total: 2, intro: null, night: null, onBack: vi.fn(), onBackToPick: vi.fn() };
const created: string[] = [];
const revoked: string[] = [];
beforeEach(() => {
  let n = 0;
  URL.createObjectURL = vi.fn(() => { const u = `blob:u${++n}`; created.push(u); return u; });
  URL.revokeObjectURL = vi.fn((u: string) => { revoked.push(u); });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  created.length = 0;
  revoked.length = 0;
  Object.assign(m.flags, { raffleCutout: false, raffleWinnerRules: true, facePhoto: true });
});

const file = (name = 'a.jpg') => new File(['x'], name, { type: 'image/jpeg' });
const setup = (value = 'old.jpg') => {
  const onChange = vi.fn();
  const view = render(<PhotoStep value={value} onChange={onChange} onContinue={() => {}} chrome={chrome} userId="u" name="Ana" />);
  const pick = (f = file(), id = 'photo-library') => fireEvent.change(screen.getByTestId(id), { target: { files: [f] } });
  return { onChange, pick, view };
};
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
};

describe('PhotoStep face check (flag on)', () => {
  it('shows the rule then the examples, above the buttons', () => {
    setup('');
    const rule = screen.getByTestId('face-rule');
    const eg = screen.getByTestId('face-examples');
    const btn = screen.getByRole('button', { name: 'Take a photo' });
    expect(rule.compareDocumentPosition(eg) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(eg.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    ['none', 'We can’t see your face. Choose a clear photo of just you.'],
    ['many', 'We found more than one person. Choose a photo of just you.'],
    ['small', 'Your face is too small. Choose a closer photo.'],
    ['cut', 'Your whole face isn’t in the picture. Choose another photo.'],
  ])('%s: refused, old photo kept, no cut-out, nothing uploaded', async (verdict, words) => {
    m.flags.raffleCutout = true;
    m.check.mockResolvedValue(verdict);
    const f = file();
    const { onChange, pick } = setup();
    pick(f);
    const box = await screen.findByTestId('face-refusal');
    expect(box.textContent).toBe(words);
    expect(m.check).toHaveBeenCalledWith(f);
    expect(m.cutout).not.toHaveBeenCalled();
    expect(m.upload).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(m.hasFace).not.toHaveBeenCalled();
    expect(box.querySelector('img')?.getAttribute('src')).toBe('blob:u1');
    expect(screen.queryByTestId('face-help')).toBeNull();
    expect((screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByTestId('face-examples')).toBeTruthy();
  });

  it('second refusal shows the help link; next check removes the box and revokes its URL', async () => {
    m.check.mockResolvedValueOnce('many').mockResolvedValueOnce('none');
    const { pick } = setup();
    pick();
    await screen.findByTestId('face-refusal');
    pick(file('b.jpg'), 'photo-camera');
    await screen.findByTestId('face-help');
    expect(revoked).toContain('blob:u1');
    const d = deferred<string>();
    m.check.mockReturnValueOnce(d.promise);
    pick(file('c.jpg'));
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    expect(revoked).toContain('blob:u2');
    await act(async () => { d.resolve('ok'); });
  });

  it.each(['ok', 'unchecked'])('%s uploads the original and hides the examples', async (verdict) => {
    m.check.mockResolvedValue(verdict);
    m.upload.mockResolvedValue('new.jpg');
    const { onChange, pick } = setup();
    pick();
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('new.jpg'));
    expect(m.upload).toHaveBeenCalledTimes(1);
    expect(m.hasFace).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByTestId('face-examples')).toBeNull());
    expect(screen.queryByTestId('face-refusal')).toBeNull();
  });

  it('ok with the cut-out flag runs the cut-out after the check', async () => {
    m.flags.raffleCutout = true;
    m.check.mockResolvedValue('ok');
    m.cutout.mockResolvedValue(new Blob(['p'], { type: 'image/png' }));
    const { pick } = setup();
    pick();
    await screen.findByTestId('photo-cutout-preview');
    expect(m.check.mock.invocationCallOrder[0]).toBeLessThan(m.cutout.mock.invocationCallOrder[0]);
    expect(m.upload).not.toHaveBeenCalled();
  });

  it('while checking: buttons and Continue disabled, Continue says it is checking', async () => {
    const d = deferred<string>();
    m.check.mockReturnValue(d.promise);
    const { pick } = setup();
    pick();
    const cont = await screen.findByRole('button', { name: 'Checking your photo…' });
    expect((cont as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Retake photo' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Choose another' }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { d.resolve('many'); });
    expect((screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('a double pick starts one check and one upload', async () => {
    const d = deferred<string>();
    m.check.mockReturnValue(d.promise);
    m.upload.mockResolvedValue('new.jpg');
    const { pick } = setup();
    pick();
    pick(file('b.jpg'), 'photo-camera');
    await act(async () => { d.resolve('ok'); });
    await waitFor(() => expect(m.upload).toHaveBeenCalledTimes(1));
    expect(m.check).toHaveBeenCalledTimes(1);
  });

  it('leaving during the check uploads nothing and revokes URLs', async () => {
    m.check.mockResolvedValueOnce('many');
    const { onChange, pick, view } = setup();
    pick();
    await screen.findByTestId('face-refusal');
    const d = deferred<string>();
    m.check.mockReturnValueOnce(d.promise);
    pick(file('b.jpg'));
    view.unmount();
    await act(async () => { d.resolve('ok'); });
    expect(m.upload).not.toHaveBeenCalled();
    expect(m.cutout).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(created.every((u) => revoked.includes(u))).toBe(true);
  });

  it('unmount revokes a refused photo URL', async () => {
    m.check.mockResolvedValue('none');
    const { pick, view } = setup();
    pick();
    await screen.findByTestId('face-refusal');
    view.unmount();
    expect(revoked).toEqual(['blob:u1']);
  });

  it('upload failure keeps today’s words and retry', async () => {
    m.check.mockResolvedValue('ok');
    m.upload.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('new.jpg');
    const { onChange, pick } = setup();
    pick();
    const alert = await screen.findByRole('alert');
    expect(alert.className).toContain('text-[#ff5470]');
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    pick();
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('new.jpg'));
    expect(m.check).toHaveBeenCalledTimes(2);
  });
});

describe('PhotoStep flag off', () => {
  it('never calls the check, keeps hasFace and its words', async () => {
    m.flags.facePhoto = false;
    m.hasFace.mockResolvedValue(false);
    const { pick } = setup();
    expect(screen.queryByTestId('face-rule')).toBeNull();
    expect(screen.queryByTestId('face-examples')).toBeNull();
    pick();
    expect((await screen.findByRole('alert')).textContent).toBe('We could not see your face. Add a clear photo of your face.');
    expect(m.check).not.toHaveBeenCalled();
    expect(m.hasFace).toHaveBeenCalled();
    expect(m.upload).not.toHaveBeenCalled();
  });
  it('Continue keeps its word while busy', async () => {
    m.flags.facePhoto = false;
    m.hasFace.mockReturnValue(new Promise(() => {}));
    const { pick } = setup();
    pick();
    await waitFor(() => expect((screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement).disabled).toBe(true));
    expect(m.check).not.toHaveBeenCalled();
  });
});
