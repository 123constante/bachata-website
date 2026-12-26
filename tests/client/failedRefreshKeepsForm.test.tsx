// @vitest-environment jsdom
/**
 * P741 B62: a failed background refresh never wipes typed text (failedRefreshKeepsForm).
 * The error card shows only when no profile is held; a held profile keeps the form on screen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, type UseQueryResult } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const v3 = vi.hoisted(() => ({ on: false }));
vi.mock('@/modules/dancer-app/screens/onboarding/onboardingV3Flag', () => ({ get DANCER_ONBOARDING_V3_ENABLED() { return v3.on; } }));
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import { createFakeBackend, type FakeBackendOptions, type FakeDancerBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DANCER_SHAPES, FAKE_USER_ID } from '@/modules/dancer-app/api/fixtures';
import { DancerApiError } from '@/modules/dancer-app/api/errors';
import { setFakeBackend } from '@/modules/dancer-app/api/rpc';
import type { DancerErrorCode, MyDancerEdit } from '@/modules/dancer-app/api/types';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import EditScreen from '@/modules/dancer-app/screens/edit/EditScreen';
import { QueryGate } from '@/modules/dancer-app/screens/me/ui';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); resetShell(); v3.on = false; });

/** Every profile read fails until the returned function is called. */
const failReads = (b: FakeDancerBackend, error: Error = new TypeError('Failed to fetch')) => {
  const real = b.fetchMyDancerEdit;
  b.fetchMyDancerEdit = () => Promise.reject(error);
  return () => { b.fetchMyDancerEdit = real; };
};
const field = (id: string) => document.getElementById(id) as HTMLInputElement;
const firstName = () => screen.getByLabelText('First name') as HTMLInputElement;

type Row = { name: string; path: string; backend: FakeBackendOptions; v3?: boolean; ready: () => Promise<unknown>; box?: () => HTMLInputElement; card: string; retry: string };
const ROWS: Row[] = [
  { name: 'Edit profile', path: '/app/me/edit', backend: { shape: 'completeAllExtras' }, ready: () => screen.findByTestId('dancer-screen-edit'), box: () => field('bio'), card: 'dancer-state-edit', retry: 'Try again' },
  {
    name: 'Options feedback', path: '/app/options', backend: { shape: 'completeAllExtras' },
    ready: async () => { fireEvent.click(await screen.findByTestId('opt-feedback')); await screen.findByTestId('feedback-text'); },
    box: () => screen.getByTestId('feedback-text') as HTMLInputElement, card: 'dancer-screen-options', retry: 'Retry',
  },
  { name: 'Onboarding name', path: '/app/welcome', backend: { shape: 'emptyStub' }, ready: () => screen.findByLabelText('First name'), box: firstName, card: 'onboarding-load-error', retry: 'Try again' },
  { name: 'Onboarding V3 name', path: '/app/welcome', backend: { shape: 'emptyStub' }, v3: true, ready: () => screen.findByLabelText('First name'), box: firstName, card: 'onboarding-load-error', retry: 'Try again' },
  { name: 'Onboarding V3 bio', path: '/app/welcome?step=bio', backend: { shape: 'completeAllExtras' }, v3: true, ready: () => screen.findByTestId('onboarding-bio'), box: () => document.querySelector('textarea') as unknown as HTMLInputElement, card: 'onboarding-load-error', retry: 'Try again' },
  { name: 'My page', path: '/app/page', backend: { shape: 'completeAllExtras' }, ready: () => screen.findByTestId('page-look'), card: 'dancer-screen-page', retry: 'Try again' },
  { name: 'Me', path: '/app/me', backend: { shape: 'completeAllExtras' }, ready: () => screen.findByTestId('me-name'), card: 'dancer-state-me', retry: 'Try again' },
];
const FAILURES: Array<[string, Error]> = [
  ['no signal', new TypeError('Failed to fetch')],
  ['the server cannot match the profile', new DancerApiError('profile_mismatch' as DancerErrorCode)],
];

describe.each(ROWS)('$name', (row) => {
  it.each(FAILURES)('a failed refresh (%s) keeps the screen and the typed text', async (_why, error) => {
    v3.on = Boolean(row.v3);
    const { backend, queryClient } = renderInShell({ path: row.path, backend: row.backend });
    await row.ready();
    const box = row.box?.();
    if (box) fireEvent.change(box, { target: { value: 'My typed words' } });
    failReads(backend, error);
    await act(async () => { await queryClient.refetchQueries({ queryKey: myDancerEditKey(FAKE_USER_ID) }); });
    // React Query tells the screen on a later tick: without this the checks below would read the old screen.
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    const state = queryClient.getQueryState(myDancerEditKey(FAKE_USER_ID));
    expect(state?.status).toBe('error');
    expect(state?.data).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(row.retry)).toBeNull();
    if (row.box) {
      // The SAME element, not a fresh form seeded again.
      expect(row.box()).toBe(box);
      expect(row.box().value).toBe('My typed words');
    } else await row.ready();
  });

  it('a first read that fails shows the error card, no field and no Save; its button loads the screen', async () => {
    v3.on = Boolean(row.v3);
    const backend = createFakeBackend(row.backend);
    const heal = failReads(backend);
    renderInShell({ path: row.path, backend });
    const retry = await screen.findByText(row.retry);
    expect(screen.getByTestId(row.card).contains(retry)).toBe(true);
    expect(document.querySelectorAll('input, textarea')).toHaveLength(0);
    expect(screen.queryByTestId('edit-save')).toBeNull();
    heal();
    fireEvent.click(retry);
    await row.ready();
  });
});

describe('whose data is kept', () => {
  it('after an account swap a failed read shows the error card, never the first account', async () => {
    const backend = createFakeBackend({ shape: 'completeAllExtras' });
    setFakeBackend(backend);
    setTestUser({ id: FAKE_USER_ID });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const tree = () => <QueryClientProvider client={qc}><MemoryRouter><EditScreen /></MemoryRouter></QueryClientProvider>;
    const { rerender } = render(tree());
    await screen.findByTestId('dancer-screen-edit');
    failReads(backend);
    setTestUser({ id: 'b0000000-0000-4000-8000-00000000000b' });
    rerender(tree());
    await waitFor(() => expect(screen.getByTestId('load-error')).toBeTruthy());
    expect(screen.queryByTestId('dancer-screen-edit')).toBeNull();
    expect(field('bio')).toBeNull();
  });
});

describe('QueryGate: null is not a held profile', () => {
  const gate = (data: MyDancerEdit | null | undefined, isError: boolean) =>
    QueryGate({ q: { data, isError, isPending: false, error: isError ? new Error('x') : null } as unknown as UseQueryResult<MyDancerEdit>, id: 't' });
  it('null behaves as before; only a held profile passes a failed refresh', () => {
    expect(gate(null, true)).not.toBeNull();
    expect(gate(null, false)).toBeNull();
    expect(gate(undefined, true)).not.toBeNull();
    expect(gate(DANCER_SHAPES.completeAllExtras.profile, true)).toBeNull();
  });
});
