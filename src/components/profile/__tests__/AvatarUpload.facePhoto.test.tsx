// @vitest-environment jsdom
/**
 * Brief face-photo-s2: AvatarUpload checks the photo before the upload. The help
 * link from the 2nd refusal, the checking state, unmount mid-check, re-pick.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameResult } from '@/lib/faceFrame';

const h = vi.hoisted(() => ({
  frame: vi.fn(),
  upload: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: h.upload }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));

import { AvatarUpload } from '../AvatarUpload';

const file = () => new File(['x'], 'me.jpg', { type: 'image/jpeg' });
const pick = (f: File = file()) => {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [f] } });
  return input;
};
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

beforeEach(() => {
  h.frame.mockReset();
  h.upload.mockReset().mockResolvedValue('https://cdn.example/new.jpg');
  h.toast.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:refused');
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

const ok = { kind: 'ok' } as FrameResult;
const refused = { kind: 'refused', reason: 'none' } as FrameResult;

describe('photo check behaviour', () => {
  it('second refusal shows the WhatsApp help link with no personal data', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'many' });
    render(<AvatarUpload value={null} name="Ana" userId="u1" onChange={vi.fn()} />);
    pick(); await flush();
    expect(screen.queryByTestId('face-help')).toBeNull();
    pick(); await flush();
    const link = screen.getByTestId('face-help') as HTMLAnchorElement;
    expect(link.textContent).toBe('Think this is wrong?\u00a0Message us');
    expect(link.target).toBe('_blank');
    const text = decodeURIComponent(link.href.split('text=')[1]);
    expect(text).toBe('Hi! My photo was refused on Bachata Calendar and I think that is wrong.');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:refused');
  });

  it('while checking: button reads Checking your photo..., disabled, plain disc; a 2nd pick cannot start', async () => {
    let done!: (v: FrameResult) => void;
    h.frame.mockReturnValue(new Promise<FrameResult>((r) => { done = r; }));
    render(<AvatarUpload value={null} userId="u1" onChange={vi.fn()} />);
    pick();
    await flush();
    const btn = screen.getByRole('button');
    expect(btn.textContent).toBe('Checking your photo\u2026');
    expect(btn.querySelector('svg')).toBeNull();
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('avatar-upload-checking')).toBeTruthy();
    expect(screen.queryByTestId('avatar-upload-empty')).toBeNull();
    pick();
    expect(h.frame).toHaveBeenCalledTimes(1);
    await act(async () => { done(ok); });
    await flush();
    expect(screen.getByRole('button').textContent).toBe('Upload Photo');
  });

  it('unmount during the check uploads nothing, no onChange, no toast, busy released', async () => {
    let done!: (v: FrameResult) => void;
    h.frame.mockReturnValue(new Promise<FrameResult>((r) => { done = r; }));
    const onChange = vi.fn();
    const onBusy = vi.fn();
    const { unmount } = render(<AvatarUpload value={null} userId="u1" onChange={onChange} onBusyChange={onBusy} />);
    pick();
    await flush();
    unmount();
    await act(async () => { done(ok); });
    await flush();
    expect(h.upload).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(h.toast).not.toHaveBeenCalled();
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
  });

  it('the same file picked twice is checked twice (input value reset on each pick)', async () => {
    h.frame.mockResolvedValue(refused);
    render(<AvatarUpload value={null} userId="u1" onChange={vi.fn()} />);
    // jsdom always reports value '' for a file input, so spy on the setter itself.
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
    const setValue = vi.fn();
    Object.defineProperty(input, 'value', { configurable: true, get: () => desc.get!.call(input), set: (v: string) => { setValue(v); desc.set!.call(input, v); } });
    const f = file();
    pick(f);
    await flush();
    expect(setValue).toHaveBeenCalledWith('');
    pick(f);
    await flush();
    expect(setValue).toHaveBeenCalledTimes(2);
    expect(h.frame).toHaveBeenCalledTimes(2);
  });

  it('unmount during the UPLOAD (check passed) still hands the photo to onChange, busy released once', async () => {
    h.frame.mockResolvedValue(ok);
    let up!: (v: string) => void;
    h.upload.mockReturnValue(new Promise<string>((r) => { up = r; }));
    const onChange = vi.fn();
    const onBusy = vi.fn();
    const { unmount } = render(<AvatarUpload value={null} userId="u1" onChange={onChange} onBusyChange={onBusy} />);
    pick();
    await flush();
    expect(h.upload).toHaveBeenCalledTimes(1);
    unmount();
    await act(async () => { up('https://cdn.example/late.jpg'); });
    await flush();
    expect(onChange).toHaveBeenCalledWith('https://cdn.example/late.jpg');
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
  });

  it.each([
    ['the check throws', () => { h.frame.mockRejectedValue(new Error('model')); }],
    ['the upload throws', () => { h.frame.mockResolvedValue(ok); h.upload.mockRejectedValue(new Error('boom')); }],
  ])('busy is released when %s', async (_n, arrange) => {
    arrange();
    const onBusy = vi.fn();
    render(<AvatarUpload value={null} userId="u1" onChange={vi.fn()} onBusyChange={onBusy} />);
    pick(); await flush();
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
    const btn = screen.getByRole('button') as HTMLButtonElement;
    expect(btn.textContent).toBe('Upload Photo');
    expect(btn.disabled).toBe(false);
    expect((document.querySelector('input[type="file"]') as HTMLInputElement).disabled).toBe(false);
  });

  it('the refused photo object URL is revoked on unmount', async () => {
    h.frame.mockResolvedValue(refused);
    const { unmount } = render(<AvatarUpload value={null} userId="u1" onChange={vi.fn()} />);
    pick(); await flush();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:refused');
  });

  it('spec styles: empty disc idle and checking, Upload button, checking button, Remove button', async () => {
    let done!: (v: FrameResult) => void;
    h.frame.mockReturnValue(new Promise<FrameResult>((r) => { done = r; }));
    const { rerender } = render(<AvatarUpload value={null} name="Ana" userId="u1" onChange={vi.fn()} />);
    const disc = (id: string) => screen.getByTestId(id).style;
    expect(disc('avatar-upload-empty').background).toBe('rgba(136, 136, 136, 0.267)');
    expect(disc('avatar-upload-empty').width).toBe('88px');
    expect(screen.getByTestId('avatar-upload-empty').textContent).toBe('');
    const btn = () => screen.getByRole('button', { name: /Upload Photo|Checking/ }) as HTMLButtonElement;
    expect(btn().style.fontWeight).toBe('400');
    expect(btn().style.height).toBe('48px');
    expect(btn().style.padding).toBe('0px 16px');
    expect(btn().parentElement!.getAttribute('aria-live')).toBe('polite');
    pick(); await flush();
    expect(disc('avatar-upload-checking').background).toBe('rgba(136, 136, 136, 0.267)');
    expect(btn().disabled).toBe(true);
    expect(btn().style.opacity).toBe('1');
    expect(btn().style.fontWeight).toBe('400');
    await act(async () => { done(refused); });
    await flush();
    rerender(<AvatarUpload value="https://cdn.example/old.jpg" userId="u1" onChange={vi.fn()} />);
    const x = screen.getByLabelText('Remove photo') as HTMLButtonElement;
    expect([x.style.width, x.style.height, x.style.background, x.style.top, x.style.right])
      .toEqual(['26px', '26px', 'rgb(192, 54, 44)', '-6px', '-6px']);
  });

  it('removing the photo via the X clears the refusal box', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'far' });
    const onChange = vi.fn();
    render(<AvatarUpload value="https://cdn.example/old.jpg" userId="u1" onChange={onChange} />);
    pick(); await flush();
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Remove photo'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('upload error still toasts', async () => {
    h.frame.mockResolvedValue(ok);
    h.upload.mockRejectedValue(new Error('boom'));
    const onChange = vi.fn();
    render(<AvatarUpload value={null} userId="u1" onChange={onChange} />);
    pick(); await flush();
    expect(onChange).not.toHaveBeenCalled();
    expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Upload failed', variant: 'destructive' }));
  });
});
