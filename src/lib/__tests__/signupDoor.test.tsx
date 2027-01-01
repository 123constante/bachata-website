// @vitest-environment jsdom
// Way-in label (docs/briefs/BRIEF-signup-door-web): what each sender puts in `options.data`, switch on and off.
// Which screen names which door is pinned in signupDoor.source.test.ts.
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ signInWithOtp: vi.fn(), flags: {} as Record<string, boolean> }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signInWithOtp: m.signInWithOtp, verifyOtp: vi.fn(), getSession: vi.fn(async () => ({ data: { session: null } })) }, rpc: vi.fn(async () => ({ data: {}, error: null })) },
}));
vi.mock('@/lib/buyerOnboardingFlag', () => ({ BUYER_ONBOARDING_ENABLED: true }));
vi.mock('@/lib/featureFlags', () => ({ flags: m.flags }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, signOut: vi.fn(), authStatus: 'ready' }) }));
vi.mock('@/modules/tickets/ticketCheckoutApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/tickets/ticketCheckoutApi')>()),
  fetchPublicTicketTypes: vi.fn(async () => [{ id: 'a', occurrenceId: null, name: 'Party', pricePence: 1000, status: 'on_sale', remaining: 30, salesOpenAt: null, salesCloseAt: null }]),
}));

import SignInDoor from '@/components/auth/SignInDoor';
import { useEmailCodeSignIn } from '@/hooks/useEmailCodeSignIn';
import { sendJoinCode } from '@/modules/admin-organisers/join/joinApi';
import { EmailCodeProof } from '@/modules/organiser/shared/components/EmailCodeProof';
import { TicketPickerB1 } from '@/modules/tickets/TicketPickerB1';

const EMAIL = 'ada@example.com';
const options = () => m.signInWithOtp.mock.calls.at(-1)?.[0].options;

beforeEach(() => {
  m.flags.signupDoor = true;
  localStorage.clear();
  sessionStorage.clear();
  m.signInWithOtp.mockReset().mockResolvedValue({ data: {}, error: null });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('the shared hook', () => {
  const send = async (createUser: boolean, data?: Record<string, unknown>, door?: 'ticket_link') => {
    const hook = renderHook(() => useEmailCodeSignIn({ surface: 'door_invite', door })).result;
    await act(async () => { await hook.current.send({ email: EMAIL, createUser, data }); });
    return options();
  };

  it('labels with its surface and keeps the other data', async () => {
    expect((await send(true, { first_name: 'Ada' })).data).toEqual({ first_name: 'Ada', signup_door: 'door_invite' });
  });

  it('a send with no other data (a resend) carries the current door', async () => {
    expect((await send(true)).data).toEqual({ signup_door: 'door_invite' });
  });

  it('a named door wins over the surface', async () => {
    expect((await send(true, undefined, 'ticket_link')).data).toEqual({ signup_door: 'ticket_link' });
  });

  it('a send that cannot create an account has no door', async () => {
    expect((await send(false)).data).toBeUndefined();
  });

  it('switch off: no door, other data untouched', async () => {
    m.flags.signupDoor = false;
    expect((await send(true, { first_name: 'Ada' })).data).toEqual({ first_name: 'Ada' });
    expect((await send(true)).data).toBeUndefined();
  });

  it('no signal: the result is the same as before', async () => {
    m.signInWithOtp.mockResolvedValue({ data: {}, error: { message: 'Failed to fetch', status: 0 } });
    const hook = renderHook(() => useEmailCodeSignIn({ surface: 'auth_page' })).result;
    let result = '';
    await act(async () => { result = await hook.current.send({ email: EMAIL, createUser: true }); });
    expect(result).toBe('error');
  });

  it.each([['ticket_link', 'ticket_link'], [undefined, 'door_invite']] as const)('the sign-in box passes door=%s on as %s', async (door, sent) => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><SignInDoor place="inline" title="Sign in" surface="door_invite" door={door} prefill={false} /></MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: EMAIL } });
    fireEvent.submit(screen.getByRole('textbox').closest('form')!);
    await waitFor(() => expect(options()?.data).toEqual({ signup_door: sent }));
  });
});

describe('the organiser invite send', () => {
  const ROLES = { role_intent: expect.any(Array), user_type: 'organiser' };
  it.each([[true, { ...ROLES, signup_door: 'organiser_invite' }], [false, ROLES]])('switch %s', async (on, data) => {
    m.flags.signupDoor = on;
    await sendJoinCode(EMAIL, 'tok');
    expect(options().data).toStrictEqual(data);
  });
});

describe('the code box', () => {
  const ROLES = { role_intent: ['organiser'], user_type: 'organiser' };
  const send = async (createUser: boolean) => {
    render(<EmailCodeProof email={EMAIL} onProven={vi.fn()} createUser={createUser} door="organiser_claim" />);
    await act(async () => { fireEvent.click(screen.getByTestId('email-code-send')); });
    return options();
  };

  it('labels an account-creating send and keeps the roles', async () => {
    expect((await send(true)).data).toEqual({ ...ROLES, signup_door: 'organiser_claim' });
  });

  it('switch off: the roles only', async () => {
    m.flags.signupDoor = false;
    expect((await send(true)).data).toStrictEqual(ROLES);
  });

  it('proving an existing account sends no data', async () => {
    expect((await send(false)).data).toBeUndefined();
  });
});

describe.each([true, false])('the ticket send, saved code step %s', (codeStep) => {
  it.each([[true, { signup_door: 'ticket_buy' }], [false, undefined]])('switch %s', async (on, data) => {
    m.flags.signupDoor = on;
    // The picker only sells on an origin checkout accepts.
    vi.stubGlobal('location', { ...window.location, origin: 'https://bachatacalendar.co.uk', assign: vi.fn() });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><TicketPickerB1 seriesId="e1" occurrenceId={null} title="Party" dateLine="Wed" onClose={vi.fn()} codeStep={codeStep} /></MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByLabelText('Add one Party'));
    fireEvent.click(screen.getByTestId('picker-continue'));
    fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: EMAIL } });
    fireEvent.click(screen.getByText('Continue', { selector: 'button[type="submit"]' }));
    await waitFor(() => expect(m.signInWithOtp).toHaveBeenCalledTimes(1));
    expect(options()).toMatchObject({ shouldCreateUser: true });
    expect(options().data).toStrictEqual(data);
  });
});
