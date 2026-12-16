// @vitest-environment jsdom
// Several emails C1c: code screens, ticket checkout and invite join wait for the account swap.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const MAIN = 'main@example.com';
const TYPED = 'second@example.com';
const TOKEN = 'cd'.repeat(32);

const h = vi.hoisted(() => ({
  flagOn: true,
  imported: false,
  swapCalls: 0,
  swap: null as null | (() => Promise<unknown>),
  swapped: vi.fn((_e: string) => false),
  verifyOtp: vi.fn(),
  getSession: vi.fn(),
  signInWithOtp: vi.fn(),
  checkout: vi.fn(),
  claim: vi.fn(),
  rpc: vi.fn(),
  auth: { user: null as null | { id: string; email: string }, authStatus: 'ready', signOut: vi.fn(async () => 'signed-out') },
}));

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'severalEmails' ? h.flagOn : k === 'organiserSelfServe' ? true : (t as never)[k]) }) };
});
vi.mock('@/lib/accountSwap', () => {
  h.imported = true;
  return {
    sessionAfterSwap: () => { h.swapCalls += 1; return h.swap!(); },
    wasSwappedFrom: (e: string) => h.swapped(e),
  };
});
vi.mock('@/lib/buyerOnboardingFlag', () => ({ BUYER_ONBOARDING_ENABLED: true }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      verifyOtp: (...a: unknown[]) => h.verifyOtp(...a),
      getSession: (...a: unknown[]) => h.getSession(...a),
      signInWithOtp: (...a: unknown[]) => h.signInWithOtp(...a),
    },
    rpc: (...a: unknown[]) => h.rpc(...a),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.auth.user, signOut: h.auth.signOut, authStatus: h.auth.authStatus }) }));
vi.mock('@/modules/tickets/ticketCheckoutApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/tickets/ticketCheckoutApi')>()),
  fetchPublicTicketTypes: async () => [PAID],
  postTicketCheckout: (...a: unknown[]) => h.checkout(...a),
}));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ status: 'signed_out', missing: [], profileId: null, refetch: async () => ({ status: 'signed_out', missing: [], profileId: null }) }),
  profileCompletionQueryKey: (id: string | null) => ['profile-completion', id],
}));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: (...a: unknown[]) => h.claim(...a) }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: () => undefined }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  ORGANISER_HOME_KEY: ['organiser-home'],
  organiserHomeQueryKey: (id: string | undefined) => ['organiser-home', id ?? null],
  fetchOrganiserHome: async () => ({ organisers: [] }),
}));

import { EmailCodeProof } from '@/modules/organiser/shared/components/EmailCodeProof';
import { TicketPickerB1 } from '@/modules/tickets/TicketPickerB1';
import InviteRedeemPage from '@/modules/admin-organisers/InviteRedeemPage';
import { CODE_LENGTH } from '@/modules/tickets/pickerModel';
import { CODE_STEP_KEY } from '@/lib/codeStep';
import type { PublicTicketType } from '@/modules/tickets/ticketCheckoutModel';

const PAID: PublicTicketType = { id: 'a', occurrenceId: null, name: 'Party', pricePence: 1000, status: 'on_sale', remaining: 30, salesOpenAt: null, salesCloseAt: null };
const CODE = '12345678'.slice(0, CODE_LENGTH);
const session = (email: string) => ({ user: { id: 'u-main', email } });
const ok = { data: {}, error: null };
const ME = { id: 'u-main', email: MAIN };
/** A swap that stays pending until the test lets it go. */
function gate() {
  let release!: (v: unknown) => void;
  const p = new Promise((r) => { release = r; });
  h.swap = () => p;
  return release;
}

beforeEach(() => {
  h.flagOn = true; h.imported = false; h.swapCalls = 0;
  h.swap = async () => session(MAIN);
  h.swapped.mockReset().mockReturnValue(false);
  h.verifyOtp.mockReset().mockResolvedValue(ok);
  h.getSession.mockReset().mockResolvedValue({ data: { session: null } });
  h.signInWithOtp.mockReset().mockResolvedValue(ok);
  h.checkout.mockReset().mockResolvedValue({ kind: 'redirect', url: 'https://checkout.stripe.com/x', orderId: 'o1' });
  h.claim.mockReset().mockResolvedValue({ status: 'not_applicable', profileId: null });
  h.auth.user = null; h.auth.authStatus = 'ready';
  sessionStorage.clear(); localStorage.clear();
  vi.stubGlobal('location', { ...window.location, origin: 'https://bachatacalendar.co.uk', assign: vi.fn() });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

// ---- EmailCodeProof ----------------------------------------------------------------------------
async function proofToVerify(onProven = vi.fn()) {
  render(<EmailCodeProof email={TYPED} onProven={onProven} />);
  fireEvent.click(screen.getByTestId('email-code-send'));
  const input = await screen.findByTestId('email-code-input');
  fireEvent.change(input, { target: { value: '12345678' } });
  fireEvent.click(screen.getByTestId('email-code-verify'));
  return onProven;
}

describe('EmailCodeProof', () => {
  it('flag on: onProven waits for the swap, and a null swap proves nothing', async () => {
    const release = gate();
    const onProven = await proofToVerify();
    await waitFor(() => expect(h.swapCalls).toBe(1));
    expect(onProven).not.toHaveBeenCalled();
    expect((screen.getByTestId('email-code-verify') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { release(null); });
    await waitFor(() => expect((screen.getByTestId('email-code-verify') as HTMLButtonElement).disabled).toBe(false));
    expect(onProven).not.toHaveBeenCalled();
    expect(screen.queryByText(/did not work/)).toBeNull();
  });
  it('flag on: a good swap proves', async () => {
    const onProven = await proofToVerify();
    await waitFor(() => expect(onProven).toHaveBeenCalledTimes(1));
  });
  it('flag on: a thrown swap stops without a wrong-code message', async () => {
    h.swap = async () => { throw new Error('boom'); };
    const onProven = await proofToVerify();
    await waitFor(() => expect(h.swapCalls).toBe(1));
    await waitFor(() => expect((screen.getByTestId('email-code-verify') as HTMLButtonElement).disabled).toBe(false));
    expect(onProven).not.toHaveBeenCalled();
    expect(screen.queryByText(/did not work/)).toBeNull();
  });
  it('flag off: the swap module is never imported or called', async () => {
    h.flagOn = false;
    const onProven = await proofToVerify();
    await waitFor(() => expect(onProven).toHaveBeenCalledTimes(1));
    expect(h.imported).toBe(false);
    expect(h.swapCalls).toBe(0);
  });
});

// ---- TicketPickerB1 ----------------------------------------------------------------------------
function mountPicker(codeStep: boolean) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/event/e1']}>
        <TicketPickerB1 seriesId="e1" occurrenceId={null} title="Coco Loco" dateLine="Wed 18 Nov, 9pm" onClose={vi.fn()} now={new Date('2026-11-04T12:00:00Z')} codeStep={codeStep} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
async function pickerToCode(codeStep: boolean) {
  if (codeStep) sessionStorage.setItem(CODE_STEP_KEY, JSON.stringify({ email: TYPED, mode: 'tickets', at: Date.now() - 61_000, wrong: 0 }));
  mountPicker(codeStep);
  fireEvent.click(await screen.findByLabelText('Add one Party'));
  fireEvent.click(screen.getByTestId('picker-continue'));
  if (codeStep) { await screen.findByText(`We sent it to ${TYPED}.`); return; }
  fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: TYPED } });
  fireEvent.click(screen.getByText('Continue', { selector: 'button[type="submit"]' }));
  await screen.findByLabelText('Digit 1');
}
const typeCode = () => fireEvent.change(screen.getByLabelText('Digit 1'), { target: { value: CODE } });

describe.each([[false], [true]])('TicketPickerB1 (codeStep=%s)', (codeStep) => {
  it('flag on: no payment while the swap is out, none when it is null', async () => {
    const release = gate();
    await pickerToCode(codeStep);
    typeCode();
    await waitFor(() => expect(h.swapCalls).toBe(1));
    expect(h.checkout).not.toHaveBeenCalled();
    await act(async () => { release(null); });
    await new Promise((r) => setTimeout(r, 50));
    expect(h.checkout).not.toHaveBeenCalled();
  });
  it('flag on: the payment body carries the MAIN email after a swap', async () => {
    await pickerToCode(codeStep);
    typeCode();
    await waitFor(() => expect(h.checkout).toHaveBeenCalledTimes(1));
    expect((h.checkout.mock.calls[0][0] as { buyer_email: string }).buyer_email).toBe(MAIN);
  });
  it('flag off: the swap module is never imported or called', async () => {
    h.flagOn = false;
    await pickerToCode(codeStep);
    typeCode();
    await waitFor(() => expect(h.checkout).toHaveBeenCalledTimes(1));
    expect((h.checkout.mock.calls[0][0] as { buyer_email: string }).buyer_email).toBe(TYPED);
    expect(h.imported).toBe(false);
    expect(h.swapCalls).toBe(0);
  });
});

describe('TicketPickerB1 lost reply (flag on)', () => {
  const lost = () => h.verifyOtp.mockResolvedValue({ data: {}, error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' } });
  it('a lost reply and a swapped session is a pass, paid as the main email', async () => {
    await pickerToCode(true);
    lost();
    h.getSession.mockResolvedValue({ data: { session: session(MAIN) } });
    h.swapped.mockImplementation((e: string) => e === TYPED);
    typeCode();
    await waitFor(() => expect(h.checkout).toHaveBeenCalledTimes(1));
    expect((h.checkout.mock.calls[0][0] as { buyer_email: string }).buyer_email).toBe(MAIN);
  });
  it('a lost reply and an unrelated session is still not a pass', async () => {
    await pickerToCode(true);
    lost();
    h.getSession.mockResolvedValue({ data: { session: session('other@example.com') } });
    typeCode();
    await new Promise((r) => setTimeout(r, 100));
    expect(h.checkout).not.toHaveBeenCalled();
    expect(h.swapCalls).toBe(0);
  });
});

// ---- JoinPage ----------------------------------------------------------------------------------
function mountJoin(url: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/invite/:token" element={<InviteRedeemPage />} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const joinRpc = () => h.rpc.mockImplementation(async (fn: string) => {
  const data = fn === 'organiser_invite_preview_v1' ? { status: 'open', organiser_name: 'Sensual Vibes', inviter_first_name: 'Ricky', email_hint: null }
    : fn === 'bind_organiser_invite_email_v1' ? { status: 'bound' } : fn === 'set_my_role_intent_v1' ? { ok: true, roles: [] } : fn === 'organiser_onboarding_status_v1' ? null : { ok: true, status: 'redeemed', organiser_id: 'o1', member_role: 'owner' };
  return { data, error: null };
});
async function joinToCode() {
  h.verifyOtp.mockImplementation(async () => { h.auth.user = ME; return { data: { user: { ...ME, email_confirmed_at: '2026-11-07T10:00:00Z', last_sign_in_at: null } }, error: null }; });
  mountJoin(`/invite/${TOKEN}`);
  fireEvent.change(await screen.findByTestId('join-email-input', undefined, { timeout: 4000 }), { target: { value: TYPED } });
  fireEvent.click(screen.getByTestId('join-send'));
  await waitFor(() => expect(document.querySelector('input[autocomplete="one-time-code"]')).toBeTruthy(), { timeout: 4000 });
  fireEvent.change(document.querySelector('input[autocomplete="one-time-code"]')!, { target: { value: '12345678' } });
}

describe('JoinPage', () => {
  beforeEach(() => { joinRpc(); });
  it('flag on: claimAtSignIn runs only after the swap resolves', async () => {
    const release = gate();
    await joinToCode();
    await waitFor(() => expect(h.swapCalls).toBe(1));
    expect(h.claim).not.toHaveBeenCalled();
    await act(async () => { release(session(MAIN)); });
    await waitFor(() => expect(h.claim).toHaveBeenCalledTimes(1));
  });
  it('flag on: a null swap calls nothing further', async () => {
    h.swap = async () => null;
    await joinToCode();
    await waitFor(() => expect(h.swapCalls).toBe(1));
    await new Promise((r) => setTimeout(r, 100));
    expect(h.claim).not.toHaveBeenCalled();
    expect(h.rpc.mock.calls.some((c) => c[0] === 'redeem_organiser_invite_v1')).toBe(false);
  });
  it('flag off: the swap module is never imported or called', async () => {
    h.flagOn = false;
    await joinToCode();
    await waitFor(() => expect(h.claim).toHaveBeenCalledTimes(1));
    expect(h.imported).toBe(false);
    expect(h.swapCalls).toBe(0);
  });
});

// ---- wasSwappedFrom (the real module) ----------------------------------------------------------
describe('wasSwappedFrom', () => {
  it('is true after a swap and false after sign-out', async () => {
    vi.resetModules();
    vi.doUnmock('@/lib/accountSwap');
    vi.doMock('@/integrations/supabase/client', () => ({
      supabase: {
        functions: { invoke: async () => ({ data: { ok: true, joined: true, token_hash: 'th', type: 'email' }, error: null }) },
        auth: {
          getSession: async () => ({ data: { session: { user: { id: 'u-second' } } } }),
          verifyOtp: async () => ({ data: { user: { id: 'u-main' }, session: { user: { id: 'u-main' } } }, error: null }),
        },
      },
    }));
    const real = await import('@/lib/accountSwap');
    real.__resetAccountSwapForTests();
    expect(real.wasSwappedFrom(TYPED)).toBe(false);
    const r = await real.settleAccountSwap({ user: { id: 'u-second', email: TYPED }, access_token: 'x' } as never, async () => undefined);
    expect(r).toBe('swapped');
    expect(real.wasSwappedFrom(` ${TYPED.toUpperCase()} `)).toBe(true);
    expect(real.wasSwappedFrom('someone@else.com')).toBe(false);
    real.forgetSettledSwaps();
    expect(real.wasSwappedFrom(TYPED)).toBe(false);
    vi.doUnmock('@/integrations/supabase/client');
  });
});
