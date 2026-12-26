// @vitest-environment jsdom
/**
 * Brief face-photo2-s2: AvatarUpload frames the photo (frameFacePhoto) before the upload
 * when flags.facePhoto2 is on. ok/unchecked upload the file; zoom waits for "Use this
 * photo"; refused keeps the value; the couple tick after a "many" refusal with allowCouple.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameResult } from '@/lib/faceFrame';

const h = vi.hoisted(() => ({
  flags: { facePhoto: false, facePhoto2: false },
  check: vi.fn(),
  frame: vi.fn(),
  upload: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return {
    ...real,
    flags: new Proxy(real.flags, {
      get: (t, k) => (k === 'facePhoto' || k === 'facePhoto2' ? h.flags[k] : Reflect.get(t, k)),
    }),
  };
});
vi.mock('@/lib/facePhoto', async (orig) => ({ ...(await orig<typeof import('@/lib/facePhoto')>()), checkFacePhoto: h.check }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame }));
vi.mock('@/lib/uploadToR2', () => ({ uploadToR2: h.upload }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));

// Only for the other three photo steps in the last block (dancer sheet, raffle, organiser).
const OLD_FLAGGED = 'https://cdn.example/flagged.jpg';
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) } }),
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => ({
    data: fn === 'get_my_photo_flag_v1' ? { flagged: true } : fn === 'my_dancer_edit_v1' ? { profile_id: 'p1', avatar_url: OLD_FLAGGED } : {},
    error: null,
  }),
}));
vi.mock('@/modules/organiser/wizard/wizardCountries', () => ({ wizardCountries: () => Promise.resolve([]) }));

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AvatarUpload } from '../AvatarUpload';
import OldPhotoSheet from '../OldPhotoSheet';
import { PhotoStep } from '@/modules/raffle-win/profile/PhotoStep';
import { PersonScreens } from '@/modules/organiser/p3/onboarding/PersonFlow';
import { EMPTY_DRAFT } from '@/modules/organiser/p3/onboarding/personModel';

const OLD = 'https://cdn.example/old.jpg';
const NEW = 'https://cdn.example/new.jpg';
const file = () => new File(['x'], 'me.png', { type: 'image/png' });
const zoomed = new Blob(['z'], { type: 'image/jpeg' });
const pick = (f: File = file()) => {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [f] } });
};
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const result = (r: FrameResult) => h.frame.mockResolvedValue(r);
const useBtn = () => screen.getByRole('button', { name: 'Use this photo' });
const otherBtn = () => screen.getByRole('button', { name: 'Choose another photo' });

function mount(p: Partial<React.ComponentProps<typeof AvatarUpload>> = {}) {
  const onChange = vi.fn();
  const onBusy = vi.fn();
  const r = render(<AvatarUpload value={OLD} userId="u1" onChange={onChange} onBusyChange={onBusy} {...p} />);
  return { ...r, onChange, onBusy };
}

beforeEach(() => {
  h.flags.facePhoto = false;
  h.flags.facePhoto2 = true;
  h.check.mockReset();
  h.frame.mockReset();
  h.upload.mockReset().mockResolvedValue(NEW);
  h.toast.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:refused');
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

describe('P580: a photo that went up raises no message', () => {
  it.each([
    ['no check', false, false],
    ['the one-face check', true, false],
    ['the frame check', false, true],
  ])('%s', async (_n, one, two) => {
    h.flags.facePhoto = one;
    h.flags.facePhoto2 = two;
    h.check.mockResolvedValue('ok');
    result({ kind: 'ok' });
    const { onChange } = mount();
    pick();
    await flush();
    expect(onChange).toHaveBeenCalledWith(NEW);
    expect(h.toast).not.toHaveBeenCalled();
  });
});

describe('switch off', () => {
  it.each([false, true])('facePhoto2 off (facePhoto %s): never frames, today\'s block', async (one) => {
    h.flags.facePhoto2 = false;
    h.flags.facePhoto = one;
    h.check.mockResolvedValue('ok');
    const { onChange } = mount({ allowCouple: true });
    if (one) expect(screen.getByTestId('face-rule').textContent).toBe('Just you. Your whole face, looking at the camera.');
    else expect(screen.queryByTestId('face-rule')).toBeNull();
    pick();
    await flush();
    expect(h.frame).not.toHaveBeenCalled();
    expect(h.check).toHaveBeenCalledTimes(one ? 1 : 0);
    expect(onChange).toHaveBeenCalledWith(NEW);
  });
});

describe('facePhoto2 on', () => {
  it('both switches on: facePhoto2 wins (new rule, four examples, frame not check)', async () => {
    h.flags.facePhoto = true;
    result({ kind: 'ok' });
    mount({ value: '' });
    expect(screen.getByTestId('face-rule').textContent).toBe('Just you. A close photo of your face.');
    expect(screen.getByTestId('face-examples').textContent).toBe('YesToo farNot a groupNot a drawing');
    pick();
    await flush();
    expect(h.check).not.toHaveBeenCalled();
    expect(h.frame).toHaveBeenCalledWith(expect.any(File), { faces: 1 });
  });

  it.each([{ kind: 'ok' }, { kind: 'unchecked' }] as const)('$kind uploads the file as picked', async (r) => {
    result(r);
    const { onChange, onBusy } = mount();
    const f = file();
    pick(f);
    await flush();
    expect(h.upload).toHaveBeenCalledWith(f, 'avatars', expect.stringMatching(/^u1-.*\.png$/));
    expect(onChange).toHaveBeenCalledWith(NEW);
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
    expect(screen.queryByTestId('face-examples')).toBeNull();
  });

  it('specs 11/12/14: the four examples only with no saved photo, back after Remove, kept on a refusal with none', async () => {
    const { onChange, rerender } = mount();
    expect(screen.queryByTestId('face-examples')).toBeNull(); // returning with a saved photo (spec 12)
    result({ kind: 'refused', reason: 'far' });
    pick();
    await flush();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByTestId('face-examples')).toBeNull(); // refused, old photo stays (spec 14)
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
    expect(onChange).toHaveBeenCalledWith('');
    rerender(<AvatarUpload value="" userId="u1" onChange={onChange} />);
    expect(screen.getByTestId('face-examples')).toBeTruthy(); // empty again (spec 11)
    result({ kind: 'refused', reason: 'none' });
    pick();
    await flush();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByTestId('face-examples')).toBeTruthy(); // refused with no photo (specs 19/21/22)
  });

  it('specs 11-22: Upload Photo is see-through with a #777 border', () => {
    mount({ value: '' });
    const btn = screen.getByRole('button', { name: /Upload Photo/ });
    expect(btn.style.backgroundColor).toBe('transparent');
    expect(btn.style.border).toBe('1px solid rgb(119, 119, 119)');
  });

  it('checking: the button reads Checking your photo…', async () => {
    h.frame.mockReturnValue(new Promise(() => {}));
    mount();
    pick();
    await flush();
    expect(screen.getAllByRole('button').find((b) => b.textContent === 'Checking your photo…')).toBeTruthy();
  });

  it('zoom: nothing uploads before "Use this photo", then the zoomed blob as .jpg; busy holds throughout', async () => {
    result({ kind: 'zoom', square: { x: 0, y: 0, side: 400 }, width: 800, height: 600, blob: zoomed });
    const { onChange, onBusy } = mount();
    pick();
    await flush();
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect(screen.queryByTestId('face-rule')).toBeNull();
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('We zoomed in on your face');
    expect(h.upload).not.toHaveBeenCalled();
    expect(onBusy.mock.calls).toEqual([[true]]);
    fireEvent.click(useBtn());
    await flush();
    expect(h.upload).toHaveBeenCalledWith(zoomed, 'avatars', expect.stringMatching(/^u1-.*\.jpg$/));
    expect(onChange).toHaveBeenCalledWith(NEW);
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(screen.queryByTestId('face-examples')).toBeNull();
  });

  it('"Choose another photo" uploads nothing, releases busy and opens the picker', async () => {
    result({ kind: 'zoom', square: { x: 0, y: 0, side: 400 }, width: 800, height: 600, blob: zoomed });
    const { onChange, onBusy } = mount();
    pick();
    await flush();
    const clicked = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(otherBtn());
    expect(clicked).toHaveBeenCalledTimes(1);
    clicked.mockRestore();
    expect(screen.queryByTestId('zoom-confirm')).toBeNull();
    expect(screen.getByTestId('face-rule')).toBeTruthy();
    expect(h.upload).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
  });

  it('an upload error keeps the zoom screen; "Use this photo" works on retry', async () => {
    result({ kind: 'zoom', square: { x: 0, y: 0, side: 400 }, width: 800, height: 600, blob: zoomed });
    h.upload.mockRejectedValueOnce(new Error('network'));
    const { onChange, onBusy } = mount();
    pick();
    await flush();
    fireEvent.click(useBtn());
    await flush();
    expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Upload failed' }));
    expect(screen.getByTestId('zoom-confirm')).toBeTruthy();
    expect((useBtn() as HTMLButtonElement).disabled).toBe(false);
    expect(onBusy.mock.calls).toEqual([[true]]);
    fireEvent.click(useBtn());
    await flush();
    expect(h.upload).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledWith(NEW);
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
  });

  it('unmount on the zoom screen releases busy and uploads nothing', async () => {
    result({ kind: 'zoom', square: { x: 0, y: 0, side: 400 }, width: 800, height: 600, blob: zoomed });
    const { onBusy, unmount } = mount();
    pick();
    await flush();
    unmount();
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
    expect(h.upload).not.toHaveBeenCalled();
  });

  it.each([
    ['none', 'We can’t see a real face. Choose a clear photo of you.'],
    ['far', 'You’re too far away. Choose a closer photo.'],
    ['cut', 'Your whole face isn’t in the picture. Choose another photo.'],
    ['many', 'We found more than one person. Choose a photo of just you.'],
  ] as const)('refused %s: keeps the value, shows the words, no upload', async (reason, words) => {
    result({ kind: 'refused', reason });
    const { onChange, onBusy } = mount();
    pick();
    await flush();
    expect(h.upload).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('avatar-upload-photo').getAttribute('src')).toBe(OLD);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe(words);
    expect(alert.querySelector('img')?.getAttribute('src')).toBe('blob:refused');
    expect(alert.style.border).toBe('');
    expect(onBusy.mock.calls).toEqual([[true], [false]]);
    expect(screen.queryByTestId('couple-tick')).toBeNull();
  });

  it('second refusal shows the help link', async () => {
    result({ kind: 'refused', reason: 'far' });
    mount();
    pick(); await flush();
    expect(screen.queryByTestId('face-help')).toBeNull();
    pick(); await flush();
    expect(screen.getByTestId('face-help')).toBeTruthy();
  });

  it('the couple tick: only with allowCouple, only after "many"; ticking re-checks the same file with faces 2', async () => {
    result({ kind: 'refused', reason: 'many' });
    const f = file();
    mount({ allowCouple: true });
    expect(screen.queryByTestId('couple-tick')).toBeNull();
    pick(f);
    await flush();
    const box = screen.getByRole('checkbox', { name: 'We are a couple act' }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    result({ kind: 'refused', reason: 'too-many' });
    fireEvent.click(box);
    await flush();
    expect(h.frame).toHaveBeenLastCalledWith(f, { faces: 2 });
    expect(screen.getByRole('alert').textContent).toBe('Only the two of you, please. Choose another photo.');
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true); // it stays
    result({ kind: 'refused', reason: 'many' });
    fireEvent.click(screen.getByRole('checkbox'));
    await flush();
    expect(h.frame).toHaveBeenLastCalledWith(f, { faces: 1 });
    // a fresh pick while ticked frames for two
    fireEvent.click(screen.getByRole('checkbox'));
    await flush();
    result({ kind: 'zoom', square: { x: 0, y: 0, side: 400 }, width: 800, height: 600, blob: zoomed });
    pick();
    await flush();
    expect(h.frame).toHaveBeenLastCalledWith(expect.any(File), { faces: 2 });
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('We zoomed in on your faces');
  });

  it('after Remove, ticking never re-checks the refused photo', async () => {
    result({ kind: 'refused', reason: 'many' });
    mount({ allowCouple: true });
    pick();
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
    fireEvent.click(screen.getByRole('checkbox'));
    await flush();
    expect(h.frame).toHaveBeenCalledTimes(1);
    expect(h.upload).not.toHaveBeenCalled();
  });

  it('a new pick that fails validation drops the older refused photo: ticking never re-checks or uploads it', async () => {
    result({ kind: 'refused', reason: 'many' });
    mount({ allowCouple: true });
    pick();
    await flush();
    result({ kind: 'ok', square: { x: 0, y: 0, side: 400 }, width: 400, height: 400 } as FrameResult);
    pick(new File(['<svg/>'], 'me.svg', { type: 'image/svg+xml' }));
    await flush();
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'We are a couple act' }));
    await flush();
    expect(h.frame).toHaveBeenCalledTimes(1);
    expect(h.upload).not.toHaveBeenCalled();
  });

  it('a tick re-check that refuses again is not a second refusal: no help link until a second photo', async () => {
    result({ kind: 'refused', reason: 'many' });
    mount({ allowCouple: true });
    pick();
    await flush();
    result({ kind: 'refused', reason: 'too-many' });
    fireEvent.click(screen.getByRole('checkbox', { name: 'We are a couple act' }));
    await flush();
    expect(h.frame).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByTestId('face-help')).toBeNull();
    pick();
    await flush();
    expect(screen.getByTestId('face-help')).toBeTruthy();
  });

  it('specs 11/12/14/19/21/22: 48px Upload Photo, 6px above the hint, see-through grey empty disc', () => {
    mount({ value: '' });
    const btn = screen.getByRole('button', { name: /Upload Photo/ });
    expect(btn.style.height).toBe('48px');
    expect(screen.getByText('Recommended: Square JPG or PNG.').style.margin).toBe('6px 0px 0px');
    expect(screen.getByTestId('avatar-upload-empty').style.background).toBe('rgba(136, 136, 136, 0.267)');
  });

  it('facePhoto only (facePhoto2 off): button 44, hint margin 0, disc unchanged', () => {
    h.flags.facePhoto2 = false;
    h.flags.facePhoto = true;
    mount({ value: '' });
    expect(screen.getByRole('button', { name: /Upload Photo/ }).style.height).toBe('44px');
    expect(screen.getByText('Recommended: Square JPG or PNG.').style.margin).toBe('0px');
    expect(screen.getByTestId('avatar-upload-empty').style.background).toBe('rgb(33, 33, 33)');
  });

  it('no tick without allowCouple, even after "many"', async () => {
    result({ kind: 'refused', reason: 'many' });
    mount();
    pick();
    await flush();
    expect(screen.queryByTestId('couple-tick')).toBeNull();
  });
});

describe('a 7 MB phone photo is uploaded from every photo step', () => {
  const steps = {
    AvatarUpload: <AvatarUpload value="" userId="u1" onChange={() => {}} />,
    OldPhotoSheet: <OldPhotoSheet userId="u1" />,
    'raffle PhotoStep': <PhotoStep value="" onChange={() => {}} onContinue={() => {}} userId="u1" chrome={{ index: 0, total: 2, intro: null, night: null, onBack: () => {}, onBackToPick: () => {} }} />,
    'organiser PersonFlow': <PersonScreens held={{ ...EMPTY_DRAFT, first_name: 'Sam' }} organiser={null} userId="u1" writes={{ run: async () => {}, skipAbout: async () => {} }} theme="light" onExit={() => {}} onDone={() => {}} initialStep="photo" />,
  };
  it.each(Object.entries(steps))('%s', async (_n, step) => {
    result({ kind: 'ok' });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/city/london']}>{step}</MemoryRouter>
      </QueryClientProvider>,
    );
    await flush();
    await flush();
    const big = new File(['x'], 'IMG_1.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 7 * 1024 * 1024 });
    pick(big);
    await flush();
    expect(h.upload).toHaveBeenCalledWith(big, 'avatars', expect.stringMatching(/\.jpg$/));
    expect(document.body.textContent).not.toMatch(/too large|too big|Maximum/i);
    expect(h.toast).not.toHaveBeenCalled();
  });
});
