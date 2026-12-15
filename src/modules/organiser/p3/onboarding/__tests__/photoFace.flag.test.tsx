// @vitest-environment jsdom
/**
 * Brief face-photo-s6: the organiser "Your photo" step runs the one-face check before the upload
 * when flags.facePhoto is on. Each verdict; a refused photo keeps the old one and uploads nothing;
 * Back during the check uploads nothing; Continue waits (and saves nothing) while a check runs;
 * flag off never calls the check.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FaceVerdict } from '@/lib/facePhoto';

const h = vi.hoisted(() => ({ flags: { facePhoto: true }, check: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'facePhoto' ? h.flags.facePhoto : Reflect.get(t, k)) }) };
});
vi.mock('@/lib/facePhoto', async (orig) => ({ ...(await orig<typeof import('@/lib/facePhoto')>()), checkFacePhoto: h.check }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(), from: vi.fn() } }));
vi.mock('@/modules/organiser/wizard/wizardCountries', () => ({ wizardCountries: () => Promise.resolve([]) }));

import { PersonScreens } from '../PersonFlow';
import { EMPTY_DRAFT, type PersonCommand, type PersonDraft } from '../personModel';
import type { PersonWrites } from '../personApi';

const OLD = 'https://img/old.jpg';
const NEW = 'https://img/new.jpg';
const withPhoto: PersonDraft = { ...EMPTY_DRAFT, first_name: 'Sam', avatar_url: OLD };

function mount(held: PersonDraft = withPhoto, theme: 'light' | 'dark' = 'dark') {
  const sent: PersonCommand[] = [];
  const writes: PersonWrites = { run: vi.fn(async (c: PersonCommand) => { sent.push(c); }), skipAbout: vi.fn(async () => {}) };
  const upload = vi.fn(async () => NEW);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PersonScreens held={held} organiser={null} userId="u1" writes={writes} theme={theme} onExit={vi.fn()} onDone={vi.fn()} initialStep="photo" upload={upload} />
    </QueryClientProvider>,
  );
  return { sent, upload, writes };
}
const pick = () => act(async () => {
  fireEvent.change(screen.getByTestId('p3-ob-photo-file'), { target: { files: [new File(['x'], 'me.jpg', { type: 'image/jpeg' })] } });
});
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const shownUrl = () => screen.getByTestId('p3-ob-ava').querySelector('img')?.getAttribute('src') ?? null;
const cont = () => screen.getByTestId('p3-ob-continue');

beforeEach(() => {
  h.flags.facePhoto = true;
  h.check.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:refused');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); document.body.innerHTML = ''; });

describe('flag on: each verdict', () => {
  it.each(['ok', 'unchecked'] as FaceVerdict[])('%s uploads the photo and hides the examples', async (v) => {
    h.check.mockResolvedValue(v);
    const f = mount();
    expect(screen.getByTestId('face-rule')).toBeTruthy();
    expect(screen.getByTestId('face-examples')).toBeTruthy();
    await pick();
    await flush();
    expect(f.upload).toHaveBeenCalledTimes(1);
    expect(shownUrl()).toBe(NEW);
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    expect(screen.queryByTestId('face-examples')).toBeNull();
  });

  it.each([
    ['none', 'We can’t see your face'],
    ['many', 'more than one person'],
    ['small', 'Choose a closer photo'],
    ['cut', 'Choose another photo'],
  ] as const)('%s uploads nothing, keeps the old photo and shows the refusal', async (v, words) => {
    h.check.mockResolvedValue(v);
    const f = mount();
    await pick();
    await flush();
    expect(f.upload).not.toHaveBeenCalled();
    expect(shownUrl()).toBe(OLD);
    const box = screen.getByTestId('face-refusal');
    expect(box.textContent).toContain(words);
    expect(box.textContent).not.toContain('Zoom');
    expect(box.textContent).not.toContain('Drag');
    expect(box.querySelector('img')?.getAttribute('src')).toBe('blob:refused');
    expect(screen.getByTestId('face-examples')).toBeTruthy();
    expect(screen.queryByTestId('face-help')).toBeNull();
    // Continue saves the old photo only, i.e. nothing changed: no command.
    await act(async () => { fireEvent.click(cont()); });
    expect(f.sent).toEqual([]);
  });

  it('the help link shows from the 2nd refusal; the box goes when the next check starts', async () => {
    h.check.mockResolvedValue('none');
    mount();
    await pick();
    await flush();
    await pick();
    await flush();
    expect(screen.getByTestId('face-help')).toBeTruthy();
    let release: (v: FaceVerdict) => void = () => {};
    h.check.mockReturnValue(new Promise<FaceVerdict>((r) => { release = r; }));
    await pick();
    expect(screen.queryByTestId('face-refusal')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:refused');
    await act(async () => { release('ok'); });
  });

  it('the refusal words take the light tone on a light theme', async () => {
    h.check.mockResolvedValue('none');
    mount(withPhoto, 'light');
    await pick();
    await flush();
    const p = screen.getByTestId('face-refusal').querySelector('p') as HTMLElement;
    expect(p.style.color).toBe('rgb(179, 38, 30)');
  });

  it('"Add a photo to continue." shows only when there is no photo', async () => {
    h.check.mockResolvedValue('none');
    mount();
    expect(screen.queryByTestId('p3-ob-why')).toBeNull();
    await pick();
    await flush();
    expect(screen.queryByTestId('p3-ob-why')).toBeNull();
    cleanup();
    mount(EMPTY_DRAFT);
    expect(screen.getByTestId('p3-ob-why').textContent).toBe('Add a photo to continue.');
  });
});

describe('flag on: while checking', () => {
  it('Continue is blocked and says so; both photo buttons are disabled; a double tap saves nothing', async () => {
    let release: (v: FaceVerdict) => void = () => {};
    h.check.mockReturnValue(new Promise<FaceVerdict>((r) => { release = r; }));
    const f = mount();
    await pick();
    expect(cont().textContent).toBe('Checking your photo…');
    expect(cont().getAttribute('aria-disabled')).toBe('true');
    expect((screen.getByTestId('p3-ob-photo-camera') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('p3-ob-photo-gallery') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { fireEvent.click(cont()); fireEvent.click(cont()); });
    expect(f.writes.run).not.toHaveBeenCalled();
    await act(async () => { release('ok'); });
    await flush();
    expect(cont().textContent).toBe('Continue');
    expect(cont().getAttribute('aria-disabled')).toBeNull();
    await act(async () => { fireEvent.click(cont()); });
    expect(f.sent).toEqual([{ kind: 'dancer', patch: { avatar_url: NEW } }]);
  });

  it('Back during the check uploads nothing and changes nothing', async () => {
    let release: (v: FaceVerdict) => void = () => {};
    h.check.mockReturnValue(new Promise<FaceVerdict>((r) => { release = r; }));
    const f = mount();
    await pick();
    await act(async () => { fireEvent.click(screen.getByTestId('p3-ob-back')); });
    expect(screen.getByTestId('p3-ob-shell').getAttribute('data-screen')).toBe('name');
    expect(cont().textContent).toBe('Continue');
    await act(async () => { release('ok'); });
    await flush();
    expect(f.upload).not.toHaveBeenCalled();
    // Forward again: the old photo, nothing sent.
    await act(async () => { fireEvent.click(cont()); });
    expect(shownUrl()).toBe(OLD);
    expect(f.sent).toEqual([]);
  });

  it('Escape during the upload ignores its answer', async () => {
    h.check.mockResolvedValue('ok');
    let done: (u: string) => void = () => {};
    const f = mount();
    f.upload.mockImplementation(() => new Promise<string>((r) => { done = r; }));
    await pick();
    await flush();
    expect(f.upload).toHaveBeenCalledTimes(1);
    expect(cont().getAttribute('aria-disabled')).toBe('true');
    await act(async () => { fireEvent.keyDown(window, { key: 'Escape' }); });
    expect(screen.getByTestId('p3-ob-shell').getAttribute('data-screen')).toBe('name');
    await act(async () => { done(NEW); });
    await act(async () => { fireEvent.click(cont()); });
    expect(shownUrl()).toBe(OLD);
    expect(f.sent).toEqual([]);
  });
});

describe('flag off', () => {
  it('never calls the check and shows no rule, examples or refusal', async () => {
    h.flags.facePhoto = false;
    const f = mount();
    expect(screen.queryByTestId('face-rule')).toBeNull();
    expect(screen.queryByTestId('face-examples')).toBeNull();
    await pick();
    await flush();
    expect(h.check).not.toHaveBeenCalled();
    expect(f.upload).toHaveBeenCalledTimes(1);
    expect(shownUrl()).toBe(NEW);
  });
});
