// @vitest-environment jsdom
/** P683: useOwnPage copies the owner's row (draft or not) into the public key; it goes with the session. */
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ emit: null as null | ((event: string, s: unknown) => void) }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({
    auth: {
      onAuthStateChange: (cb: (event: string, s: unknown) => void) => { h.emit = cb; return { data: { subscription: { unsubscribe() {} } } }; },
      getSession: async () => ({ data: { session: { access_token: 'a', user: { id: 'user-a' } } } }),
    },
  }),
}));

import { AuthProvider, useAuth } from '../useAuth';

const Who = () => <p>{useAuth().user?.id ?? ''}</p>;
afterEach(cleanup);

it.each([
  ['sign-out', 'SIGNED_OUT', null],
  ['account switch', 'SIGNED_IN', { access_token: 'b', user: { id: 'user-b' } }],
])('%s: the own page leaves both keys, other organisers stay', async (_n, event, next) => {
  const qc = new QueryClient();
  const view = render(<QueryClientProvider client={qc}><AuthProvider><Who /></AuthProvider></QueryClientProvider>);
  await waitFor(() => expect(view.container.textContent).toBe('user-a'));
  qc.setQueryData(['own-organiser-entity', 'own'], 'draft');
  qc.setQueryData(['entity', 'own'], 'draft');
  qc.setQueryData(['entity', 'other'], 'public');
  await act(async () => { h.emit!(event, next); await Promise.resolve(); });
  expect(qc.getQueryData(['own-organiser-entity', 'own'])).toBeUndefined();
  expect(qc.getQueryData(['entity', 'own'])).toBeUndefined();
  expect(qc.getQueryData(['entity', 'other'])).toBe('public');
});
