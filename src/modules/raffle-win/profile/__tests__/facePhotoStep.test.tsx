// @vitest-environment jsdom
// face-photo s7 + face-photo2-s3: the raffle winner photo step frames the photo before cut-out and upload.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { frameWords } from '@/components/profile/FacePhotoParts';
import { PhotoStep } from '../PhotoStep';

const m = vi.hoisted(() => ({
  upload: vi.fn(),
  report: vi.fn(),
  frame: vi.fn(),
  cutout: vi.fn(),
  flags: { raffleCutout: false },
}));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: m.upload }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: m.report }));
vi.mock('@/lib/featureFlags', () => ({ flags: m.flags }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: m.frame }));
vi.mock('../cutout', () => ({ cutOutPerson: m.cutout }));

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
  Object.assign(m.flags, { raffleCutout: false });
});

const refused = (reason: string) => ({ kind: 'refused', reason });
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

describe('PhotoStep face check', () => {
  it('shows the rule then the examples, above the buttons', () => {
    setup('');
    const rule = screen.getByTestId('face-rule');
    const eg = screen.getByTestId('face-examples');
    const btn = screen.getByRole('button', { name: 'Take a photo' });
    expect(rule.compareDocumentPosition(eg) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(eg.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    ['none', frameWords('none', false)],
    ['many', frameWords('many', false)],
    ['far', frameWords('far', false)],
    ['cut', frameWords('cut', false)],
  ] as const)('%s: refused, old photo kept, no cut-out, nothing uploaded', async (verdict, words) => {
    m.flags.raffleCutout = true;
    m.frame.mockResolvedValue({ kind: 'refused', reason: verdict });
    const f = file();
    const { onChange, pick } = setup();
    pick(f);
    const box = await screen.findByTestId('face-refusal');
    expect(box.textContent).toBe(words);
    expect(m.frame).toHaveBeenCalledWith(f, { faces: 1 });
    expect(m.cutout).not.toHaveBeenCalled();
    expect(m.upload).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(box.querySelector('img')?.getAttribute('src')).toBe('blob:u1');
    expect(screen.queryByTestId('face-help')).toBeNull();
    expect((screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByTestId('face-examples')).toBeNull(); // spec: a saved photo drops the examples
  });

  it('second refusal shows the help link; next check removes the box and revokes its URL', async () => {
    m.frame.mockResolvedValueOnce(refused('many')).mockResolvedValueOnce(refused('none'));
    const { pick } = setup();
    pick();
    await screen.findByTestId('face-refusal');
    pick(file('b.jpg'), 'photo-camera');
    await screen.findByTestId('face-help');
    expect(revoked).toContain('blob:u1');
    const d = deferred<unknown>();
    m.frame.mockReturnValueOnce(d.promise);
    pick(file('c.jpg'));
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    expect(revoked).toContain('blob:u2');
    await act(async () => { d.resolve({ kind: 'ok' }); });
  });

  it.each(['ok', 'unchecked'])('%s uploads the original; a step with a photo shows no examples', async (verdict) => {
    m.frame.mockResolvedValue({ kind: verdict });
    m.upload.mockResolvedValue('new.jpg');
    const { onChange, pick } = setup();
    pick();
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('new.jpg'));
    expect(m.upload).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByTestId('face-examples')).toBeNull());
    expect(screen.queryByTestId('face-refusal')).toBeNull();
  });

  it('ok with the cut-out flag runs the cut-out after the check', async () => {
    m.flags.raffleCutout = true;
    m.frame.mockResolvedValue({ kind: 'ok' });
    m.cutout.mockResolvedValue(new Blob(['p'], { type: 'image/png' }));
    const { pick } = setup();
    pick();
    await screen.findByTestId('photo-cutout-preview');
    expect(m.frame.mock.invocationCallOrder[0]).toBeLessThan(m.cutout.mock.invocationCallOrder[0]);
    expect(m.upload).not.toHaveBeenCalled();
  });

  it('while checking: buttons and Continue disabled, Continue says it is checking', async () => {
    const d = deferred<unknown>();
    m.frame.mockReturnValue(d.promise);
    const { pick } = setup();
    pick();
    const cont = await screen.findByRole('button', { name: 'Checking your photo…' });
    expect((cont as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Retake photo' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Choose another' }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { d.resolve(refused('many')); });
    expect((screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('a double pick starts one check and one upload', async () => {
    const d = deferred<unknown>();
    m.frame.mockReturnValue(d.promise);
    m.upload.mockResolvedValue('new.jpg');
    const { pick } = setup();
    pick();
    pick(file('b.jpg'), 'photo-camera');
    await act(async () => { d.resolve({ kind: 'ok' }); });
    await waitFor(() => expect(m.upload).toHaveBeenCalledTimes(1));
    expect(m.frame).toHaveBeenCalledTimes(1);
  });

  it('leaving during the check uploads nothing and revokes URLs', async () => {
    m.frame.mockResolvedValueOnce(refused('many'));
    const { onChange, pick, view } = setup();
    pick();
    await screen.findByTestId('face-refusal');
    const d = deferred<unknown>();
    m.frame.mockReturnValueOnce(d.promise);
    pick(file('b.jpg'));
    view.unmount();
    await act(async () => { d.resolve({ kind: 'ok' }); });
    expect(m.upload).not.toHaveBeenCalled();
    expect(m.cutout).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(created.every((u) => revoked.includes(u))).toBe(true);
  });

  it('unmount revokes a refused photo URL', async () => {
    m.frame.mockResolvedValue(refused('none'));
    const { pick, view } = setup();
    pick();
    await screen.findByTestId('face-refusal');
    view.unmount();
    expect(revoked).toEqual(['blob:u1']);
  });

  it('upload failure keeps today’s words and retry', async () => {
    m.frame.mockResolvedValue({ kind: 'ok' });
    m.upload.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('new.jpg');
    const { onChange, pick } = setup();
    pick();
    const alert = await screen.findByRole('alert');
    expect(alert.className).toContain('text-[#ff5470]');
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    pick();
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('new.jpg'));
    expect(m.frame).toHaveBeenCalledTimes(2);
  });
});
