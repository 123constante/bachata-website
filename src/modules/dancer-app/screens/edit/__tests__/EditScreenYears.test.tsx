// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ on: true }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <button type="button">City</button> }));
vi.mock('@/lib/featureFlags', async (importOriginal) => {
  const m = await importOriginal<{ flags: Record<string, unknown> }>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'yearsLadder' ? h.on : t[k as string]) }) };
});

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DANCER_SHAPES } from '@/modules/dancer-app/api/fixtures';

afterEach(() => { cleanup(); resetShell(); h.on = true; });
const NOW = new Date().getFullYear();
const base = DANCER_SHAPES.fourFieldComplete.profile!;
const saves = (b: ReturnType<typeof createFakeBackend>) => b.calls.filter((c) => c.fn === 'saveMyDancerProfile');
const open = async (year: number | null, query = '') => {
  const backend = createFakeBackend({ profile: { ...base, dance_started_year: year } });
  renderInShell({ path: `/app/me/edit${query}`, backend });
  await screen.findByTestId('edit-save', undefined, { timeout: 5000 });
  return backend;
};
const row = (n: number) => document.querySelector<HTMLElement>(`[role=radio][data-n="${n}"]`)!;

describe('Edit screen years', () => {
  it('flag off: chips, no ladder', async () => {
    h.on = false;
    await open(NOW - 4);
    expect(screen.queryByTestId('years-ladder')).toBeNull();
    expect(screen.getByText('Dancing since')).toBeTruthy();
  });

  it('flag on: reopens on the stored row; untouched save sends nothing', async () => {
    const b = await open(NOW - 12);
    expect(row(12).getAttribute('aria-checked')).toBe('true');
    const save = screen.getByTestId('edit-save') as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(save);
    await new Promise((r) => setTimeout(r, 20));
    expect(saves(b)).toHaveLength(0);
  });

  it('flag on: pick then save sends exactly now-N', async () => {
    const b = await open(null);
    fireEvent.click(row(12));
    expect(screen.getByTestId('years-ladder-shows').textContent).toContain('12 years');
    fireEvent.click(screen.getByTestId('edit-save'));
    await waitFor(() => expect(saves(b)).toHaveLength(1));
    expect(JSON.stringify(saves(b)[0])).toContain(`"dance_started_year":${NOW - 12}`);
  });

  it('flag on: save fails, pick kept and message under the list', async () => {
    const b = await open(null);
    b.failNextWith('invalid_year');
    fireEvent.click(row(7));
    fireEvent.click(screen.getByTestId('edit-save'));
    await screen.findByTestId('error-dance_started_year');
    expect(row(7).getAttribute('aria-checked')).toBe('true');
  });

  it('?focus=year focuses the selected row, not row 0', async () => {
    await open(NOW - 12, '?focus=year');
    await waitFor(() => expect(document.activeElement).toBe(row(12)));
  });

  it('one element carries id dance_started_year', async () => {
    await open(NOW - 4);
    expect(document.querySelectorAll('#dance_started_year')).toHaveLength(1);
  });

  it('an unsaved pick survives Back then Keep editing', async () => {
    await open(NOW - 4);
    fireEvent.click(row(9));
    fireEvent.click(screen.getByTestId('edit-header-back'));
    fireEvent.click(await screen.findByText('Keep editing'));
    expect(row(9).getAttribute('aria-checked')).toBe('true');
    expect(row(4).getAttribute('aria-checked')).toBe('false');
  });

  it('flag on: stored junk selects nothing and untouched sends nothing', async () => {
    const b = await open(1900);
    expect(document.querySelectorAll('[role=radio][aria-checked=true]')).toHaveLength(0);
    fireEvent.click(screen.getByTestId('edit-save'));
    await new Promise((r) => setTimeout(r, 20));
    expect(saves(b)).toHaveLength(0);
  });
});
