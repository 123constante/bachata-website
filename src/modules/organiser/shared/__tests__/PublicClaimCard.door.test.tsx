// @vitest-environment jsdom
/** The public claim card with the front door on (cases 41, 42). Switch off is every other PublicClaimCard test. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), report: vi.fn(), otp: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc, auth: { signInWithOtp: h.otp, verifyOtp: vi.fn() } } }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: h.report }));
vi.mock('@/lib/featureFlags', async (orig) => { const m = await orig<typeof import('@/lib/featureFlags')>(); return { ...m, flags: { ...m.flags, organiserDoor: true } }; });

import { ProfileGateContext } from '@/hooks/useAuth';
import { PublicClaimCard } from '../components/PublicClaimCard';
import { ownershipFacts } from '../ownership';
import { parseClaimHints } from '../selfServeApi';
import type { ClaimHint } from '../claimHint';

const FAIL = 'Something went wrong. Nothing was saved. Your answers are kept, tap again.';
const raise = (message: string, status = 400, code = 'P0001') => ({ data: null, error: { message, code }, status });
const calls = (fn: string) => h.rpc.mock.calls.filter(([f]) => f === fn).map(([, a]) => a);
function Where() { return <i data-testid="at">{useLocation().pathname}</i>; }
const open = (hint: ClaimHint | null, signedIn = true) => {
  const facts = ownershipFacts({ flagOn: true, signedIn, ownership: { is_managed: false, i_own_it: false, my_role: null, seat_kind: null }, hint });
  const gate = { status: 'incomplete' } as unknown as React.ContextType<typeof ProfileGateContext>;
  render(
    <ProfileGateContext.Provider value={gate}><MemoryRouter initialEntries={['/organisers/latin-nights']}><Where /><Routes><Route path="*" element={
      <PublicClaimCard facts={facts} hint={hint} organiser={{ id: 'o1', name: 'Latin Nights' }} user={signedIn ? { id: 'u1', email: 'you@example.com' } : null} mailboxProven returnTo="/organisers/latin-nights" onChanged={() => {}} />
    } /></Routes></MemoryRouter></ProfileGateContext.Provider>,
  );
  return screen.findByTestId('public-claim-card', {}, { timeout: 4000 });
};
const ask = async () => {
  await open('email_differs'); fireEvent.click(screen.getByTestId('public-claim-open'));
  fireEvent.change(screen.getByLabelText('A few words'), { target: { value: 'I run the Tuesday classes' } });
};
beforeEach(() => { for (const f of [h.rpc, h.report, h.otp]) f.mockReset(); h.otp.mockResolvedValue({ error: null }); });
afterEach(cleanup);

describe('the card with the front door on', () => {
  it('41: signed out, inside the door look', async () => {
    const card = await open(null, false);
    expect(card.closest('.org-door')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sign in to claim' }).getAttribute('href')).toContain('claim');
  });
  it('42: Ask to join, the drawn words, no dancer profile first, one call on a double tap', async () => {
    h.rpc.mockResolvedValue({ data: { request_id: 'r' }, error: null, status: 200 });
    await ask();
    expect(screen.getByText('This page lists a different email, so we check first.')).toBeTruthy();
    expect(screen.queryByText(/not its owner/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Send' })); fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('We are checking')).toBeTruthy();
    expect(calls('request_organiser_access_v1')).toEqual([{ p_organiser_id: 'o1', p_message: 'I run the Tuesday classes' }]);
    expect(screen.getByTestId('at').textContent).toBe('/organisers/latin-nights');
  });
  it.each([
    ['already_member', 'You already help run this page.'], ['declined_recently', 'We said no to this not long ago. Message us on WhatsApp.'], ['request_limit_reached', 'You have too many requests open. Message us on WhatsApp.'],
    ['not_live', 'This page is not open right now.'], ['organiser_not_found', 'This page is not open right now.'], ['request_already_open', 'You already asked. We will email you when there is an answer.'],
    ['signin_doorway_read_only', 'You signed in with a second email. Sign in with your main email, then try again.'], ['profile_incomplete', FAIL], ['brand_new', FAIL],
  ])('refused %s: its words, the note kept', async (reason, line) => {
    h.rpc.mockResolvedValue(raise(reason)); await ask(); fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect((await screen.findByRole('alert')).textContent).toBe(line);
    expect((screen.getByLabelText('A few words') as HTMLTextAreaElement).value).toBe('I run the Tuesday classes');
    expect(h.report).toHaveBeenCalledTimes(line === FAIL ? 1 : 0);
  });
  it('signed out after all (401 with 42501): Sign in to claim', async () => {
    h.rpc.mockResolvedValue(raise('permission denied for function x', 401, '42501')); await ask(); fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('link', { name: 'Sign in to claim' })).toBeTruthy();
  });
  it('a match without the proof is a match: claim, then the code when the server asks for it', async () => {
    expect(parseClaimHints([{ organiser_id: 'o1', hint: 'email_matches_unproven' }]).get('o1')).toBe('email_matches');
    h.rpc.mockResolvedValue(raise('mailbox_unproven')); await open('email_matches');
    fireEvent.click(screen.getByTestId('public-claim-open')); fireEvent.click(screen.getByTestId('public-claim-confirm'));
    expect(await screen.findByTestId('public-claim-proof')).toBeTruthy();
    expect(calls('claim_organiser_v1')).toHaveLength(1);
  });
});

describe("server render", () => {
  it("draws no lazy boundary on the server, so hydration has nothing to wait for (React #421)", () => {
    const facts = ownershipFacts({ flagOn: true, signedIn: false, ownership: { is_managed: false, i_own_it: false, my_role: null, seat_kind: null }, hint: null });
    expect(renderToString(
      <MemoryRouter><PublicClaimCard facts={facts} hint={null} organiser={{ id: "o1", name: "Latin Nights" }} user={null} mailboxProven returnTo="/organisers/latin-nights" onChanged={() => {}} /></MemoryRouter>,
    )).toBe("");
  });
});
