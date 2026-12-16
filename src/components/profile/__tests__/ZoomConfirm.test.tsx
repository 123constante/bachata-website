// @vitest-environment jsdom
/**
 * Brief face-photo2-s1: the zoom-confirm block (specs 2, 9, 13, 17, 20, 25) and the
 * refusal words for the frame reasons (specs 3, 6, 21, 22).
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ZoomConfirm } from '../ZoomConfirm';
import { FaceRefusal, frameWords } from '../FacePhotoParts';

let n = 0;
const create = vi.fn(() => `blob:u${++n}`);
const revoke = vi.fn();
beforeEach(() => {
  n = 0;
  create.mockClear();
  revoke.mockClear();
  vi.stubGlobal('URL', Object.assign(Object.create(URL), { createObjectURL: create, revokeObjectURL: revoke }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const blob = (s: string) => new Blob([s], { type: 'image/jpeg' });
function show(p: Partial<React.ComponentProps<typeof ZoomConfirm>> = {}) {
  const onUse = vi.fn();
  const onChooseAnother = vi.fn();
  const props = { original: blob('o'), zoomed: blob('z'), faces: 1 as const, tone: 'dark' as const, onUse, onChooseAnother, ...p };
  const r = render(<ZoomConfirm {...props} />);
  return { ...r, props, onUse, onChooseAnother };
}
const use = () => screen.getByRole('button', { name: 'Use this photo' });
const other = () => screen.getByRole('button', { name: 'Choose another photo' });

describe('ZoomConfirm', () => {
  it.each([
    [1, 'We zoomed in on your face'],
    [2, 'We zoomed in on your faces'],
  ] as const)('faces %s: heading', (faces, text) => {
    show({ faces });
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(text);
    expect(screen.getByText('Your photo')).toBeTruthy();
    expect(screen.getByText('Your profile')).toBeTruthy();
  });

  it('shows the original and the zoom from their own object URLs, sized per spec', () => {
    show();
    const o = screen.getByTestId('zoom-original') as HTMLImageElement;
    const z = screen.getByTestId('zoom-zoomed') as HTMLImageElement;
    expect(o.getAttribute('src')).toBe('blob:u1');
    expect(z.getAttribute('src')).toBe('blob:u2');
    // specs 13/20: a 90x90 rounded square, filled; a portrait original never shows as a narrow strip
    expect(o.style).toMatchObject({ width: '90px', height: '90px', borderRadius: '10px', objectFit: 'cover' });
    expect(z.style).toMatchObject({ height: '150px', borderRadius: '50%', objectFit: 'cover' });
    expect(screen.getByText('→')).toBeTruthy();
  });

  it.each([
    ['dark', 'rgb(245, 245, 245)', 'rgb(17, 17, 17)'],
    ['light', 'rgb(23, 20, 26)', 'rgb(255, 255, 255)'],
  ] as const)('%s tone colours', (tone, ink, onInk) => {
    show({ tone });
    expect(screen.getByTestId('zoom-confirm').style.color).toBe(ink);
    expect(use().style).toMatchObject({ background: ink, color: onInk, height: '48px', borderRadius: '8px', fontSize: '15px', fontWeight: '700' });
    expect(other().style).toMatchObject({ color: ink, border: '1px solid rgb(119, 119, 119)', height: '48px', fontWeight: '400' });
  });

  it('buttons call back; busy disables both', () => {
    const { onUse, onChooseAnother, rerender, props } = show();
    fireEvent.click(use());
    fireEvent.click(other());
    expect(onUse).toHaveBeenCalledTimes(1);
    expect(onChooseAnother).toHaveBeenCalledTimes(1);
    rerender(<ZoomConfirm {...props} busy />);
    expect((use() as HTMLButtonElement).disabled).toBe(true);
    expect((other() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(use());
    expect(onUse).toHaveBeenCalledTimes(1);
  });

  it('revokes a URL when its blob changes and both on unmount', () => {
    const { rerender, unmount, props } = show();
    rerender(<ZoomConfirm {...props} zoomed={blob('z2')} />);
    expect(revoke.mock.calls.map((c) => c[0])).toEqual(['blob:u2']);
    expect((screen.getByTestId('zoom-zoomed') as HTMLImageElement).getAttribute('src')).toBe('blob:u3');
    unmount();
    expect(revoke.mock.calls.map((c) => c[0]).sort()).toEqual(['blob:u1', 'blob:u2', 'blob:u3']);
  });
});

describe('frameWords and FaceRefusal words', () => {
  it.each([
    ['none', true, 'We can’t see a real face. Choose a clear photo of you.'],
    ['many', true, 'We found more than one person. Choose a photo of just you.'],
    ['cut', true, 'Your whole face isn’t in the picture. Drag to fit your face in, or choose another photo.'],
    ['cut', false, 'Your whole face isn’t in the picture. Choose another photo.'],
    ['far', false, 'You’re too far away. Choose a closer photo.'],
    ['one-small', false, 'One face is too small. Choose a closer photo of you both.'],
    ['too-many', false, 'Only the two of you, please. Choose another photo.'],
  ] as const)('%s (canZoom %s)', (reason, canZoom, text) => {
    expect(frameWords(reason, canZoom)).toBe(text);
  });

  it('words replaces the verdict text; without it the old words stay', () => {
    const base = { verdict: 'none', photoUrl: null, canZoom: false, tone: 'dark', showHelp: false } as const;
    const { rerender } = render(<FaceRefusal {...base} />);
    expect(screen.getByTestId('face-refusal').textContent).toBe('We can’t see your face. Choose a clear photo of just you.');
    rerender(<FaceRefusal {...base} words={frameWords('far', false)} />);
    expect(screen.getByTestId('face-refusal').textContent).toBe('You’re too far away. Choose a closer photo.');
  });
});
