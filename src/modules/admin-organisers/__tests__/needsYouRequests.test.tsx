// @vitest-environment jsdom
/** The owner's yes or no list with the front door on (cases 43, 44): open requests, their answers, the badge. Fakes only at the network. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ rpc: vi.fn(), report: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: h.report }));
vi.mock('@/lib/featureFlags', async (orig) => { const m = await orig<typeof import('@/lib/featureFlags')>(); return { ...m, flags: { ...m.flags, organiserDoor: true } }; });

import { NeedsYou } from '../NeedsYou';
import { useNeedsYouCount } from '../useNeedsYouCount';

const ASK = { request_id: 'r1', organiser_id: 'o1', organiser_name: 'Latin Nights', user_id: 'u1', requester_email: 'sam@example.com', requester_name: null, message: 'I run the Tuesday classes', since: 'x', has_owner: false, asks_for: 'owner', grant_blocked: null, next_actions: ['grant', 'decline'] };
const ITEM = { id: 'i1', reason: 'email_mismatch_claim', organiser_id: 'o2', label: 'Ritmo', detail: 'Leeds', since: null, next_actions: [] };
let requests: Record<string, unknown>[]; let items: unknown[]; let answer: () => unknown;
const FAIL = 'Something went wrong. Nothing was saved. Your answers are kept, tap again.';
const raise = (message: string, status = 400, code = 'P0001') => ({ data: null, error: { message, code }, status });
const calls = (fn: string) => h.rpc.mock.calls.filter(([f]) => f === fn).map(([, a]) => a);
const Badge = () => <i data-testid="count">{String(useNeedsYouCount())}</i>;
const open = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Badge /><NeedsYou onAdd={() => {}} /></QueryClientProvider>);
const card = async (name: string) => (await screen.findByText(name, {}, { timeout: 4000 })).closest('li') as HTMLElement;

beforeEach(() => {
  h.rpc.mockReset(); h.report.mockReset(); requests = [ASK]; items = []; answer = () => ({ data: { decision: 'grant', member_role: 'owner' }, error: null, status: 200 });
  h.rpc.mockImplementation(async (fn: string) => (fn === 'admin_needs_you_v1' ? { data: { items, counts: {}, sources: {}, organiser_access_requests: requests }, error: null } : fn === 'resolve_organiser_access_request_v1' ? answer() : { data: { success: true }, error: null }));
});
afterEach(cleanup);

describe('case 43', () => {
  it('one card each, beside today\u2019s items; the badge counts both; every text can be missing', async () => {
    items = [ITEM]; requests = [ASK, { ...ASK, request_id: 'r2', organiser_name: null, requester_email: null, message: null, asks_for: 'manager' }];
    open(); const li = await card('Latin Nights');
    expect(within(li).getByTestId('needs-detail').textContent).toBe('\u201cI run the Tuesday classes\u201d \u00b7 sam@example.com');
    expect([...li.querySelectorAll('button, a')].map((b) => b.textContent)).toEqual(['Approve', 'Decline', 'Open the page']);
    expect(screen.getByRole('heading', { name: 'Needs your yes or no' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Signed in with a different email (2)' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Wants to join (1)' })).toBeTruthy();
    expect(within(await card('Unnamed organiser')).queryByTestId('needs-detail')).toBeNull();
    expect(screen.getByTestId('count').textContent).toBe('3');
    expect(calls('admin_needs_you_v1')).toHaveLength(1);
  });
  it.each([['Approve', 'grant'], ['Decline', 'decline']])('%s: one call on a double tap, no role, both buttons locked, the list read again', async (button, decision) => {
    let done!: (v: unknown) => void; answer = () => new Promise((r) => { done = r; });
    open(); const li = await card('Latin Nights'); const b = within(li).getByRole('button', { name: button });
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect((within(li).getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled && (within(li).getByRole('button', { name: 'Decline' }) as HTMLButtonElement).disabled).toBe(true));
    requests = []; done({ data: { decision, member_role: decision === 'grant' ? 'owner' : null }, error: null, status: 200 });
    await screen.findByTestId('needs-empty');
    expect(calls('resolve_organiser_access_request_v1')).toEqual([{ p_request_id: 'r1', p_decision: decision }]);
    expect(calls('admin_resolve_claim_v1')).toEqual([]);
    expect(screen.getByTestId('needs-note').textContent).toBe(decision === 'grant' ? 'Latin Nights: Approved. They are now the owner of this page.' : 'Latin Nights: Declined.');
    expect(screen.getByTestId('count').textContent).toBe('0');
  });
  it('grant_blocked: Approve is off with its reason, Decline works', async () => {
    requests = [{ ...ASK, grant_blocked: 'organiser_claimed_meanwhile', next_actions: ['decline'] }]; open(); const li = await card('Latin Nights');
    expect((within(li).getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(li).getByTestId('needs-blocked').textContent).toBe('Someone else owns this page now. Decline this request.');
    expect((within(li).getByRole('button', { name: 'Decline' }) as HTMLButtonElement).disabled).toBe(false);
  });
  it.each([
    ['organiser_claimed_meanwhile', 'Someone else owns this page now. Decline this request.'], ['request_not_open', 'This one was already answered.'], ['unconfirmed_email', 'This person has not confirmed their email.'],
    ['team_full', 'This page\u2019s team is full.'], ['signin_doorway_read_only', 'You signed in with a second email. Sign in with your main email, then try again.'],
    ...['request_id_required', 'invalid_decision', 'invalid_member_role', 'note_too_long', 'note_invalid', 'request_not_found', 'not_authorised', 'use_transfer', 'target_is_owner', 'organiser_not_found', 'brand_new'].map((r) => [r, FAIL]),
  ])('refused %s', async (reason, line) => {
    answer = () => raise(reason); open(); const li = await card('Latin Nights'); fireEvent.click(within(li).getByRole('button', { name: 'Approve' }));
    expect((await within(li).findByRole('alert')).textContent).toBe(line);
    expect(h.report).toHaveBeenCalledTimes(line === FAIL ? 1 : 0);
    await waitFor(() => expect((within(li).getByRole('button', { name: 'Decline' }) as HTMLButtonElement).disabled).toBe(false));
  });
  it('signed out: says so with a way to sign in', async () => {
    answer = () => raise('permission denied for function x', 401, '42501'); open(); const li = await card('Latin Nights'); fireEvent.click(within(li).getByRole('button', { name: 'Decline' }));
    expect((await within(li).findByRole('link', { name: 'Sign in' })).getAttribute('href')).toContain('front-door');
  });
});
it('case 44: nothing waits', async () => { requests = []; open(); await screen.findByText('Nothing needs you right now', {}, { timeout: 4000 }); });
