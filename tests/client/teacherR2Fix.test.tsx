// @vitest-environment jsdom
/**
 * Teacher release 2, fix batch: Add from the Switch sheet with unsaved typing in the real EditScreen, Your areas with
 * no signal and after the session ended, and the drawn Switch button's padding and hint place.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
const signOut = vi.hoisted(() => vi.fn(async () => 'signed-out'));
const session = vi.hoisted(() => ({ stub: false }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
vi.mock('@/hooks/useAuth', async (importOriginal) => {
  const m = await (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal);
  return { ...m, useAuth: () => (session.stub ? { user: { id: 'u1' }, session: null, signOut } : (m as { useAuth: () => unknown }).useAuth()) };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'switchSheetV2' ? true : t[k as keyof typeof t]) }) };
});
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <button type="button">City</button> }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import YourAreasPage from '@/modules/areas/home/YourAreasPage';

beforeEach(() => {
  localStorage.clear();
  session.stub = false;
  signOut.mockClear();
  rpc.mockReset();
  rpc.mockImplementation(async () => ({ data: [], error: null }));
});
afterEach(() => { cleanup(); resetShell(); onlineManager.setOnline(true); });

describe('Add from the Switch sheet on /app/me/edit', () => {
  const openSheet = async () => {
    fireEvent.click(await screen.findByTestId('profile-switcher-button', {}, { timeout: 5000 }));
    return screen.findByTestId('switch-sheet-v2-benefit-teacher', {}, { timeout: 5000 });
  };
  it('unsaved typing: Discard is asked before the Yes / Skip sheet, and nothing moves', async () => {
    const { location } = renderInShell({ path: '/app/me/edit', backend: { shape: 'completeAllExtras' } });
    await screen.findByTestId('dancer-screen-edit');
    fireEvent.change(document.getElementById('instagram')!, { target: { value: 'typed.not.saved' } });
    fireEvent.click(await openSheet());
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
    expect(screen.queryByTestId('do-you-teacher')).toBeNull();
    expect(screen.queryByTestId('switch-sheet-v2')).toBeNull();
    expect(location()).toBe('/app/me/edit');
    expect((document.getElementById('instagram') as HTMLInputElement).value).toBe('typed.not.saved');
  });
  it('nothing typed: Add asks Yes / Skip and the screen stays', async () => {
    const { location } = renderInShell({ path: '/app/me/edit', backend: { shape: 'completeAllExtras' } });
    await screen.findByTestId('dancer-screen-edit');
    fireEvent.click(await openSheet());
    expect(await screen.findByTestId('do-you-teacher')).toBeTruthy();
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(location()).toBe('/app/me/edit');
  });
});

describe('Your areas', () => {
  const mount = () => {
    session.stub = true;
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><YourAreasPage /></MemoryRouter>
      </QueryClientProvider>,
    );
  };
  it('no signal and nothing cached: Try again, not a skeleton for ever', async () => {
    onlineManager.setOnline(false);
    mount();
    expect(await screen.findByText(/Try again/)).toBeTruthy();
  });
  it('the session ended: Sign in signs out first', async () => {
    rpc.mockImplementation(async () => ({ data: null, error: { message: 'not_signed_in' } }));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(signOut).toHaveBeenCalled());
  });
});

describe('the drawn look, as CSS', () => {
  const css = readFileSync(resolve(__dirname, '../../src/modules/areas/shared/look/teacherArea.css'), 'utf8');
  it('the Switch button keeps its padding against the .th button reset', () => {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    document.body.innerHTML = '<div class="th" data-look="pale" data-role="teacher"><button class="th-pill">Teacher area</button></div>';
    const pill = getComputedStyle(document.querySelector('.th-pill')!);
    expect([pill.paddingLeft, pill.paddingRight]).toEqual(['5px', '12px']);
    style.remove();
    document.body.innerHTML = '';
  });
  it('the 320-wide label rule touches the area header only', () => {
    expect(css).not.toMatch(/\{\s*\.da-type-label\s*\{/);
  });
});
