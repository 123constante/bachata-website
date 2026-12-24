// @vitest-environment jsdom
/**
 * The signed-in person changes without a sign-out on this page (expiry, another tab, an account
 * swap): nothing of the first person stays, the public data and the new session do.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';

type Session = { access_token: string; user: { id: string } } | null;
const h = vi.hoisted(() => ({
  session: null as unknown,
  emit: null as null | ((event: string, s: unknown) => void),
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({
    auth: {
      onAuthStateChange: (cb: (event: string, s: unknown) => void) => {
        h.emit = cb;
        return { data: { subscription: { unsubscribe() {} } } };
      },
      getSession: async () => ({ data: { session: h.session } }),
    },
  }),
}));

import { AuthProvider, useAuth } from '../useAuth';

const A: Session = { access_token: 'a', user: { id: 'user-a' } };
const B: Session = { access_token: 'b', user: { id: 'user-b' } };
const TOKEN = 'sb-ref-auth-token';
const PERSONAL = [['my-roles', 'user-a'], ['organiser-home', 'user-a'], ['date-detail', 'occ', 'user-a'], ['some-future-key'], ['event-page-snapshot', 'draft', null]];
const PUBLIC = [['event-page-snapshot', 'ev', null], ['calendar-events', 'x'], ['festival-detail', 'ev']];

let qc: QueryClient;
const Who = () => {
  const { user, authStatus } = useAuth();
  const id = user?.id ?? null;
  const own = useQuery({ queryKey: ['my-roles', id], queryFn: async () => `roles of ${id}`, enabled: !!id, staleTime: Infinity });
  return <p data-testid="who">{`${authStatus}:${id}:${own.data ?? '-'}`}</p>;
};
const start = async (first: Session) => {
  h.session = first;
  render(<QueryClientProvider client={qc}><AuthProvider><Who /></AuthProvider></QueryClientProvider>);
  await waitFor(() => expect(screen.getByTestId('who').textContent).toMatch(/^ready:/));
};
const fill = () => {
  PERSONAL.forEach((k) => qc.setQueryData(k, k[1] === 'draft' ? { event: { isPublished: false } } : 'of A'));
  PUBLIC.forEach((k) => qc.setQueryData(k, k[0] === 'event-page-snapshot' ? { event: { isPublished: true, status: 'published' } } : 'public'));
  localStorage.setItem('auth_form_state_v1', '{"email":"a@x","name":"Ana","city":"London"}');
  localStorage.setItem('auth_last_email', 'a@x');
  sessionStorage.setItem('finish_profile_skipped', '1');
  // The next person's sign-in may have written these before anyone knew who they are.
  localStorage.setItem('auth_pending_return_to', '/event/ev');
  localStorage.setItem('pending_profile_role', 'dancer');
  sessionStorage.setItem('auth_code_step_v1', '{}');
  sessionStorage.setItem('terms_recorded_this_signup', '1');
  sessionStorage.setItem('finish_profile_prompt_pending', '1');
  localStorage.setItem('bc:organiser-edit-draft:v1:o', 'typed');
};
const emit = async (event: string, s: Session) => {
  if (s) localStorage.setItem(TOKEN, s.access_token);
  await act(async () => { h.emit!(event, s); await Promise.resolve(); });
};
const expectAGone = () => {
  PERSONAL.forEach((k) => expect(qc.getQueryCache().find({ queryKey: k, exact: true }), String(k)).toBeUndefined());
  PUBLIC.forEach((k) => expect(qc.getQueryData(k), String(k)).toBeDefined());
  expect(localStorage.getItem('auth_form_state_v1')).toBeNull();
  expect(localStorage.getItem('auth_last_email')).toBeNull();
  expect(sessionStorage.getItem('finish_profile_skipped')).toBeNull();
  // A sign-in under way is not broken.
  expect(localStorage.getItem('auth_pending_return_to')).toBe('/event/ev');
  expect(localStorage.getItem('pending_profile_role')).toBe('dancer');
  for (const k of ['auth_code_step_v1', 'terms_recorded_this_signup', 'finish_profile_prompt_pending']) expect(sessionStorage.getItem(k), k).not.toBeNull();
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(cleanup);

describe('the signed-in person changes', () => {
  // Expiry and another tab's sign-out both reach this tab as SIGNED_OUT with no session; the other
  // tab has already taken the token, an expiry in this one may not have.
  it.each([['session expiry', true], ['sign-out in another tab', false]])('%s: nothing of A is left, public data is, unsaved typing is', async (_n, tokenLeft) => {
    await start(A);
    fill();
    if (tokenLeft) localStorage.setItem(TOKEN, 'whatever supabase left'); else localStorage.removeItem(TOKEN);
    await emit('SIGNED_OUT', null);
    await waitFor(() => expect(screen.getByTestId('who').textContent).toBe('ready:null:-'));
    expectAGone();
    expect(localStorage.getItem(TOKEN)).toBe(tokenLeft ? 'whatever supabase left' : null);
    expect(localStorage.getItem('bc:organiser-edit-draft:v1:o')).toBe('typed');
  });

  it('A to B: nothing of A is left, B keeps the token, B sees only B', async () => {
    await start(A);
    fill();
    await emit('SIGNED_IN', B);
    await waitFor(() => expect(screen.getByTestId('who').textContent).toBe('ready:user-b:roles of user-b'));
    expectAGone();
    expect(localStorage.getItem(TOKEN)).toBe('b');
    expect(localStorage.getItem('bc:organiser-edit-draft:v1:o')).toBeNull();
    expect(qc.getQueryCache().getAll().filter((q) => q.queryKey.includes('user-a'))).toEqual([]);
  });

  it('a second change clears again (A, nobody, B, nobody)', async () => {
    await start(A);
    await emit('SIGNED_OUT', null);
    await emit('SIGNED_IN', B);
    qc.setQueryData(['organiser-home', 'user-b'], 'of B');
    await emit('SIGNED_OUT', null);
    expect(qc.getQueryData(['organiser-home', 'user-b'])).toBeUndefined();
  });
});

describe('nothing is cleared when nobody left', () => {
  const kept = () => {
    [...PERSONAL, ...PUBLIC].forEach((k) => expect(qc.getQueryData(k), String(k)).toBeDefined());
    expect(localStorage.getItem('auth_form_state_v1')).not.toBeNull();
  };
  it('first resolution, signed in or signed out', async () => {
    fill();
    await start(A);
    kept();
    cleanup();
    await start(null);
    kept();
  });
  it('signing in from signed out', async () => {
    await start(null);
    fill();
    await emit('SIGNED_IN', A);
    kept();
  });
  it('a token refresh and the same id again', async () => {
    await start(A);
    fill();
    await emit('TOKEN_REFRESHED', { access_token: 'a2', user: { id: 'user-a' } });
    await emit('SIGNED_IN', { access_token: 'a3', user: { id: 'user-a' } });
    kept();
  });
});
