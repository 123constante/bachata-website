// @vitest-environment jsdom
/**
 * Several emails C4a: "Change main email" (full screen) and the delete-page note.
 * Table: switch OFF (old form, no note, no RPC); ON: dialog opens, button disabled/enabled,
 * same address, already-added address, send ok, send fails, double tap; note with 0, 1, 2 added, disabled, error.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  on: true,
  user: { id: 'u1', email: 'main@x.co', new_email: undefined as string | undefined },
  list: vi.fn(),
  update: vi.fn(),
  calls: [] as string[],
}));

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'severalEmails' ? h.on : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: h.user, session: {}, isLoading: false, authStatus: 'ready', signOut: vi.fn() }),
}));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/hooks/useMyProfileVisibility', () => ({ useMyProfileVisibility: () => ({ status: 'visible', refetch: vi.fn() }) }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ auth: { updateUser: (...a: unknown[]) => h.update(...a), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) } }),
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => {
    h.calls.push(fn);
    if (fn === 'my_account_erase_check_v1') return { data: { can_erase: true, blockers: [], code: null }, error: null };
    if (fn === 'my_signin_emails_v1') return { data: await h.list(), error: null };
    return { data: null, error: null };
  },
}));

import SignInEmails from '../SignInEmails';
import DeleteEmailsNote from '../DeleteEmailsNote';
import AccountSettings from '@/pages/AccountSettings';

const E = (n: number) => ({ user_id: `d${n}`, email: `${['ad', 'be'][n - 1]}ded${n}@y.co`, joined_at: '2026-12-16T10:00:00Z' });
const ok = (count: number) => ({ ok: true, max_emails: 3, emails: Array.from({ length: count }, (_, i) => E(i + 1)) });
const wrap = (ui: ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);
const FALLBACK = <input aria-label="new main" data-testid="today-email" />;

beforeEach(() => {
  h.on = true;
  h.calls = [];
  h.user = { id: 'u1', email: 'main@x.co', new_email: undefined };
  h.list.mockReset().mockResolvedValue(ok(1));
  h.update.mockReset().mockResolvedValue({ error: null });
});
afterEach(cleanup);

describe('Change main email', () => {
  const open = async () => {
    render(wrap(<SignInEmails fallback={FALLBACK} />));
    fireEvent.click(await screen.findByTestId('settings-signin-email-change-main'));
    return (await screen.findByLabelText('Your new email')) as HTMLInputElement;
  };
  const send = () => screen.getByRole('button', { name: /Send links|Sending/ }) as HTMLButtonElement;
  const type = (input: HTMLElement, v: string) => fireEvent.change(input, { target: { value: v } });

  it('opens the full-screen dialog, not the old form', async () => {
    await open();
    expect(screen.getByRole('heading', { name: 'Change main email' })).toBeTruthy();
    expect(screen.getByText(/Your main email is .*Our emails go there\./)).toBeTruthy();
    expect(screen.getByText('Same as today: you open one link in each inbox.')).toBeTruthy();
    expect(screen.queryByTestId('today-email')).toBeNull();
    expect(h.update).not.toHaveBeenCalled();
  });

  it('button is disabled until a different, plausible address is typed', async () => {
    const input = await open();
    expect(send().disabled).toBe(true);
    type(input, 'nope');
    expect(send().disabled).toBe(true);
    type(input, 'new@z.co');
    expect(send().disabled).toBe(false);
  });

  it('same address as today: disabled with the existing line, no call', async () => {
    const input = await open();
    type(input, 'MAIN@x.co');
    expect(send().disabled).toBe(true);
    expect(screen.getByText("That's the email you already use. Type a new one.")).toBeTruthy();
    fireEvent.click(send());
    expect(h.update).not.toHaveBeenCalled();
  });

  it('address already in the added list: refused, no call', async () => {
    const input = await open();
    type(input, 'ADDED1@y.co');
    expect(screen.getByText('That email is already on this account.')).toBeTruthy();
    expect(send().disabled).toBe(true);
    fireEvent.click(send());
    expect(h.update).not.toHaveBeenCalled();
  });

  it('send ok shows the pending message', async () => {
    const input = await open();
    type(input, 'new@z.co');
    fireEvent.click(send());
    expect(await screen.findByTestId('change-main-pending')).toBeTruthy();
    expect(screen.getByTestId('change-main-pending').textContent).toContain('Almost there: check both inboxes.');
    expect(h.update).toHaveBeenCalledWith({ email: 'new@z.co' });
  });

  it('send fails: failure line, typed text stays', async () => {
    h.update.mockResolvedValue({ error: new Error('x') });
    const input = await open();
    type(input, 'new@z.co');
    fireEvent.click(send());
    expect(await screen.findByTestId('change-main-error')).toBeTruthy();
    expect(input.value).toBe('new@z.co');
  });

  it('send throws: failure line, typed text stays', async () => {
    h.update.mockRejectedValue(new Error('offline'));
    const input = await open();
    type(input, 'new@z.co');
    fireEvent.click(send());
    expect(await screen.findByTestId('change-main-error')).toBeTruthy();
    expect(input.value).toBe('new@z.co');
  });

  it('double tap sends one call', async () => {
    let done!: (v: unknown) => void;
    h.update.mockReturnValue(new Promise((r) => { done = r; }));
    const input = await open();
    type(input, 'new@z.co');
    fireEvent.click(send());
    fireEvent.click(send());
    await waitFor(() => expect(send().textContent).toBe('Sending\u2026'));
    expect(h.update).toHaveBeenCalledTimes(1);
    done({ error: null });
    await screen.findByTestId('change-main-pending');
  });

  it('close mid-request sets no state after unmount', async () => {
    let done!: (v: unknown) => void;
    h.update.mockReturnValue(new Promise((r) => { done = r; }));
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const input = await open();
    type(input, 'new@z.co');
    fireEvent.click(send());
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByLabelText('Your new email')).toBeNull());
    done({ error: null });
    await new Promise((r) => setTimeout(r, 10));
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });

  it('Escape closes it', async () => {
    const input = await open();
    fireEvent.keyDown(input, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByLabelText('Your new email')).toBeNull());
  });
});

describe('Delete page note', () => {
  const note = () => render(wrap(<DeleteEmailsNote />));

  it('0 added: nothing', async () => {
    h.list.mockResolvedValue(ok(0));
    const { container } = note();
    await waitFor(() => expect(h.calls).toContain('my_signin_emails_v1'));
    await new Promise((r) => setTimeout(r, 10));
    expect(container.textContent).toBe('');
  });

  it('1 added: both', async () => {
    note();
    expect(await screen.findByText('Both emails are on this account')).toBeTruthy();
    expect(screen.getByText(/will both stop opening it\./).textContent).toContain(' and ');
    expect(screen.getByText('Sign in with either one within 30 days to undo.')).toBeTruthy();
  });

  it('2 added: all', async () => {
    h.list.mockResolvedValue(ok(2));
    note();
    expect(await screen.findByText('All your emails are on this account')).toBeTruthy();
    expect(screen.getByText(/will all stop opening it\./).textContent).toMatch(/, .* and /);
    expect(screen.getByText('Sign in with any one within 30 days to undo.')).toBeTruthy();
  });

  it('server switch off: nothing', async () => {
    h.list.mockResolvedValue({ ok: false, error: 'disabled' });
    const { container } = note();
    await waitFor(() => expect(h.calls).toContain('my_signin_emails_v1'));
    await new Promise((r) => setTimeout(r, 10));
    expect(container.textContent).toBe('');
  });

  it('error: nothing', async () => {
    h.list.mockResolvedValue({ ok: false, error: 'not_signed_in' });
    const { container } = note();
    await waitFor(() => expect(h.calls).toContain('my_signin_emails_v1'));
    await new Promise((r) => setTimeout(r, 10));
    expect(container.textContent).toBe('');
  });
});

describe('Page mounts', () => {
  it('switch OFF: delete page has no note and no RPC', async () => {
    h.on = false;
    render(wrap(<AccountSettings view="delete" />));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue deleting' }));
    expect(await screen.findByTestId('delete-lost')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('delete-signin-emails-note')).toBeNull();
    expect(h.calls).not.toContain('my_signin_emails_v1');
  });

  it('switch ON: delete page shows the note above the controls', async () => {
    render(wrap(<AccountSettings view="delete" />));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue deleting' }));
    expect(await screen.findByTestId('delete-signin-emails-note')).toBeTruthy();
  });

  it('switch OFF: settings page keeps today\u2019s form, no RPC', async () => {
    h.on = false;
    render(wrap(<AccountSettings view="home" />));
    expect(await screen.findByTestId('settings-email')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 20));
    expect(h.calls).not.toContain('my_signin_emails_v1');
  });
});
