// @vitest-environment jsdom
/**
 * Several emails C2: "Your emails" on Account settings. Table of states:
 * loading; error then retry; disabled shows EmailSection; 1, 2, 3 emails; add
 * add button (no flag prop) and at max; remove ok, not_joined, failure, double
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
  rpc: vi.fn(),
  invoke: vi.fn(),
  calls: [] as string[],
  chunkFail: false,
  swap: vi.fn(),
  signOut: vi.fn(),
  phase: vi.fn(),
  authCb: null as null | ((e: string) => void),
}));

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'severalEmails' ? h.on : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: h.user, session: {}, isLoading: false, authStatus: 'ready', signOut: h.signOut }),
}));
vi.mock('@/lib/accountSwap', async (orig) => {
  const real = await orig<typeof import('@/lib/accountSwap')>();
  return { ...real, settleAccountSwap: (...a: unknown[]) => h.swap(...a), setSwapPhase: (...a: unknown[]) => h.phase(...a), forgetSettledSwaps: vi.fn() };
});
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/hooks/useMyProfileVisibility', () => ({ useMyProfileVisibility: () => ({ status: 'visible', refetch: vi.fn() }) }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ auth: { onAuthStateChange: (cb: (e: string) => void) => { h.authCb = cb; return { data: { subscription: { unsubscribe: vi.fn() } } }; }, updateUser: vi.fn(), getSession: async () => ({ data: { session: { user: { id: 'o1' } } } }) }, functions: { invoke: (...a: unknown[]) => h.invoke(...a) } }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string, args?: Record<string, unknown>) => {
    h.calls.push(fn);
    if (fn === 'my_signin_emails_v1') return { data: await h.list(), error: null };
    if (fn === 'remove_signin_email_v1') return { data: await h.remove(args), error: null };
    return { data: await h.rpc(fn, args), error: null };
  },
}));

vi.mock('@/lib/lazyWithRetry', async (orig) => {
  const real = await orig<typeof import('@/lib/lazyWithRetry')>();
  return { ...real, lazyWithRetry: (f: () => Promise<never>) => real.lazyWithRetry(() => (h.chunkFail ? Promise.reject(new Error('offline')) : f())) };
});

import SignInEmails, { REMOVE_FAILED } from '../SignInEmails';
import AccountSettings from '@/pages/AccountSettings';
import { hasJoinedNotice, releaseJoinedNotice, setJoinedNotice } from '@/lib/signinEmails';

// Distinct first two letters, so no two masks collide (collisions have their own tests).
const E = (n: number) => ({ user_id: `d${n}`, email: `${['ad', 'be', 'ce'][n - 1]}ded${n}@y.co`, joined_at: '2026-12-16T10:00:00Z' });
const ok = (count: number) => ({ ok: true, max_emails: 3, emails: Array.from({ length: count }, (_, i) => E(i + 1)) });

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: ReactNode, client: QueryClient = newClient()) => (
  <QueryClientProvider client={client}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);
const FALLBACK = <input aria-label="new main" data-testid="today-email" />;
const mount = (client: QueryClient = newClient()) => {
  const r = render(wrap(<SignInEmails fallback={FALLBACK} />, client));
  return { ...r, client, again: () => r.rerender(wrap(<SignInEmails fallback={FALLBACK} />, client)) };
};
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
};

beforeEach(() => {
  h.on = true;
  h.chunkFail = false;
  h.calls = [];
  h.user = { id: 'u1', email: 'main@x.co', new_email: undefined };
  h.list.mockReset().mockResolvedValue(ok(1));
  h.remove.mockReset().mockResolvedValue({ ok: true, removed_user_id: 'd1' });
  h.rpc.mockReset().mockResolvedValue(null);
  h.invoke.mockReset();
  h.swap.mockReset().mockResolvedValue('swapped');
  h.signOut.mockReset().mockResolvedValue(undefined);
  h.phase.mockReset();
  releaseJoinedNotice(true);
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
    { added: 0, rows: 0, add: true, hint: true, limit: false },
    { added: 1, rows: 1, add: true, hint: false, limit: 'Up to 3 emails. At 3 the add button goes away.' },
    { added: 2, rows: 2, add: false, hint: false, limit: 'Up to 3 emails. At 3 the add button goes away.' },
  ];
  for (const t of TABLE) {
    it(`${t.added + 1} email(s)`, async () => {
      h.list.mockResolvedValue(ok(t.added));
      mount();
      const main = await screen.findByTestId('settings-signin-email-main');
      expect(main.textContent).toContain('ma\u2022\u2022\u2022\u2022@x.co');
      expect(main.textContent).toContain('Main email \u00b7 our emails go here');
      expect(within(main).getByText('Main')).toBeTruthy();
      const rows = screen.queryAllByTestId('settings-signin-email-row');
      expect(rows).toHaveLength(t.rows);
      rows.forEach((r) => {
        expect(r.textContent).toContain('Added 16 Dec');
        expect(r.textContent).not.toMatch(/ded\d@/);
      });
      expect(!!screen.queryByText('Add another email')).toBe(t.add);
      expect(!!screen.queryByText('Have tickets under another email? Add it here.')).toBe(t.hint);
      const limit = screen.queryByTestId('settings-signin-emails-limit');
      expect(limit?.textContent ?? false).toBe(t.limit);
      expect(screen.getByText('Sign in with any of these. They all open this account.')).toBeTruthy();
    });
  }

  it('add button opens the full-screen add flow', async () => {
    h.list.mockResolvedValue(ok(0));
    mount();
    fireEvent.click(await screen.findByText('Add another email'));
    expect(await screen.findByTestId('add-email')).toBeTruthy();
  });

  it('Change main email opens the full-screen dialog and X closes it', async () => {
    mount();
    fireEvent.click(await screen.findByText('Change main email'));
    expect(await screen.findByLabelText('Your new email')).toBeTruthy();
    expect(screen.queryByTestId('today-email')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByLabelText('Your new email')).toBeNull());
  });

  it('a pending main email change stays closed on arrival and shows on tap', async () => {
    h.user = { ...h.user, new_email: 'new@z.co' };
    mount();
    const link = await screen.findByText('Change main email');
    expect(screen.queryByLabelText('Your new email')).toBeNull();
    fireEvent.click(link);
    expect(await screen.findByTestId('change-main-pending')).toBeTruthy();
  });

  it('fix 7: Change main email link is centred', async () => {
    mount();
    expect((await screen.findByText('Change main email')).className).toContain('justify-center');
  });
});

describe('Your emails: masks that collide', () => {
  it('fix 2: main and an added email that mask the same get longer prefixes everywhere', async () => {
    h.list.mockResolvedValue({ ok: true, max_emails: 3, emails: [{ ...E(1), email: 'maria@x.co' }] });
    mount();
    const main = await screen.findByTestId('settings-signin-email-main');
    expect(main.textContent).toContain('mai\u2022\u2022\u2022\u2022@x.co');
    const row = screen.getByTestId('settings-signin-email-row');
    expect(row.textContent).toContain('mar\u2022\u2022\u2022\u2022@x.co');
    fireEvent.click(screen.getByText('Remove'));
    expect(await screen.findByText('mar\u2022\u2022\u2022\u2022@x.co will stop opening this account. Your tickets and profile stay here.')).toBeTruthy();
    h.list.mockResolvedValue(ok(0));
    fireEvent.click(screen.getByText('Remove email'));
    expect((await screen.findByRole('status')).textContent).toBe('Removed. mar\u2022\u2022\u2022\u2022@x.co no longer opens this account.');
  });

  it('fix 2: two added emails, one a prefix of the other, fall back to the full address', async () => {
    h.list.mockResolvedValue({ ok: true, max_emails: 3, emails: [{ ...E(1), email: 'ab@y.co' }, { ...E(2), email: 'abc@y.co' }] });
    mount();
    const rows = await screen.findAllByTestId('settings-signin-email-row');
    expect(rows[0].textContent).toContain('ab@y.co');
    expect(rows[1].textContent).toContain('abc@y.co');
    expect(screen.getByTestId('settings-signin-email-main').textContent).toContain('ma\u2022\u2022\u2022\u2022@x.co');
  });
});

describe('Your emails: background refetch and account change', () => {
  it('fix 1: a failed background refetch keeps the list, removed line and open Change main email', async () => {
    const { client } = mount();
    fireEvent.click(await screen.findByText('Remove'));
    h.list.mockResolvedValue(ok(0));
    fireEvent.click(await screen.findByText('Remove email'));
    await screen.findByRole('status');
    fireEvent.click(screen.getByText('Change main email'));
    fireEvent.change(await screen.findByLabelText('Your new email'), { target: { value: 'typed@z.co' } });
    h.list.mockRejectedValue(new Error('offline'));
    await act(async () => { await client.invalidateQueries({ queryKey: ['signin-emails', 'u1'] }); });
    await waitFor(() => expect(client.getQueryState(['signin-emails', 'u1'])?.status).toBe('error'));
    expect(screen.queryByTestId('settings-signin-emails-error')).toBeNull();
    expect(screen.getByTestId('settings-signin-email-main')).toBeTruthy();
    expect(screen.getAllByRole('status', { hidden: true })[0].textContent).toContain('Removed.');
    expect((screen.getByLabelText('Your new email') as HTMLInputElement).value).toBe('typed@z.co');
  });

  it('fix 3: ok drops the row at once, before the refetch answers', async () => {
    mount();
    fireEvent.click(await screen.findByText('Remove'));
    h.list.mockReturnValue(new Promise(() => undefined));
    fireEvent.click(await screen.findByText('Remove email'));
    await screen.findByRole('status');
    expect(screen.queryAllByTestId('settings-signin-email-row')).toHaveLength(0);
  });

  it('fix 4: an open sheet does not survive an account change', async () => {
    const { again } = mount();
    fireEvent.click(await screen.findByText('Remove'));
    await screen.findByText('Remove this email?');
    h.user = { id: 'u2', email: 'other@x.co', new_email: undefined };
    again();
    await waitFor(() => expect(screen.getByTestId('settings-signin-email-main').textContent).toContain('ot\u2022\u2022\u2022\u2022@x.co'));
    expect(screen.queryByText('Remove this email?')).toBeNull();
  });

  it('fix 4: the removed line does not survive an account change', async () => {
    const { again } = mount();
    fireEvent.click(await screen.findByText('Remove'));
    h.list.mockResolvedValue(ok(1));
    fireEvent.click(await screen.findByText('Remove email'));
    await screen.findByRole('status');
    h.user = { id: 'u2', email: 'other@x.co', new_email: undefined };
    again();
    await waitFor(() => expect(screen.getByTestId('settings-signin-email-main').textContent).toContain('ot\u2022\u2022\u2022\u2022@x.co'));
    expect(screen.queryByRole('status')).toBeNull();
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

  it('X closes with no call; sheet follows the mockup', async () => {
    mount();
    await openSheet();
    const sheet = screen.getByTestId('settings-signin-email-remove-sheet');
    expect(sheet.getAttribute('role')).toBe('dialog');
    expect(sheet.style.background).toContain('rgb(29, 26, 21)');
    fireEvent.click(screen.getByLabelText('Close'));
    await waitFor(() => expect(screen.queryByText('Remove this email?')).toBeNull());
    expect(h.remove).not.toHaveBeenCalled();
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

  it('switch ON: Your emails replaces EmailSection at the top, with the add button', async () => {
    page();
    expect(await screen.findByTestId('settings-signin-email-main')).toBeTruthy();
    expect(screen.queryByTestId('settings-email')).toBeNull();
    expect(screen.getByText('Add another email')).toBeTruthy();
    expect(h.calls).toContain('my_signin_emails_v1');
  });
});

// ---- Several emails C3a: the add flow (server mocked: its switch is off in prod). ----
describe('Add another email', () => {
  const NEW = 'other@z.co';
  type Reply = unknown | (() => unknown);
  const script = (r: Partial<Record<'request' | 'confirm' | 'preview' | 'join', Reply>>, login: Reply = { ok: true, other_user_id: 'o1' }) => {
    const val = (x: Reply) => (typeof x === 'function' ? (x as () => unknown)() : x);
    const names = { request_signin_email_v1: 'request', confirm_signin_email_v1: 'confirm', join_preview_signin_email_v1: 'preview', join_signin_email_v1: 'join' } as const;
    h.rpc.mockImplementation(async (fn: string) => {
      const k = names[fn as keyof typeof names];
      return k ? val(r[k] ?? null) : null;
    });
    h.invoke.mockImplementation(async () => {
      const v = val(login);
      return v instanceof Error ? { data: null, error: v } : { data: v, error: null };
    });
  };
  const PREVIEW_OK = { ok: true, kept_user_id: 'u1', can_join: true, refusals: [], accounts: [] };
  const count = (fn: string) => h.calls.filter((c) => c === fn).length;
  const open = async () => {
    h.list.mockResolvedValue(ok(1));
    mount();
    fireEvent.click(await screen.findByText('Add another email'));
    await screen.findByTestId('add-email');
  };
  const typeEmail = (v = NEW) => fireEvent.change(screen.getByLabelText('Your other email'), { target: { value: v } });
  const btn = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
  const toCode = async (reply: Reply = { ok: true, expires_at: 'x' }) => {
    script({ request: reply });
    await open();
    typeEmail();
    fireEvent.click(btn('Send code'));
    await screen.findByText('Enter the code');
  };
  const fill = (code = '123456') => code.split('').forEach((d, i) => fireEvent.change(screen.getByLabelText(`Digit ${i + 1}`), { target: { value: d } }));
  const tap = (name: string) => fireEvent.click(btn(name));

  it('type step: disabled and noted while empty or not an email, then enabled', async () => {
    await open();
    expect(screen.getByText('Add another email', { selector: 'h1' })).toBeTruthy();
    expect(btn('Send code').disabled).toBe(true);
    expect(screen.getByText('Type the email you want to add.')).toBeTruthy();
    typeEmail('nope');
    expect(btn('Send code').disabled).toBe(true);
    typeEmail();
    expect(btn('Send code').disabled).toBe(false);
  });

  const SEND = [
    { error: 'own_email', text: 'That email is already on this account.', disabled: true },
    { error: 'already_added', text: 'That email is already on this account.', disabled: true },
    { error: 'max_emails', text: 'You already have 3 emails.', disabled: false },
    { error: 'rate_limited', text: 'Too many codes. Try again in an hour.', disabled: false },
    { error: 'invalid_email', text: 'Type the email you want to add.', disabled: false },
    { error: 'not_signed_in', text: 'We couldn\u2019t send the code. Your email is still here. Try again.', disabled: false },
    { error: 'mystery', text: 'We couldn\u2019t send the code. Your email is still here. Try again.', disabled: false },
  ];
  for (const t of SEND) {
    it(`send ${t.error}: message, email kept, button ${t.disabled ? 'disabled until edited' : 'enabled'}`, async () => {
      script({ request: { ok: false, error: t.error } });
      await open();
      typeEmail();
      tap('Send code');
      expect((await screen.findByRole('alert')).textContent).toBe(t.text);
      expect((screen.getByLabelText('Your other email') as HTMLInputElement).value).toBe(NEW);
      expect(btn('Send code').disabled).toBe(t.disabled);
      if (t.error === 'not_signed_in') expect(screen.queryByText('We\u2019ll send a 6-digit code to that email.')).toBeNull();
      if (t.disabled) {
        typeEmail('third@z.co');
        expect(btn('Send code').disabled).toBe(false);
      }
    });
  }

  it('send throw: the same failure line, button stays enabled', async () => {
    script({ request: () => { throw new Error('boom'); } });
    await open();
    typeEmail();
    tap('Send code');
    expect((await screen.findByRole('alert')).textContent).toContain('couldn\u2019t send the code');
    expect(btn('Send code').disabled).toBe(false);
  });

  it('send: double tap is one call; Sending shows', async () => {
    const d = deferred<unknown>();
    script({ request: () => d.promise });
    await open();
    typeEmail();
    tap('Send code');
    expect(btn('Sending\u2026').disabled).toBe(true);
    fireEvent.click(btn('Sending\u2026'));
    expect(count('request_signin_email_v1')).toBe(1);
    d.resolve({ ok: true });
    await screen.findByText('Enter the code');
  });

  it('disabled from any call closes and refetches the list', async () => {
    script({ request: { ok: false, error: 'disabled' } });
    await open();
    typeEmail();
    h.list.mockClear();
    tap('Send code');
    await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
    await waitFor(() => expect(h.list).toHaveBeenCalled());
  });

  it('code step: lead, six digits, Check code needs 6, paste fills all, Change email keeps the email', async () => {
    await toCode();
    expect(screen.getByText(/We sent a code to ot\u2022\u2022\u2022\u2022@z\.co\. It works for 15 minutes\./)).toBeTruthy();
    expect(btn('Check code').disabled).toBe(true);
    fireEvent.paste(screen.getByLabelText('Digit 1'), { clipboardData: { getData: () => '12 34-56' } });
    expect((screen.getByLabelText('Digit 6') as HTMLInputElement).value).toBe('6');
    expect(btn('Check code').disabled).toBe(false);
    fireEvent.click(screen.getByText('Change email'));
    expect((screen.getByLabelText('Your other email') as HTMLInputElement).value).toBe(NEW);
  });

  const CODE = [
    { confirm: { ok: false, error: 'wrong_code' }, text: 'That code isn\u2019t right. Change a digit and try again.', button: 'Check code', lead: '15 minutes' },
    { confirm: { ok: false, error: 'expired' }, text: 'That code has run out. Nothing changed.', button: 'Send a new code', lead: 'We sent a code to ot\u2022\u2022\u2022\u2022@z.co.' },
    { confirm: { ok: false, error: 'too_many_attempts' }, text: 'That code has run out. Nothing changed.', button: 'Send a new code', lead: 'We sent a code to ot\u2022\u2022\u2022\u2022@z.co.' },
    { confirm: { ok: false, error: 'no_pending_request' }, text: 'That code has run out. Nothing changed.', button: 'Send a new code', lead: 'We sent a code to ot\u2022\u2022\u2022\u2022@z.co.' },
    { confirm: () => { throw new Error('net'); }, text: 'We couldn\u2019t check the code. Your digits are still here. Try again.', button: 'Try again', lead: '15 minutes' },
  ];
  CODE.forEach((t, n) => {
    it(`code case ${n}: ${t.text}`, async () => {
      await toCode();
      script({ confirm: t.confirm });
      fill();
      tap('Check code');
      expect((await screen.findByRole('alert')).textContent).toBe(t.text);
      expect(btn(t.button)).toBeTruthy();
      expect((screen.getByLabelText('Digit 3') as HTMLInputElement).value).toBe('3');
      expect(screen.getByText(new RegExp(t.lead.replace(/[.\u2022]/g, '.')))).toBeTruthy();
      const red = n < 4;
      expect((screen.getByLabelText('Digit 1') as HTMLInputElement).style.borderColor).toBe(red ? 'var(--danger)' : 'var(--line-strong)');
    });
  });

  it('run out: Send a new code runs step 1 and shows rate_limited here', async () => {
    await toCode();
    script({ confirm: { ok: false, error: 'expired' } });
    fill();
    tap('Check code');
    await screen.findByText('Send a new code');
    script({ request: { ok: false, error: 'rate_limited' } });
    tap('Send a new code');
    expect((await screen.findByRole('alert')).textContent).toBe('Too many codes. Try again in an hour.');
    expect(btn('Send a new code')).toBeTruthy();
    script({ request: { ok: true } });
    tap('Send a new code');
    await waitFor(() => expect(screen.getByText(/It works for 15 minutes/)).toBeTruthy());
    expect((screen.getByLabelText('Digit 1') as HTMLInputElement).value).toBe('');
  });

  it('happy path: needs_login, can_join, kept is me = added, then Done refetches', async () => {
    await toCode();
    script({ confirm: { ok: true, needs_login: true }, preview: PREVIEW_OK, join: { ok: true } });
    fill();
    tap('Check code');
    await screen.findByText('Email added');
    expect(screen.getByText('You can now sign in with ma\u2022\u2022\u2022\u2022@x.co or ot\u2022\u2022\u2022\u2022@z.co.')).toBeTruthy();
    expect(screen.getByText('We sent a short notice to both.')).toBeTruthy();
    expect(h.invoke).toHaveBeenCalledWith('account-signin-add', { body: { email: NEW } });
    expect(h.rpc).toHaveBeenCalledWith('join_signin_email_v1', { p_other_user_id: 'o1', p_kept_user_id: 'u1' });
    h.list.mockClear();
    tap('Done');
    await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
    await waitFor(() => expect(h.list).toHaveBeenCalled());
  });

  const ACC = (keptMe: boolean) => [
    { user_id: 'u1', is_me: true, kept: keptMe, display_name: 'Ana Main', email_masked: 'x', last_used_at: '2026-12-16T10:00:00Z' },
    { user_id: 'o1', is_me: false, kept: !keptMe, display_name: null, email_masked: 'y', last_used_at: null },
  ];
  const P = (o: Record<string, unknown>) => ({ ...PREVIEW_OK, accounts: ACC(true), ...o });
  const ROUTES = [
    { name: '1 can_join, kept is not me: Keep', preview: P({ kept_user_id: 'o1', accounts: ACC(false) }), see: 'Join your two profiles' },
    { name: '2 message_us: Refused', preview: P({ can_join: false, refusals: ['message_us'] }), see: 'We can\u2019t join these here' },
    { name: '2 both_sell_or_organise: Refused', preview: P({ can_join: false, refusals: ['both_sell_or_organise'] }), see: 'We can\u2019t join these here' },
    { name: '2 join_move_both_organise: Refused', preview: P({ can_join: false, refusals: ['join_move_both_organise'] }), see: 'We can\u2019t join these here' },
    { name: '3 already_joined', preview: P({ can_join: false, refusals: ['already_joined'] }), see: 'That email is already on this account.', disabled: true },
    { name: '4 max_emails', preview: P({ can_join: false, refusals: ['max_emails'] }), see: 'You already have 3 emails.' },
    { name: '5 code_required', preview: P({ can_join: false, refusals: ['code_required'] }), see: 'That code has run out. Nothing changed.' },
    { name: '6 other refusal: fallback', preview: P({ can_join: false, refusals: ['weird'] }), see: 'We couldn\u2019t add that email. Nothing changed.' },
  ];
  for (const t of ROUTES) {
    it(`routing ${t.name}`, async () => {
      await toCode();
      script({ confirm: { ok: true, other_user_id: 'o1' }, preview: t.preview, join: { ok: true } });
      fill();
      tap('Check code');
      await screen.findByText(t.see);
      expect(count('join_signin_email_v1')).toBe(0);
      if (t.disabled) expect(btn('Send code').disabled).toBe(true);
    });
  }

  it('Keep text: kept is me, then kept is the other', async () => {
    await toCode();
    script({ confirm: { ok: true, other_user_id: 'o1' }, preview: P({}) });
    fill();
    tap('Check code');
    await screen.findByText('We keep this one');
    expect(screen.getByText('Ana Main')).toBeTruthy();
    expect(screen.getByText(/ma\u2022\u2022\u2022\u2022@x\.co \u00b7 used 16 Dec/)).toBeTruthy();
    expect(screen.getByText('ot\u2022\u2022\u2022\u2022@z.co')).toBeTruthy();
    expect(screen.getAllByText('Keep')).toHaveLength(1);
    expect(screen.getByText('Both emails sign in to it.')).toBeTruthy();
    cleanup();
    h.calls = [];
    await toCode();
    script({ confirm: { ok: true, other_user_id: 'o1' }, preview: P({ kept_user_id: 'o1', accounts: ACC(false) }) });
    fill();
    tap('Check code');
    await screen.findByText('This one is closed');
    expect(screen.getByText('ot\u2022\u2022\u2022\u2022@z.co').closest('section')?.textContent).toContain('We keep this one');
  });

  describe('join from the Keep view', () => {
    const toKeep = async (preview: unknown, join: () => unknown) => {
      await toCode();
      script({ confirm: { ok: true, other_user_id: 'o1' }, preview, join });
      fill();
      tap('Check code');
      await screen.findByText('We keep this one');
    };
    const notKeptMe = P({ kept_user_id: 'o1', accounts: ACC(false) });

    it('kept is me: one call, closes, notice set, no swap', async () => {
      await toKeep(P({}), () => ({ ok: true }));
      h.list.mockClear();
      tap('Join my profiles');
      await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
      expect(h.rpc).toHaveBeenCalledWith('join_signin_email_v1', { p_other_user_id: 'o1', p_kept_user_id: 'u1' });
      expect(screen.getByText('Done. One profile now.')).toBeTruthy();
      expect(h.swap).not.toHaveBeenCalled();
      await waitFor(() => expect(h.list).toHaveBeenCalled());
    });

    it('kept is the other: the swap runs; none signs out', async () => {
      await toKeep(notKeptMe, () => ({ ok: true }));
      h.swap.mockResolvedValue('swapped');
      tap('Join my profiles');
      await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
      expect(h.swap).toHaveBeenCalledTimes(1);
      expect(h.rpc).toHaveBeenCalledWith('join_signin_email_v1', { p_other_user_id: 'o1', p_kept_user_id: 'o1' });
    });

    it('swap none: signs out and sets the failed phase', async () => {
      await toKeep(notKeptMe, () => ({ ok: true }));
      h.swap.mockResolvedValue('none');
      tap('Join my profiles');
      await waitFor(() => expect(h.signOut).toHaveBeenCalled());
      expect(h.phase).toHaveBeenCalledWith('failed');
    });

    it('double tap is one join; Joining shows', async () => {
      const d = deferred<unknown>();
      await toKeep(P({}), () => d.promise);
      tap('Join my profiles');
      expect(screen.getByText('Please keep this page open.')).toBeTruthy();
      expect(count('join_signin_email_v1')).toBe(1);
      d.resolve({ ok: true });
      await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
      expect(count('join_signin_email_v1')).toBe(1);
    });

    it('kept_changed previews again and shows the new kept', async () => {
      let n = 0;
      await toKeep(P({}), () => (n++ === 0 ? { ok: false, error: 'kept_changed' } : { ok: true }));
      script({ confirm: null, preview: notKeptMe, join: () => ({ ok: false, error: 'kept_changed' }) });
      tap('Join my profiles');
      await waitFor(() => expect(count('join_preview_signin_email_v1')).toBe(2));
      await screen.findByText('We keep this one');
    });

    it('other error: failed state, Try again sends again, Not now closes', async () => {
      let bad = true;
      await toKeep(P({}), () => (bad ? { ok: false, error: 'boom' } : { ok: true }));
      tap('Join my profiles');
      expect((await screen.findByRole('alert')).textContent).toBe('We couldn\u2019t join them. Nothing changed. Both accounts work as before.');
      bad = false;
      tap('Try again');
      await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
      expect(count('join_signin_email_v1')).toBe(2);
    });

    it('failed then Not now closes', async () => {
      await toKeep(P({}), () => ({ ok: false, error: 'boom' }));
      tap('Join my profiles');
      await screen.findByRole('alert');
      tap('Not now');
      await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
    });

    it('lost reply, email on the list: joined', async () => {
      await toKeep(P({}), () => { throw new Error('net'); });
      h.list.mockResolvedValue({ ok: true, max_emails: 3, emails: [E(1), { user_id: 'o1', email: NEW, joined_at: 'x' }] });
      tap('Join my profiles');
      await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
      expect(screen.getByText('Done. One profile now.')).toBeTruthy();
    });

    it('lost reply, kept is the other: swapped = joined; none = failed state', async () => {
      await toKeep(notKeptMe, () => { throw new Error('net'); });
      h.swap.mockResolvedValue('none');
      tap('Join my profiles');
      await screen.findByRole('alert');
      expect(h.signOut).not.toHaveBeenCalled();
      h.swap.mockResolvedValue('swapped');
      tap('Try again');
      await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
    });

    it('fix1 f2: sign-out clears the Joined notice even after the page unmounted', async () => {
      await toKeep(notKeptMe, () => ({ ok: true }));
      h.swap.mockResolvedValue('swapped');
      tap('Join my profiles');
      await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
      expect(hasJoinedNotice()).toBe(true);
      cleanup();
      expect(hasJoinedNotice()).toBe(true);
      await waitFor(() => expect(h.authCb).not.toBeNull());
      h.authCb!('SIGNED_OUT');
      expect(hasJoinedNotice()).toBe(false);
    });

    it('fix1 f2: the notice is claimed when the user id changes, so it does not show on the next visit', async () => {
      const m = mount();
      await screen.findByTestId('settings-signin-email-main');
      act(() => setJoinedNotice(true));
      h.user = { ...h.user, id: 'o1' };
      m.again();
      await screen.findByText('Done. One profile now.');
      m.unmount();
      expect(hasJoinedNotice()).toBe(false);
    });

    it('fix1 f3: dialog closed, reply lost, kept is the other: the swap runs and the notice is set', async () => {
      const d = deferred<unknown>();
      await toKeep(notKeptMe, () => d.promise);
      tap('Join my profiles');
      fireEvent.keyDown(screen.getByTestId('add-email'), { key: 'Escape' });
      await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
      h.swap.mockResolvedValue('swapped');
      d.resolve(null);
      await waitFor(() => expect(h.swap).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(hasJoinedNotice()).toBe(true));
      expect(h.signOut).not.toHaveBeenCalled();
    });

    it('fix1 f4: a throw in the swap signs out and shows the swap-failed screen', async () => {
      await toKeep(notKeptMe, () => ({ ok: true }));
      h.swap.mockRejectedValue(new Error('client'));
      tap('Join my profiles');
      await waitFor(() => expect(h.signOut).toHaveBeenCalled());
      expect(h.phase).toHaveBeenCalledWith('failed');
    });

    it('fix1 f5: a refusal from the join previews again and routes by the table', async () => {
      let n = 0;
      await toKeep(P({}), () => ({ ok: false, error: 'max_emails' }));
      h.rpc.mockImplementation(async (fn: string) => {
        if (fn === 'join_preview_signin_email_v1') return n++ === 99 ? P({}) : P({ can_join: false, refusals: ['max_emails'] });
        if (fn === 'join_signin_email_v1') return { ok: false, error: 'max_emails' };
        return null;
      });
      tap('Join my profiles');
      await screen.findByText('You already have 3 emails.');
    });

    it('code_required after the join was sent shows run out', async () => {
      await toKeep(P({}), () => ({ ok: false, error: 'code_required' }));
      tap('Join my profiles');
      expect((await screen.findByRole('alert')).textContent).toBe('That code has run out. Nothing changed.');
    });
  });

  it('Refused: message link opens a new tab; Back to settings closes', async () => {
    await toCode();
    script({ confirm: { ok: true, other_user_id: 'o1' }, preview: P({ can_join: false, refusals: ['message_us'] }) });
    fill();
    tap('Check code');
    const link = (await screen.findByText('Message us and we will sort it')) as HTMLAnchorElement;
    expect(link.target).toBe('_blank');
    expect(link.href).toContain('Hi!%20I%20want%20to%20join%20my%20two%20Bachata%20Calendar%20accounts.');
    tap('Back to settings');
    await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
  });

  const RETRY = [
    { step: 3, login: { ok: false, error: 'x' } as unknown, preview: PREVIEW_OK, join: { ok: true } },
    { step: 4, login: undefined, preview: () => { throw new Error('net'); }, join: { ok: true } },
    { step: 5, login: undefined, preview: PREVIEW_OK, join: () => { throw new Error('net'); } },
  ];
  for (const t of RETRY) {
    it(`step ${t.step} fails: Try again resumes there and never calls confirm again`, async () => {
      await toCode();
      let bad = true;
      const wrap2 = (v: unknown) => () => (bad ? (typeof v === 'function' ? (v as () => unknown)() : v) : t.step === 3 ? { ok: true } : (t.step === 4 ? PREVIEW_OK : { ok: true }));
      script(
        { confirm: { ok: true, needs_login: true }, preview: t.step === 4 ? wrap2(t.preview) : t.preview, join: t.step === 5 ? wrap2(t.join) : t.join },
        t.step === 3 ? () => (bad ? new Error('500') : { ok: true, other_user_id: 'o1' }) : { ok: true, other_user_id: 'o1' },
      );
      fill();
      tap('Check code');
      await screen.findByText('We couldn\u2019t check the code. Your digits are still here. Try again.');
      bad = false;
      if (t.step === 3) h.invoke.mockImplementation(async () => ({ data: { ok: true, other_user_id: 'o1' }, error: null }));
      tap('Try again');
      await screen.findByText('Email added');
      expect(count('confirm_signin_email_v1')).toBe(1);
      expect(h.invoke).toHaveBeenCalled();
    });
  }

  it('code_required from step 3 shows the run out view', async () => {
    await toCode();
    script({ confirm: { ok: true, needs_login: true } }, { ok: false, error: 'code_required' });
    fill();
    tap('Check code');
    expect((await screen.findByRole('alert')).textContent).toBe('That code has run out. Nothing changed.');
    expect(btn('Send a new code')).toBeTruthy();
  });

  it('kept_changed re-runs the preview', async () => {
    await toCode();
    let n = 0;
    script({ confirm: { ok: true, needs_login: true }, preview: PREVIEW_OK, join: () => (n++ === 0 ? { ok: false, error: 'kept_changed' } : { ok: true }) });
    fill();
    tap('Check code');
    await screen.findByText('Email added');
    expect(count('join_preview_signin_email_v1')).toBe(2);
  });

  it('double tap on Check code is one confirm call', async () => {
    await toCode();
    const d = deferred<unknown>();
    script({ confirm: () => d.promise });
    fill();
    tap('Check code');
    fireEvent.click(btn('Check code'));
    expect(count('confirm_signin_email_v1')).toBe(1);
    d.resolve({ ok: false, error: 'wrong_code' });
    await screen.findByRole('alert');
  });

  it('Escape closes with nothing else changed; reopening starts empty', async () => {
    await toCode();
    fireEvent.keyDown(screen.getByTestId('add-email'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
    expect(count('confirm_signin_email_v1')).toBe(0);
    fireEvent.click(screen.getByText('Add another email'));
    await screen.findByTestId('add-email');
    expect((screen.getByLabelText('Your other email') as HTMLInputElement).value).toBe('');
  });

  it('F1: join reply lost, Try again gets code_required: list shows the email = Email added', async () => {
    await toCode();
    let lost = true;
    script({ confirm: { ok: true, needs_login: true }, preview: () => (lost ? PREVIEW_OK : { ok: false, error: 'code_required' }), join: () => { if (lost) throw new Error('net'); return null; } });
    fill();
    tap('Check code');
    await screen.findByText('We couldn\u2019t check the code. Your digits are still here. Try again.');
    lost = false;
    h.list.mockResolvedValue({ ok: true, max_emails: 3, emails: [E(1), { user_id: 'o1', email: NEW, joined_at: 'x' }] });
    tap('Try again');
    await screen.findByText('Email added');
  });

  it('F1: code_required after a lost join and the email is not on the list keeps the run out view', async () => {
    await toCode();
    let lost = true;
    script({ confirm: { ok: true, needs_login: true }, preview: () => (lost ? PREVIEW_OK : { ok: false, error: 'code_required' }), join: () => { if (lost) throw new Error('net'); return null; } });
    fill();
    tap('Check code');
    await screen.findByText('We couldn\u2019t check the code. Your digits are still here. Try again.');
    lost = false;
    tap('Try again');
    expect((await screen.findByRole('alert')).textContent).toBe('That code has run out. Nothing changed.');
  });

  it('F2: closing during step 3 starts no step 4 or 5; closing during a join refetches when its reply lands', async () => {
    await toCode();
    const login = deferred<unknown>();
    script({ confirm: { ok: true, needs_login: true }, preview: PREVIEW_OK, join: { ok: true } });
    h.invoke.mockImplementation(async () => ({ data: await login.promise, error: null }));
    fill();
    tap('Check code');
    await waitFor(() => expect(h.invoke).toHaveBeenCalled());
    fireEvent.keyDown(screen.getByTestId('add-email'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
    login.resolve({ ok: true, other_user_id: 'o1' });
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(count('join_preview_signin_email_v1')).toBe(0);
    expect(count('join_signin_email_v1')).toBe(0);
  });

  it('F2: a join already sent: list refetched on close and again when the reply lands', async () => {
    await toCode();
    const join = deferred<unknown>();
    script({ confirm: { ok: true, needs_login: true }, preview: PREVIEW_OK, join: () => join.promise });
    fill();
    tap('Check code');
    await waitFor(() => expect(count('join_signin_email_v1')).toBe(1));
    h.list.mockClear();
    fireEvent.click(screen.getByLabelText('Close'));
    await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
    await waitFor(() => expect(h.list).toHaveBeenCalledTimes(1));
    join.resolve({ ok: true });
    await waitFor(() => expect(h.list).toHaveBeenCalledTimes(2));
  });

  it('F3: autofill puts the whole code in one box and it spreads over all six', async () => {
    await toCode();
    fireEvent.change(screen.getByLabelText('Digit 1'), { target: { value: '123456' } });
    expect([1, 2, 3, 4, 5, 6].map((n) => (screen.getByLabelText(`Digit ${n}`) as HTMLInputElement).value).join('')).toBe('123456');
  });

  it('F4: after a failed send the email input border is the error colour', async () => {
    script({ request: { ok: false, error: 'boom' } });
    await open();
    typeEmail();
    expect((screen.getByLabelText('Your other email') as HTMLInputElement).style.borderColor).toBe('var(--line-strong)');
    fireEvent.click(btn('Send code'));
    await screen.findByRole('alert');
    expect((screen.getByLabelText('Your other email') as HTMLInputElement).style.borderColor).toBe('var(--danger)');
  });

  it('F5: a step 3-5 network failure keeps "It works for 15 minutes."', async () => {
    await toCode();
    script({ confirm: { ok: true, needs_login: true }, preview: () => { throw new Error('net'); } });
    fill();
    tap('Check code');
    await screen.findByText('We couldn\u2019t check the code. Your digits are still here. Try again.');
    expect(screen.getByText(/It works for 15 minutes/)).toBeTruthy();
  });

  it('F7: the add chunk failing to load shows a line, not the page boundary, and a retry works', async () => {
    h.chunkFail = true;
    h.list.mockResolvedValue(ok(1));
    mount();
    fireEvent.click(await screen.findByText('Add another email'));
    expect((await screen.findByTestId('settings-signin-email-add-error')).textContent).toContain('try again');
    h.chunkFail = false;
    fireEvent.click(screen.getByText('Add another email'));
    await screen.findByTestId('add-email');
  });

  it('switch OFF: the list renders today\u2019s section and no add call is made', async () => {
    h.on = false;
    h.list.mockResolvedValue({ ok: false, error: 'disabled' });
    mount();
    await screen.findByTestId('today-email');
    expect(h.calls.filter((c) => c !== 'my_signin_emails_v1')).toEqual([]);
    expect(h.invoke).not.toHaveBeenCalled();
  });
});
