// @vitest-environment jsdom
/** DancerProfileGate and the server's must_finish: a new account goes to the questions, doubt never closes a page. */
import { useEffect } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ user: { id: 'u1' } as { id: string; is_anonymous?: boolean } | null, status: 'complete', mode: 'ok' as 'ok' | 'fail' | 'hang', answer: {} as Record<string, unknown> }));
vi.mock('@/hooks/useAuth', async (importOriginal) => ({ ...(await importOriginal<object>()), useAuth: () => ({ user: h.user }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({ useProfileCompletion: () => ({ status: h.status, missing: [], profileId: 'p1' }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async () => (h.mode === 'hang' ? new Promise(() => {}) : h.mode === 'fail' ? { data: null, error: { message: 'offline' } } : { data: h.answer, error: null }),
}));

import { DancerProfileGate } from '../DancerProfileGate';

const said = (missing: string[], must?: unknown) => ({ profile_id: 'p1', missing, values: {}, ...(must === undefined ? {} : { must_finish: must }) });
let go: ReturnType<typeof useNavigate>;
const Here = () => { const n = useNavigate(); useEffect(() => { go = n; }); const l = useLocation(); return <i data-testid="at">{l.pathname + l.search}</i>; };
const at = () => screen.getByTestId('at').textContent;
const Page = () => <DancerProfileGate><p>the page</p></DancerProfileGate>;
const mount = (path: string, qc = new QueryClient()) => render(
  <QueryClientProvider client={qc}><MemoryRouter initialEntries={[path]}><Here /><Routes>
    <Route path="/finish-profile" element={<p>questions</p>} />
    <Route path="/" element={<p>site home</p>} />
    <Route path="*" element={<Page />} />
  </Routes></MemoryRouter></QueryClientProvider>);

beforeEach(() => { h.user = { id: 'u1' }; h.status = 'complete'; h.mode = 'ok'; h.answer = said(['partner'], true); });
afterEach(cleanup);

describe('DancerProfileGate: must_finish', () => {
  it.each([
    ['an existing member with blanks (false)', () => { h.answer = said(['partner'], false); }],
    ['an older server (no key)', () => { h.answer = said(['partner']); }],
    ['a failed read', () => { h.mode = 'fail'; }],
    ['true with nothing left to ask', () => { h.answer = said([], true); }],
    ['signed out', () => { h.user = null; h.status = 'signed_out'; h.mode = 'hang'; }],
    ['a visitor with no account of their own', () => { h.user = { id: 'x', is_anonymous: true }; h.status = 'signed_out'; h.mode = 'hang'; }],
  ])('%s: the page opens', async (_n, set) => {
    set();
    mount('/account/o');
    await screen.findByText('the page');
    expect(at()).toBe('/account/o');
  });
  it('a read that never answers: the page opens after 6 seconds', async () => {
    vi.useFakeTimers();
    try {
      h.mode = 'hang';
      mount('/account/o');
      expect(screen.getByTestId('dancer-gate-checking')).toBeTruthy();
      await act(async () => { await vi.advanceTimersByTimeAsync(6100); });
      expect(screen.getByText('the page')).toBeTruthy();
    } finally { vi.useRealTimers(); }
  });
  it('locked: the questions, carrying the page', async () => {
    mount('/account/o?add=1');
    await screen.findByText('questions');
    expect(at()).toBe(`/finish-profile?returnTo=${encodeURIComponent('/account/o?add=1')}`);
  });
  it('an invite link is never sent away', async () => {
    mount('/invite?t=abc');
    await screen.findByText('the page');
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(at()).toBe('/invite?t=abc');
  });
  it('left the questions with one unanswered: the site\'s home, no loop; a new tap asks again', async () => {
    mount('/account/o');
    await screen.findByText('questions');
    act(() => go('/account/o', { replace: true }));
    await screen.findByText('site home');
    act(() => go('/account/o'));
    await screen.findByText('questions');
  });
  it('all answered: back on the page, though the answer kept from before said locked', async () => {
    mount('/account/o');
    await screen.findByText('questions');
    h.answer = said([], false);
    act(() => go('/account/o', { replace: true }));
    await screen.findByText('the page');
    await waitFor(() => expect(at()).toBe('/account/o'));
  });
  it('a must that appears while the page is open (organiser sign-up adds WhatsApp) leaves the page where it is', async () => {
    h.answer = said([], false);
    const qc = new QueryClient();
    mount('/account/o', qc);
    await screen.findByText('the page');
    h.answer = said(['whatsapp'], true);
    await act(async () => { await qc.refetchQueries({ queryKey: ['profile-must-finish'] }); });
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(screen.getByText('the page')).toBeTruthy();
    expect(at()).toBe('/account/o');
  });
  it('another person signs in on the same phone: the first one\'s "true" does not lock them', async () => {
    const qc = new QueryClient();
    mount('/account/o', qc);
    await screen.findByText('questions');
    cleanup();
    h.user = { id: 'u2' }; h.answer = { ...said(['partner'], false), profile_id: 'p2' };
    mount('/account/o', qc);
    await screen.findByText('the page');
  });
});
