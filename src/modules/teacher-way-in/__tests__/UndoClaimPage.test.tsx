// @vitest-environment jsdom
/** /teacher-claim/undo/:id: every state, and nothing undone before the tap. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ user: null as null | { id: string }, rpc: vi.fn(), answers: {} as Record<string, unknown> }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready', retryAuth: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
import UndoClaimPage from '../UndoClaimPage';

const ok = (data: unknown) => ({ data, error: null });
const err = (message: string) => ({ data: null, error: { message, kind: 'server' } });
const CLAIM = { ok: true, claim_id: 'c1', email: 'carlos@example.com', teacher_name: 'Carlos Mendes', state: 'claimed' };
const undos = () => h.rpc.mock.calls.filter(([n]) => n === 'admin_undo_teacher_claim_v1');
const Else = () => { const l = useLocation(); return <p data-testid="else">{l.pathname + l.search}</p>; };
const open = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } })}>
    <MemoryRouter initialEntries={['/teacher-claim/undo/c1']}><Routes><Route path="/teacher-claim/undo/:id" element={<UndoClaimPage />} /><Route path="*" element={<Else />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
const heading = (name: string) => screen.findByRole('heading', { name });
beforeEach(() => {
  h.user = { id: 'admin' };
  h.answers = { admin_teacher_claim_v1: ok(CLAIM), admin_undo_teacher_claim_v1: ok({ ok: true, status: 'undone' }) };
  h.rpc.mockReset().mockImplementation(async (fn: string) => h.answers[fn]);
});
afterEach(cleanup);

it('signed out: asks to sign in and comes back here', () => {
  h.user = null; open();
  expect(decodeURIComponent(screen.getByTestId('else').textContent!)).toContain('/teacher-claim/undo/c1');
  expect(h.rpc).not.toHaveBeenCalled();
});
it('asks first; the tap undoes once, two taps or not', async () => {
  open(); await heading('Undo this claim?');
  expect(screen.getByText(/carlos@example.com now owns Carlos Mendes/)).toBeTruthy();
  expect(undos()).toHaveLength(0);
  const b = screen.getByRole('button', { name: 'Undo the claim' });
  act(() => { fireEvent.click(b); fireEvent.click(b); });
  await heading('Undone');
  expect(undos()).toEqual([['admin_undo_teacher_claim_v1', { p_claim_id: 'c1' }]]);
});
it.each([
  ['already undone', ok({ ...CLAIM, state: 'undone' }), 'Already undone'],
  ['not an admin', err('admin_only'), 'Not for this account'],
  ['no such claim', ok({ ok: false, code: 'not_found' }), 'No claim here'],
  ['a cut-off link', err('invalid input syntax for type uuid: "c1"'), 'No claim here'],
])('%s', async (_n, answer, title) => {
  h.answers.admin_teacher_claim_v1 = answer; open();
  await heading(title);
  expect(screen.queryByRole('button', { name: 'Undo the claim' })).toBeNull();
  expect(undos()).toHaveLength(0);
});
it('no answer: Try again, on the read and on the undo', async () => {
  h.answers.admin_teacher_claim_v1 = err('Failed to fetch'); open();
  await screen.findByRole('alert');
  h.answers.admin_teacher_claim_v1 = ok(CLAIM);
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await heading('Undo this claim?');
  h.answers.admin_undo_teacher_claim_v1 = err('Failed to fetch');
  fireEvent.click(screen.getByRole('button', { name: 'Undo the claim' }));
  await screen.findByRole('alert');
  h.answers.admin_undo_teacher_claim_v1 = ok({ ok: true, status: 'unchanged' });
  fireEvent.click(screen.getByRole('button', { name: 'Undo the claim' }));
  await heading('Already undone');
});
