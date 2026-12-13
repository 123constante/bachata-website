// @vitest-environment jsdom
/**
 * Brief face-photo-s2: AvatarUpload runs the one-face check before the upload
 * when flags.facePhoto is on. Every verdict x upload/words/onChange, the help
 * link from the 2nd refusal, the checking state, unmount mid-check, re-pick.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FaceVerdict } from '@/lib/facePhoto';

const h = vi.hoisted(() => ({
  flags: { facePhoto: false },
  check: vi.fn(),
  upload: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'facePhoto' ? h.flags.facePhoto : Reflect.get(t, k)) }) };
});
vi.mock('@/lib/facePhoto', () => ({ checkFacePhoto: h.check }));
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
  h.flags.facePhoto = true;
  h.check.mockReset();
  h.upload.mockReset().mockResolvedValue('https://cdn.example/new.jpg');
  h.toast.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:refused');
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

describe('flag off', () => {
  it('shows no rule or examples and never checks', async () => {
    h.flags.facePhoto = false;
    const onChange = vi.fn();
    render(<AvatarUpload value={null} userId="u1" onChange={onChange} />);
    expect(screen.queryByTestId('face-rule')).toBeNull();
    expect(screen.queryByTestId('face-examples')).toBeNull();
    pick();
    await flush();
    expect(h.check).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith('https://cdn.example/new.jpg');
  });
});

const ROWS: Array<{ verdict: FaceVerdict; uploads: boolean; words: string | null }> = [
  { verdict: 'ok', uploads: true, words: null },
  { verdict: 'unchecked', uploads: true, words: null },
  { verdict: 'none', uploads: false, words: 'We can’t see your face. Choose a clear photo of just you.' },
  { verdict: 'many', uploads: false, words: 'We found more than one person. Choose a photo of just you.' },
  { verdict: 'small', uploads: false, words: 'Your face is too small. Choose a closer photo.' },
  { verdict: 'cut', uploads: false, words: 'Your whole face isn’t in the picture. Choose another photo.' },
];

describe.each(ROWS)('flag on, verdict $verdict', ({ verdict, uploads, words }) => {
  it(uploads ? 'uploads and calls onChange' : 'refuses: no upload, onChange untouched, no toast', async () => {
    h.check.mockResolvedValue(verdict);
    const onChange = vi.fn();
    const onBusy = vi.fn();
    render(<AvatarUpload value="https://cdn.example/old.jpg" userId="u1" onChange={onChange} onBusyChange={onBusy} />);
    expect(screen.getByTestId('face-rule').textContent).toBe('Just you. Your whole face, looking at the camera.');
    expect(screen.getByTestId('face-examples').textContent).toBe('YesNot a groupNot a view');
    pick();
    await flush();
    expect(h.check).toHaveBeenCalledTimes(1);
    expect(h.upload).toHaveBeenCalledTimes(uploads ? 1 : 0);
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
    if (uploads) {
      expect(onChange).toHaveBeenCalledWith('https://cdn.example/new.jpg');
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByTestId('face-examples')).toBeNull(); // accepted this visit
    } else {
      expect(onChange).not.toHaveBeenCalled();
      expect(h.toast).not.toHaveBeenCalled();
      expect(screen.getByRole('alert').textContent).toBe(words);
      expect(screen.getByRole('alert').querySelector('img')?.getAttribute('src')).toBe('blob:refused');
      expect(screen.queryByTestId('face-help')).toBeNull();
      expect(screen.getByTestId('face-examples')).toBeTruthy();
    }
  });
});

describe('flag on, behaviour', () => {
  it('second refusal shows the WhatsApp help link with no personal data', async () => {
    h.check.mockResolvedValue('many');
    render(<AvatarUpload value={null} name="Ana" userId="u1" onChange={vi.fn()} />);
    pick(); await flush();
    expect(screen.queryByTestId('face-help')).toBeNull();
    pick(); await flush();
    const link = screen.getByTestId('face-help') as HTMLAnchorElement;
    expect(link.textContent).toBe('Think this is wrong? Message us');
    expect(link.target).toBe('_blank');
    const text = decodeURIComponent(link.href.split('text=')[1]);
    expect(text).toBe('Hi! My photo was refused on Bachata Calendar and I think that is wrong.');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:refused');
  });

  it('while checking: button reads Checking your photo..., disabled, plain disc; a 2nd pick cannot start', async () => {
    let done!: (v: FaceVerdict) => void;
    h.check.mockReturnValue(new Promise<FaceVerdict>((r) => { done = r; }));
    render(<AvatarUpload value={null} userId="u1" onChange={vi.fn()} />);
    pick();
    await flush();
    const btn = screen.getByRole('button');
    expect(btn.textContent).toBe('Checking your photo…');
    expect(btn.querySelector('svg')).toBeNull();
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('avatar-upload-checking')).toBeTruthy();
    expect(screen.queryByTestId('avatar-upload-empty')).toBeNull();
    pick();
    expect(h.check).toHaveBeenCalledTimes(1);
    await act(async () => { done('ok'); });
    await flush();
    expect(screen.getByRole('button').textContent).toBe('Upload Photo');
  });

  it('unmount during the check uploads nothing, no onChange, no toast, busy released', async () => {
    let done!: (v: FaceVerdict) => void;
    h.check.mockReturnValue(new Promise<FaceVerdict>((r) => { done = r; }));
    const onChange = vi.fn();
    const onBusy = vi.fn();
    const { unmount } = render(<AvatarUpload value={null} userId="u1" onChange={onChange} onBusyChange={onBusy} />);
    pick();
    await flush();
    unmount();
    await act(async () => { done('ok'); });
    await flush();
    expect(h.upload).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(h.toast).not.toHaveBeenCalled();
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
  });

  it('the same file picked twice is checked twice (input value reset)', async () => {
    h.check.mockResolvedValue('none');
    render(<AvatarUpload value={null} userId="u1" onChange={vi.fn()} />);
    const f = file();
    const input = pick(f);
    await flush();
    expect(input.value).toBe('');
    pick(f);
    await flush();
    expect(h.check).toHaveBeenCalledTimes(2);
  });

  it('removing the photo via the X clears the refusal box', async () => {
    h.check.mockResolvedValue('small');
    const onChange = vi.fn();
    render(<AvatarUpload value="https://cdn.example/old.jpg" userId="u1" onChange={onChange} />);
    pick(); await flush();
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Remove photo'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('upload error still toasts', async () => {
    h.check.mockResolvedValue('ok');
    h.upload.mockRejectedValue(new Error('boom'));
    const onChange = vi.fn();
    render(<AvatarUpload value={null} userId="u1" onChange={onChange} />);
    pick(); await flush();
    expect(onChange).not.toHaveBeenCalled();
    expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Upload failed', variant: 'destructive' }));
  });
});
