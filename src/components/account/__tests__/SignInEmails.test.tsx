// @vitest-environment jsdom
/**
 * Several emails C2: "Your emails" on Account settings. Table of states:
 * loading; error then retry; disabled shows EmailSection; 1, 2, 3 emails; add
 * button with/without onAdd and at max; remove ok, not_joined, failure, double
 * tap; switch OFF renders today's section and calls no RPC.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  on: true,
  user: { id: 'u1', email: 'main@x.co', new_email: undefined as string | undefined },
  list: vi.fn(),
  remove: vi.fn(),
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
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ auth: { updateUser: vi.fn() } }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string, args?: Record<string, unknown>) => {
    h.calls.push(fn);
    if (fn === 'my_signin_emails_v1') return { data: await h.list(), error: null };
    if (fn === 'remove_signin_email_v1') return { data: await h.remove(args), error: null };
    return { data: null, error: null };
  },
}));

import SignInEmails, { REMOVE_FAILED } from '../SignInEmails';
import AccountSettings from '@/pages/AccountSettings';

const E = (n: number) => ({ user_id: `d${n}`, email: `added${n}@y.co`, joined_at: '2026-12-16T10:00:00Z' });
const ok = (count: number) => ({ ok: true, max_emails: 3, emails: Array.from({ length: count }, (_, i) => E(i + 1)) });

const wrap = (ui: ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);
const mount = (onAdd?: () => void) => render(wrap(<SignInEmails fallback={<p data-testid="today-email">today</p>} onAdd={onAdd} />));
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
};

beforeEach(() => {
  h.on = true;
  h.calls = [];
  h.list.mockReset().mockResolvedValue(ok(1));
  h.remove.mockReset().mockResolvedValue({ ok: true, removed_user_id: 'd1' });
});
afterEach(cleanup);

describe('Your emails: states', () => {
  it('loading: title then three skeleton bars', () => {
    h.list.mockReturnValue(new Promise(() => undefined));
    mount();
    expect(screen.getByText('Your emails')).toBeTruthy();
    expect(screen.getByTestId('settings-signin-emails-loading').children).toHaveLength(3);
  });

  it('error then retry', async () => {
    h.list.mockResolvedValueOnce({ ok: false, error: 'not_signed_in' });
    mount();
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('We couldn\u2019t load your emails. Check your connection.');
    h.list.mockResolvedValueOnce(ok(0));
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByTestId('settings-signin-email-main')).toBeTruthy();
  });

  it('a throw is the error state too', async () => {
    h.list.mockRejectedValueOnce(new Error('offline'));
    mount();
    expect(await screen.findByTestId('settings-signin-emails-error')).toBeTruthy();
  });

  it('disabled (server switch off) shows today\u2019s EmailSection', async () => {
    h.list.mockResolvedValue({ ok: false, error: 'disabled' });
    mount();
    expect(await screen.findByTestId('today-email')).toBeTruthy();
    expect(screen.queryByText('Your emails')).toBeNull();
  });

  const TABLE = [
    { added: 0, onAdd: false, rows: 0, add: false, hint: false, limit: false },
    { added: 0, onAdd: true, rows: 0, add: true, hint: true, limit: false },
    { added: 1, onAdd: false, rows: 1, add: false, hint: false, limit: true },
    { added: 1, onAdd: true, rows: 1, add: true, hint: false, limit: true },
    { added: 2, onAdd: true, rows: 2, add: false, hint: false, limit: true },
  ];
  for (const t of TABLE) {
    it(`${t.added + 1} email(s), onAdd ${t.onAdd ? 'given' : 'absent'}`, async () => {
      h.list.mockResolvedValue(ok(t.added));
      mount(t.onAdd ? vi.fn() : undefined);
      const main = await screen.findByTestId('settings-signin-email-main');
      expect(main.textContent).toContain('ma\u2022\u2022\u2022\u2022@x.co');
      expect(main.textContent).toContain('Main email \u00b7 our emails go here');
      expect(within(main).getByText('Main')).toBeTruthy();
      const rows = screen.queryAllByTestId('settings-signin-email-row');
      expect(rows).toHaveLength(t.rows);
      rows.forEach((r) => {
        expect(r.textContent).toContain('Added 16 Dec');
        expect(r.textContent).not.toContain('added');
      });
      expect(!!screen.queryByText('Add another email')).toBe(t.add);
      expect(!!screen.queryByText('Have tickets under another email? Add it here.')).toBe(t.hint);
      expect(!!screen.queryByText('Up to 3 emails. At 3 the add button goes away.')).toBe(t.limit);
      expect(screen.getByText('Sign in with any of these. They all open this account.')).toBeTruthy();
    });
  }

  it('add button calls onAdd', async () => {
    const onAdd = vi.fn();
    h.list.mockResolvedValue(ok(0));
    mount(onAdd);
    fireEvent.click(await screen.findByText('Add another email'));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('Change main email toggles today\u2019s EmailSection below', async () => {
    mount();
    const btn = await screen.findByText('Change main email');
    expect(screen.queryByTestId('today-email')).toBeNull();
    fireEvent.click(btn);
    expect(screen.getByTestId('today-email')).toBeTruthy();
    fireEvent.click(btn);
    expect(screen.queryByTestId('today-email')).toBeNull();
  });
});

describe('Your emails: remove', () => {
  const openSheet = async () => {
    fireEvent.click(await screen.findByText('Remove'));
    return screen.findByText('Remove this email?');
  };

  for (const [name, reply] of [['ok', { ok: true, removed_user_id: 'd1' }], ['not_joined', { ok: false, error: 'not_joined' }]] as const) {
    it(`${name}: closes, refetches, shows the removed line`, async () => {
      mount();
      await openSheet();
      expect(screen.getByText('ad\u2022\u2022\u2022\u2022@y.co will stop opening this account. Your tickets and profile stay here.')).toBeTruthy();
      h.remove.mockResolvedValueOnce(reply);
      h.list.mockResolvedValue(ok(0));
      fireEvent.click(screen.getByText('Remove email'));
      const status = await screen.findByRole('status');
      expect(status.textContent).toBe('Removed. ad\u2022\u2022\u2022\u2022@y.co no longer opens this account.');
      await waitFor(() => expect(screen.queryByText('Remove this email?')).toBeNull());
      await waitFor(() => expect(screen.queryAllByTestId('settings-signin-email-row')).toHaveLength(0));
      expect(h.remove).toHaveBeenCalledWith({ p_doorway_user_id: 'd1' });
    });
  }

  it('failure: sheet stays open with the alert', async () => {
    mount();
    await openSheet();
    h.remove.mockResolvedValueOnce({ ok: false, error: 'not_signed_in' });
    fireEvent.click(screen.getByText('Remove email'));
    expect((await screen.findByTestId('settings-signin-email-remove-error')).textContent).toBe(REMOVE_FAILED);
    expect(screen.getByText('Remove this email?')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('double tap: one call, both buttons disabled, cannot close while removing', async () => {
    mount();
    await openSheet();
    const d = deferred<unknown>();
    h.remove.mockReturnValueOnce(d.promise);
    const confirm = screen.getByText('Remove email') as HTMLButtonElement;
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(confirm.disabled).toBe(true));
    expect((screen.getByText('Keep it') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.getByText('Remove this email?')).toBeTruthy();
    await act(async () => { d.resolve({ ok: true, removed_user_id: 'd1' }); });
    expect(h.remove).toHaveBeenCalledTimes(1);
  });

  it('Keep it closes with no call', async () => {
    mount();
    await openSheet();
    fireEvent.click(screen.getByText('Keep it'));
    await waitFor(() => expect(screen.queryByText('Remove this email?')).toBeNull());
    expect(h.remove).not.toHaveBeenCalled();
  });
});

describe('Account settings mount', () => {
  const page = () => render(wrap(<AccountSettings view="home" />));

  it('switch OFF: today\u2019s EmailSection, no sign-in emails RPC', async () => {
    h.on = false;
    page();
    expect(await screen.findByTestId('settings-email')).toBeTruthy();
    expect(screen.queryByTestId('settings-signin-emails')).toBeNull();
    await new Promise((r) => setTimeout(r, 20));
    expect(h.calls).not.toContain('my_signin_emails_v1');
  });

  it('switch ON: Your emails replaces EmailSection at the top, no add button (no onAdd yet)', async () => {
    page();
    expect(await screen.findByTestId('settings-signin-email-main')).toBeTruthy();
    expect(screen.queryByTestId('settings-email')).toBeNull();
    expect(screen.queryByText('Add another email')).toBeNull();
    expect(h.calls).toContain('my_signin_emails_v1');
  });
});
