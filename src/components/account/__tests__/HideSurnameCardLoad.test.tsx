// @vitest-environment jsdom
/** B56: a failed hide-surname read is said as such, never blamed on a missing name or city. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';

const h = vi.hoisted(() => ({ fail: true, row: {} as Record<string, unknown> }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', is_anonymous: false } }) }));
vi.mock('@/lib/myPersona', () => ({ myPersonaIdForReads: async () => 'p1' }));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => (h.fail ? { data: null, error: new Error('Failed to fetch') } : { data: h.row, error: null }),
  };
  return { supabase: { from: () => chain } };
});

import { HideSurnameCard } from '../HideSurnameCard';

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <HideSurnameCard />
    </QueryClientProvider>,
  );
const FAILED = /We could not load this setting/;
const MISSING = /Add your first name and city first/;

beforeEach(() => {
  installJsdomPolyfills();
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  h.fail = true;
  h.row = { first_name: 'Ana', based_city_id: 'c1', hide_surname_publicly: true };
});
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
});

describe('HideSurnameCard load', () => {
  it('failed read: says so with Try again, which reads again', async () => {
    show();
    expect(await screen.findByText(FAILED)).toBeTruthy();
    expect(screen.queryByText(MISSING)).toBeNull();
    h.fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await vi.waitFor(() => expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true'));
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('no signal: same failed state, not the missing-name line', async () => {
    onlineManager.setOnline(false);
    show();
    expect(await screen.findByText(FAILED)).toBeTruthy();
    expect(screen.queryByText(MISSING)).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('successful read without a name still asks for it', async () => {
    h.fail = false;
    h.row = { first_name: '', based_city_id: null, hide_surname_publicly: false };
    show();
    expect(await screen.findByText(MISSING)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});
