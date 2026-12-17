// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  flags: { facePhoto: false, facePhoto2: true },
  frame: vi.fn(),
  upload: vi.fn(),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'facePhoto' || k === 'facePhoto2' ? h.flags[k] : Reflect.get(t, k)) }) };
});
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: h.upload }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { AvatarUpload } from '../AvatarUpload';

const file = () => new File(['x'], 'me.png', { type: 'image/png' });
const input = () => document.querySelector('input[type="file"]') as HTMLInputElement;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const mount = (p: Partial<React.ComponentProps<typeof AvatarUpload>> = {}) => {
  const onChange = vi.fn();
  render(<AvatarUpload circle userId="u1" onChange={onChange} {...p} />);
  return onChange;
};

beforeEach(() => {
  h.flags.facePhoto = false;
  h.flags.facePhoto2 = true;
  h.frame.mockReset();
  h.upload.mockReset().mockResolvedValue('https://cdn/new.jpg');
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

describe('AvatarUpload circle', () => {
  it('is only the circle: Tap to add, a named picker, no button, hint, rule or examples', () => {
    mount();
    expect(screen.getByText('Tap to add')).toBeTruthy();
    expect(input().getAttribute('aria-label')).toBe('Add your photo');
    expect(screen.queryByText('Upload Photo')).toBeNull();
    expect(screen.queryByText(/Recommended/)).toBeNull();
  });

  it('shows the photo with Remove; tapping the circle picks another', () => {
    const onChange = mount({ value: 'https://cdn/old.jpg' });
    expect(screen.getByTestId('avatar-upload-photo').querySelector('img')?.getAttribute('src')).toBe('https://cdn/old.jpg');
    expect(input().getAttribute('aria-label')).toBe('Change your photo');
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('says Checking while framing and Uploading while sending, then hands over the url', async () => {
    let release!: (v: { kind: 'ok' }) => void;
    h.frame.mockReturnValue(new Promise((r) => { release = r; }));
    let done!: (u: string) => void;
    h.upload.mockReturnValue(new Promise((r) => { done = r; }));
    const onChange = mount();
    fireEvent.change(input(), { target: { files: [file()] } });
    await flush();
    expect(screen.getByText(/Checking your photo/)).toBeTruthy();
    await act(async () => { release({ kind: 'ok' }); });
    expect(screen.getByText('Uploading...')).toBeTruthy();
    await act(async () => { done('https://cdn/new.jpg'); });
    expect(onChange).toHaveBeenCalledWith('https://cdn/new.jpg');
  });

  it('a refusal shows under the circle and nothing uploads', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'none' });
    const onChange = mount();
    fireEvent.change(input(), { target: { files: [file()] } });
    await flush();
    expect(onChange).not.toHaveBeenCalled();
    expect(h.upload).not.toHaveBeenCalled();
    expect(screen.getByTestId('face-photo-block').children.length).toBeGreaterThan(1);
  });

  it('the zoom step offers Choose another, which reopens the picker', async () => {
    h.frame.mockResolvedValue({ kind: 'zoom', blob: new Blob(['z'], { type: 'image/jpeg' }) });
    mount();
    fireEvent.change(input(), { target: { files: [file()] } });
    await flush();
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Choose another photo' }));
    expect(click).toHaveBeenCalled();
    expect(input()).toBeTruthy();
    click.mockRestore();
  });

  it('works the same with both flags off (plain handler)', async () => {
    h.flags.facePhoto2 = false;
    const onChange = mount();
    fireEvent.change(input(), { target: { files: [file()] } });
    await flush();
    expect(onChange).toHaveBeenCalledWith('https://cdn/new.jpg');
  });
});
