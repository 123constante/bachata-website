// @vitest-environment jsdom
/**
 * Several emails, before switch-on A: settings and swap fixes.
 * Item 1 SignInEmails, item 2 DeleteEmailsNote, item 3 AddEmail joined notice,
 * item 4 accountSwap sign-out during an ask.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  user: { id: 'u1', email: 'main@x.co' as string | undefined, new_email: undefined as string | undefined },
  list: vi.fn(),
  remove: vi.fn(),
  rpc: vi.fn(),
  invoke: vi.fn(),
  chunkFail: false,
  swap: vi.fn(),
  signOut: vi.fn(),
  report: vi.fn(),
  // item 4: the real swap's supabase client
  askInvoke: vi.fn(),
  stored: null as null | { user: { id: string } },
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: h.user, session: {}, isLoading: false, authStatus: 'ready', signOut: h.signOut }),
}));
vi.mock('@/lib/accountSwap', async (orig) => {
  const real = await orig<typeof import('@/lib/accountSwap')>();
  return { ...real, settleAccountSwap: (...a: unknown[]) => h.swap(...a), setSwapPhase: vi.fn(), forgetSettledSwaps: vi.fn() };
});
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: (...a: unknown[]) => h.report(...a) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...a: unknown[]) => h.askInvoke(...a) },
    auth: { getSession: async () => ({ data: { session: h.stored }, error: null }), verifyOtp: vi.fn() },
  },
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }), updateUser: vi.fn(), getSession: async () => ({ data: { session: { user: { id: 'o1' } } } }) }, functions: { invoke: (...a: unknown[]) => h.invoke(...a) } }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string, args?: Record<string, unknown>) => {
    if (fn === 'my_signin_emails_v1') return { data: await h.list(), error: null };
    if (fn === 'remove_signin_email_v1') return { data: await h.remove(args), error: null };
    return { data: await h.rpc(fn, args), error: null };
  },
}));
vi.mock('@/lib/lazyWithRetry', async (orig) => {
  const real = await orig<typeof import('@/lib/lazyWithRetry')>();
  return { ...real, lazyWithRetry: (f: () => Promise<never>) => real.lazyWithRetry(() => (h.chunkFail ? Promise.reject(new Error('offline')) : f())) };
});

import SignInEmails from '../SignInEmails';
import DeleteEmailsNote from '../DeleteEmailsNote';
import { hasJoinedNotice, releaseJoinedNotice } from '@/lib/signinEmails';

const E = (n: number) => ({ user_id: `d${n}`, email: `${['ad', 'be', 'ce'][n - 1]}ded${n}@y.co`, joined_at: '2026-12-16T10:00:00Z' });
const ok = (count: number) => ({ ok: true, max_emails: 3, emails: Array.from({ length: count }, (_, i) => E(i + 1)) });
const wrap = (ui: ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);
const mount = () => render(wrap(<SignInEmails fallback={<div data-testid="today-email" />} />));
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
};

beforeEach(() => {
  h.chunkFail = false;
  h.user = { id: 'u1', email: 'main@x.co', new_email: undefined };
  h.list.mockReset().mockResolvedValue(ok(1));
  h.remove.mockReset().mockResolvedValue({ ok: true, removed_user_id: 'd1' });
  h.rpc.mockReset().mockResolvedValue(null);
  h.invoke.mockReset();
  h.swap.mockReset().mockResolvedValue('swapped');
  h.signOut.mockReset().mockResolvedValue(undefined);
  h.report.mockReset();
  h.askInvoke.mockReset();
  h.stored = null;
  releaseJoinedNotice(true);
});
afterEach(cleanup);

describe('item 1: Your emails', () => {
  it('remove: busy clears before the refetch ends, so the next sheet is usable', async () => {
    h.list.mockResolvedValueOnce(ok(2));
    mount();
    fireEvent.click((await screen.findAllByTestId('settings-signin-email-remove'))[0]);
    h.list.mockReturnValue(new Promise(() => undefined)); // the refetch never ends
    fireEvent.click(screen.getByText('Remove email'));
    await screen.findByTestId('settings-signin-emails-removed');
    fireEvent.click(screen.getByTestId('settings-signin-email-remove'));
    const confirm = (await screen.findByText('Remove email')) as HTMLButtonElement;
    expect(confirm.disabled).toBe(false);
  });

  it('first load failure: Change main email is still reachable, pending state included', async () => {
    h.user = { ...h.user, new_email: 'new@z.co' };
    h.list.mockRejectedValue(new Error('offline'));
    mount();
    await screen.findByTestId('settings-signin-emails-error');
    fireEvent.click(screen.getByTestId('settings-signin-email-change-main'));
    expect(await screen.findByTestId('change-main-pending')).toBeTruthy();
  });

  it('long email: the remove sheet text can break', async () => {
    mount();
    fireEvent.click(await screen.findByTestId('settings-signin-email-remove'));
    const p = (await screen.findByText(/will stop opening this account/)) as HTMLElement;
    expect(p.className).toContain('break-all');
  });

  it('the section boundary reports what it caught', async () => {
    h.chunkFail = true;
    mount();
    fireEvent.click(await screen.findByText('Add another email'));
    await screen.findByTestId('settings-signin-email-add-error');
    expect(h.report).toHaveBeenCalled();
    expect(h.report.mock.calls[0][0]).toBeInstanceOf(Error);
  });

  it('Change main email clears the add failure line', async () => {
    h.chunkFail = true;
    mount();
    fireEvent.click(await screen.findByText('Add another email'));
    await screen.findByTestId('settings-signin-email-add-error');
    h.chunkFail = false;
    fireEvent.click(screen.getByText('Change main email'));
    await screen.findByLabelText('Your new email');
    expect(screen.queryByTestId('settings-signin-email-add-error')).toBeNull();
  });
});

describe('item 2: delete page note', () => {
  it('no main email: the note does not start with " and "', async () => {
    h.user = { ...h.user, email: undefined };
    render(wrap(<DeleteEmailsNote />));
    const note = await screen.findByTestId('delete-signin-emails-note');
    const line = note.querySelectorAll('p')[0].textContent ?? '';
    expect(line.startsWith(' and')).toBe(false);
    expect(line.startsWith('ad')).toBe(true);
  });

  it('with a main email: both names, joined by and', async () => {
    h.list.mockResolvedValue(ok(2));
    render(wrap(<DeleteEmailsNote />));
    const note = await screen.findByTestId('delete-signin-emails-note');
    expect(note.querySelectorAll('p')[0].textContent).toMatch(/^ma\S+, ad\S+ and be\S+ will all stop opening it\.$/);
  });
});

describe('item 3: joined notice around a lost-reply swap', () => {
  const ACC = [
    { user_id: 'u1', is_me: true, kept: false, display_name: 'Ana Main', email_masked: 'x', last_used_at: '2026-12-16T10:00:00Z' },
    { user_id: 'o1', is_me: false, kept: true, display_name: null, email_masked: 'y', last_used_at: null },
  ];
  const toKeep = async () => {
    const names: Record<string, () => unknown> = {
      request_signin_email_v1: () => ({ ok: true, expires_at: 'x' }),
      confirm_signin_email_v1: () => ({ ok: true, other_user_id: 'o1' }),
      join_preview_signin_email_v1: () => ({ ok: true, kept_user_id: 'o1', can_join: true, refusals: [], accounts: ACC }),
      join_signin_email_v1: () => { throw new Error('net'); },
    };
    h.rpc.mockImplementation(async (fn: string) => (names[fn] ? names[fn]() : null));
    h.invoke.mockResolvedValue({ data: { ok: true, other_user_id: 'o1' }, error: null });
    mount();
    fireEvent.click(await screen.findByText('Add another email'));
    await screen.findByTestId('add-email');
    fireEvent.change(screen.getByLabelText('Your other email'), { target: { value: 'other@z.co' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    await screen.findByText('Enter the code');
    '123456'.split('').forEach((d, i) => fireEvent.change(screen.getByLabelText(`Digit ${i + 1}`), { target: { value: d } }));
    fireEvent.click(screen.getByRole('button', { name: 'Check code' }));
    await screen.findByText('We keep this one');
  };

  it('the notice is set before the swap runs, so a remount during it sees it', async () => {
    await toKeep();
    const d = deferred<string>();
    h.swap.mockReturnValue(d.promise);
    fireEvent.click(screen.getByRole('button', { name: 'Join my profiles' }));
    await waitFor(() => expect(h.swap).toHaveBeenCalledTimes(1));
    expect(hasJoinedNotice()).toBe(true);
    await act(async () => { d.resolve('swapped'); });
    await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
    expect(hasJoinedNotice()).toBe(true);
  });

  it('a swap that does not happen releases the notice', async () => {
    await toKeep();
    h.swap.mockResolvedValue('none');
    fireEvent.click(screen.getByRole('button', { name: 'Join my profiles' }));
    await screen.findByRole('alert');
    expect(hasJoinedNotice()).toBe(false);
  });
});

describe('item 4: sign-out while an ask is in flight', () => {
  it('a late joined:false does not settle the id again', async () => {
    const real = await vi.importActual<typeof import('@/lib/accountSwap')>('@/lib/accountSwap');
    real.__resetAccountSwapForTests();
    const session = { access_token: 'a.e30.b', user: { id: 'u9', email: 'x@y.co' } } as never;
    h.stored = { user: { id: 'u9' } };
    const d = deferred<unknown>();
    h.askInvoke.mockReturnValueOnce(d.promise);
    const first = real.settleAccountSwap(session, async () => undefined);
    await waitFor(() => expect(h.askInvoke).toHaveBeenCalledTimes(1));
    real.forgetSettledSwaps(); // SIGNED_OUT while the ask is out
    d.resolve({ data: { ok: true, joined: false }, error: null });
    expect(await first).toBe('none');
    h.askInvoke.mockResolvedValueOnce({ data: { ok: true, joined: false }, error: null });
    await real.settleAccountSwap(session, async () => undefined);
    expect(h.askInvoke).toHaveBeenCalledTimes(2);
  });

  it('with no sign-out, joined:false still settles (asked once)', async () => {
    const real = await vi.importActual<typeof import('@/lib/accountSwap')>('@/lib/accountSwap');
    real.__resetAccountSwapForTests();
    const session = { access_token: 'a.e30.b', user: { id: 'u8', email: 'x@y.co' } } as never;
    h.stored = { user: { id: 'u8' } };
    h.askInvoke.mockResolvedValue({ data: { ok: true, joined: false }, error: null });
    await real.settleAccountSwap(session, async () => undefined);
    await real.settleAccountSwap(session, async () => undefined);
    expect(h.askInvoke).toHaveBeenCalledTimes(1);
  });
});
