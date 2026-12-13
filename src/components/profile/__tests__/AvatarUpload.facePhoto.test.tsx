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
vi.mock('@/lib/facePhoto', async (orig) => ({ ...(await orig<typeof import('@/lib/facePhoto')>()), checkFacePhoto: h.check }));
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

  // Byte-for-byte the DOM of origin/main's AvatarUpload (snapshot taken by rendering main's file).
  it('renders the same DOM as main, with and without a photo', () => {
    h.flags.facePhoto = false;
    const empty = render(<AvatarUpload value={null} name="Ana" userId="u1" onChange={vi.fn()} />);
    expect(empty.container.innerHTML).toMatchInlineSnapshot(`"<div class="flex items-center gap-6"><div class="relative group"><span aria-hidden="true" data-face="initial" data-testid="avatar-upload-empty" style="width: 88px; height: 88px; border-radius: 50%; flex: 0 0 auto; display: flex; align-items: center; justify-content: center; background: var(--da-avatar, hsl(var(--muted-foreground))); color: var(--da-text, hsl(var(--background))); font-weight: 800; font-size: 37px; line-height: 1;">A</span></div><div class="flex-1 space-y-2"><div class="flex items-center gap-3"><button class="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:size-4 [&amp;_svg]:shrink-0 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 relative min-h-[44px] overflow-hidden" type="button"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-upload w-4 h-4 mr-2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" x2="12" y1="3" y2="15"></line></svg>Upload Photo<input type="file" class="absolute inset-0 opacity-0 cursor-pointer" accept="image/jpeg,image/png,image/webp,image/gif,image/avif"></button></div><p class="text-[10px] text-muted-foreground">Recommended: Square JPG or PNG, max 2MB.</p></div></div>"`);
    cleanup();
    const withPhoto = render(<AvatarUpload value="https://cdn.example/old.jpg" userId="u1" onChange={vi.fn()} />);
    expect(withPhoto.container.innerHTML).toMatchInlineSnapshot(`"<div class="flex items-center gap-6"><div class="relative group"><img src="https://cdn.example/old.jpg" alt="" width="88" height="88" loading="eager" data-face="photo" data-testid="avatar-upload-photo" style="width: 88px; height: 88px; border-radius: 50%; flex: 0 0 auto; object-fit: cover;"><button type="button" aria-label="Remove photo" class="absolute -top-2 -right-2 p-1.5 bg-destructive text-destructive-foreground rounded-full hover:bg-destructive/90 transition-colors"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x w-3 h-3"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div><div class="flex-1 space-y-2"><div class="flex items-center gap-3"><button class="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:size-4 [&amp;_svg]:shrink-0 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 relative min-h-[44px] overflow-hidden" type="button"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-upload w-4 h-4 mr-2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" x2="12" y1="3" y2="15"></line></svg>Upload Photo<input type="file" class="absolute inset-0 opacity-0 cursor-pointer" accept="image/jpeg,image/png,image/webp,image/gif,image/avif"></button></div><p class="text-[10px] text-muted-foreground">Recommended: Square JPG or PNG, max 2MB.</p></div></div>"`);
  });
});

const ROWS: Array<{ verdict: FaceVerdict; uploads: boolean; words: string | null }> = [
  { verdict: 'ok', uploads: true, words: null },
  { verdict: 'unchecked', uploads: true, words: null },
  { verdict: 'none', uploads: false, words: 'We can\u2019t see your face. Choose a clear photo of just you.' },
  { verdict: 'many', uploads: false, words: 'We found more than one person. Choose a photo of just you.' },
  { verdict: 'small', uploads: false, words: 'Your face is too small. Choose a closer photo.' },
  { verdict: 'cut', uploads: false, words: 'Your whole face isn\u2019t in the picture. Choose another photo.' },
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
    expect(btn.textContent).toBe('Checking your photo\u2026');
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

  it('the same file picked twice is checked twice (input value reset on each pick)', async () => {
    h.check.mockResolvedValue('none');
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
    expect(h.check).toHaveBeenCalledTimes(2);
  });

  it('unmount during the UPLOAD (check passed) still hands the photo to onChange, busy released once', async () => {
    h.check.mockResolvedValue('ok');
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
    ['the check throws', () => { h.check.mockRejectedValue(new Error('model')); }],
    ['the upload throws', () => { h.check.mockResolvedValue('ok'); h.upload.mockRejectedValue(new Error('boom')); }],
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
    h.check.mockResolvedValue('none');
    const { unmount } = render(<AvatarUpload value={null} userId="u1" onChange={vi.fn()} />);
    pick(); await flush();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:refused');
  });

  it.each([
    ['dark', 'rgb(255, 255, 255)', 'rgb(255, 122, 107)'],
    ['light', 'rgb(20, 22, 26)', 'rgb(179, 38, 30)'],
  ])('%s tone: refusal words colour follows the inherited text colour', async (_t, text, words) => {
    h.check.mockResolvedValue('small');
    render(<div style={{ color: text }}><AvatarUpload value={null} userId="u1" onChange={vi.fn()} /></div>);
    pick(); await flush();
    expect((screen.getByRole('alert').querySelector('p') as HTMLElement).style.color).toBe(words);
  });

  it('spec styles: no-photo disc idle and checking, Upload button, checking button, Remove button', async () => {
    let done!: (v: FaceVerdict) => void;
    h.check.mockReturnValue(new Promise<FaceVerdict>((r) => { done = r; }));
    const { rerender } = render(<AvatarUpload value={null} name="Ana" userId="u1" onChange={vi.fn()} />);
    const disc = (id: string) => screen.getByTestId(id).style;
    expect(disc('avatar-upload-empty').background).toBe('rgb(33, 33, 33)');
    expect(disc('avatar-upload-empty').width).toBe('88px');
    expect(screen.getByTestId('avatar-upload-empty').textContent).toBe('');
    const btn = () => screen.getByRole('button', { name: /Upload Photo|Checking/ }) as HTMLButtonElement;
    expect(btn().style.fontWeight).toBe('400');
    expect(btn().style.height).toBe('44px');
    expect(btn().style.padding).toBe('0px 16px');
    expect(btn().parentElement!.getAttribute('aria-live')).toBe('polite');
    pick(); await flush();
    expect(disc('avatar-upload-checking').background).toBe('rgb(33, 33, 33)');
    expect(btn().disabled).toBe(true);
    expect(btn().style.opacity).toBe('1');
    expect(btn().style.fontWeight).toBe('400');
    await act(async () => { done('none'); });
    await flush();
    rerender(<AvatarUpload value="https://cdn.example/old.jpg" userId="u1" onChange={vi.fn()} />);
    const x = screen.getByLabelText('Remove photo') as HTMLButtonElement;
    expect([x.style.width, x.style.height, x.style.background, x.style.top, x.style.right])
      .toEqual(['26px', '26px', 'rgb(192, 54, 44)', '-6px', '-6px']);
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
