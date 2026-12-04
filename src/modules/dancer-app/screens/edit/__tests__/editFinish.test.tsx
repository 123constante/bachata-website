// @vitest-environment jsdom
/**
 * Brief 6 (F10, F13): Edit my profile is easier to finish. Table over switch on / off:
 * the sticky Save bar shows only while the form has changes; Languages shows only the chosen chips until the
 * dancer types; typed input survives a failed (offline) save and opening / closing the languages list;
 * an untouched form sends nothing. Plus the pure "would the bar cover the field" rule.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, renderHook, screen } from '@testing-library/react';

vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <button type="button">City</button> }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DANCER_SHAPES } from '@/modules/dancer-app/api/fixtures';
import { editFinishFlag } from '../editFinishFlag';
import { SAVE_BAR_MAX_PX, saveBarCoversField, useSaveBarPlace } from '../saveBar';

afterEach(() => {
  cleanup();
  resetShell();
  vi.restoreAllMocks();
  editFinishFlag.on = false;
});

const saves = (b: ReturnType<typeof createFakeBackend>) => b.calls.filter((c) => c.fn === 'saveMyDancerProfile');

const open = async (on: boolean, shape: 'fourFieldComplete' | 'completeAllExtras' | 'emptyStub' = 'fourFieldComplete', offline = false) => {
  editFinishFlag.on = on;
  const backend = createFakeBackend({ profile: DANCER_SHAPES[shape].profile! });
  if (offline) {
    const real = backend.saveMyDancerProfile.bind(backend);
    backend.saveMyDancerProfile = async (d) => {
      await real(d);
      throw new TypeError('Failed to fetch');
    };
  }
  renderInShell({ path: '/app/me/edit', backend });
  const bio = (await screen.findByLabelText(/about me/i, undefined, { timeout: 5000 })) as HTMLTextAreaElement;
  await screen.findByTestId('languages-picker', undefined, { timeout: 5000 });
  return { backend, bio };
};

describe('sticky Save bar', () => {
  it.each([true, false])('switch %s: bar only while dirty; untouched sends nothing', async (on) => {
    const { backend, bio } = await open(on);
    expect(screen.queryByTestId('edit-save-bar')?.getAttribute('data-sticky') ?? null).toBe(null);
    expect((screen.getByTestId('edit-save') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('edit-save-reason')).toBeTruthy();
    fireEvent.click(screen.getByTestId('edit-save'));
    await new Promise((r) => setTimeout(r, 20));
    expect(saves(backend)).toHaveLength(0);
    fireEvent.change(bio, { target: { value: `${bio.value} more` } });
    expect(screen.queryByTestId('edit-save-bar')?.getAttribute('data-sticky') ?? null).toBe(on ? 'on' : null);
    expect(!!screen.queryByTestId('edit-save-bar')).toBe(on);
    expect(screen.getAllByTestId('edit-save')).toHaveLength(1);
  });

  it('switch on: the save sends only the changed keys', async () => {
    const { backend, bio } = await open(true);
    const name = screen.getByLabelText(/display name/i) as HTMLInputElement;
    fireEvent.change(bio, { target: { value: 'Changed bio' } });
    fireEvent.change(name, { target: { value: 'Changed Name' } });
    fireEvent.click(screen.getByTestId('edit-save'));
    await vi.waitFor(() => expect(saves(backend)).toHaveLength(1));
    expect(saves(backend)[0].args).toEqual({ bio: 'Changed bio', display_name: 'Changed Name' });
  });

  it.each([true, false])('switch %s: an offline save keeps every typed value', async (on) => {
    const { backend, bio } = await open(on, 'fourFieldComplete', true);
    const name = screen.getByLabelText(/display name/i) as HTMLInputElement;
    fireEvent.change(bio, { target: { value: 'Typed bio' } });
    fireEvent.change(name, { target: { value: 'Typed Name' } });
    fireEvent.click(screen.getByTestId('edit-save'));
    await screen.findByTestId('edit-save-error');
    expect(saves(backend)).toHaveLength(1);
    expect(bio.value).toBe('Typed bio');
    expect(name.value).toBe('Typed Name');
    expect((screen.getByTestId('edit-save') as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('Languages picker', () => {
  it('switch on: no rows until the dancer types; rows keep the 44px from main; chips stay; typed bio survives', async () => {
    const { bio } = await open(true);
    fireEvent.change(bio, { target: { value: 'Kept bio' } });
    expect(screen.queryByTestId('languages-list')).toBeNull();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    const search = screen.getByLabelText('Search languages') as HTMLInputElement;
    fireEvent.change(search, { target: { value: 'span' } });
    const list = await screen.findByTestId('languages-list');
    const rows = list.querySelectorAll('label');
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((r) => expect(r.className).toMatch(/min-h-\[44px\]/));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Spanish' }));
    fireEvent.change(search, { target: { value: '' } });
    expect(screen.queryByTestId('languages-list')).toBeNull();
    expect(screen.getByTestId('languages-chips').textContent).toContain('Spanish');
    expect(bio.value).toBe('Kept bio');
  });

  it('switch on, nothing chosen: says what to do', async () => {
    await open(true, 'emptyStub');
    expect(screen.queryByTestId('languages-chips')).toBeNull();
    expect(screen.getByTestId('languages-none').textContent).toMatch(/Type a language/);
  });

  it('switch off: the full list shows as today', async () => {
    await open(false);
    expect(screen.getByTestId('languages-list')).toBeTruthy();
    expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(100);
  });
});

describe('saveBarCoversField', () => {
  it.each([
    ['no focused field', null, 0, 500, false],
    ['field well above the bar', { top: 100, bottom: 148 }, 0, 500, false],
    ['field just above the bar', { top: 380, bottom: 500 - SAVE_BAR_MAX_PX }, 0, 500, false],
    ['field under the bar', { top: 440, bottom: 488 }, 0, 500, true],
    ['field partly under the bar', { top: 400, bottom: 450 }, 0, 500, true],
    ['field below the visible area', { top: 600, bottom: 648 }, 0, 500, false],
    ['visual viewport scrolled', { top: 640, bottom: 688 }, 200, 500, true],
  ] as const)('%s', (_n, field, top, height, want) => {
    expect(saveBarCoversField(field, top, height)).toBe(want);
  });
});

describe('save bar height cap', () => {
  it('is at most 72px', () => expect(SAVE_BAR_MAX_PX).toBeLessThanOrEqual(72));
});

describe('useSaveBarPlace: keyboard counts only with a focused field and no pinch-zoom', () => {
  const setVV = (scale: number, height: number) => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: Object.assign(new EventTarget(), { scale, height, offsetTop: 0, width: 390 }),
    });
  };
  afterEach(() => {
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined });
    document.body.innerHTML = '';
  });
  it.each([
    ['keyboard up, field focused at the top', 1, 500, true, 0, 300, false],
    ['keyboard up, field focused under the bar', 1, 500, true, 460, 300, true],
    ['pinch-zoom, nothing focused', 2, 422, false, 0, 0, false],
    ['pinch-zoom, field focused', 2, 422, true, 0, 0, false],
    ['no keyboard', 1, 844, true, 0, 0, false],
  ] as const)('%s', (_n, scale, height, focus, fieldTop, wantKeyboard, wantHidden) => {
    setVV(scale, height);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.getBoundingClientRect = () => ({ top: fieldTop, bottom: fieldTop + 48 }) as DOMRect;
    if (focus) input.focus();
    const { result } = renderHook(() => useSaveBarPlace(true));
    expect(result.current.keyboard).toBe(wantKeyboard ? 844 - height : 0);
    expect(result.current.hidden).toBe(wantHidden);
  });
});
