// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_FUNNEL_OUTCOMES, AUTH_FUNNEL_STATE_ID, AUTH_FUNNEL_STEPS } from '../trackAuthStep';
import { Delete } from '@/pages/AccountSettings';

// `log` holds, in order, the counted steps and the sign-out. `counter` is what the counter RPC does.
const h = vi.hoisted(() => ({
  log: [] as string[],
  counter: (() => Promise.resolve({})) as () => unknown,
  user: { id: 'u1' } as { id: string } | null,
  canErase: true,
  erase: (async () => ({ kind: 'hidden' })) as () => Promise<unknown>,
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (_fn: string, a: { p_step: string; p_outcome: string }) => (h.log.push(`${a.p_step}:${a.p_outcome}`), h.counter()) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/components/account/profiles/signOutToHome', () => ({
  SIGN_OUT_FAILED: '',
  useSignOutToHome: () => ({ busy: false, signOutToHome: async () => (h.log.push('signout'), 'signed-out') }),
}));
vi.mock('@/lib/accountSettings', async (orig) => ({
  ...(await orig<typeof import('@/lib/accountSettings')>()),
  fetchEraseCheck: async () => ({ can_erase: h.canErase, blockers: [], code: h.canErase ? null : 'admin_account' }),
  eraseAccount: () => h.erase(),
}));

const sql = readFileSync('tests/fixtures/auth-funnel-contract.sql', 'utf8');
const list = (re: RegExp) => [...(sql.match(re)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);

describe('trackAuthStep matches the pinned SQL allowlists', () => {
  it('steps', () => {
    expect([...AUTH_FUNNEL_STEPS].sort()).toEqual(list(/step IN \(([^)]*)\)/).sort());
    expect(AUTH_FUNNEL_STEPS.length).toBe(59);
  });
  it('outcomes', () => {
    expect([...AUTH_FUNNEL_OUTCOMES].sort()).toEqual(list(/outcome IN \(([^)]*)\)/).sort());
  });
  it('landing state id pattern, landing only', () => {
    expect(sql).toContain(`(step = 'landing' AND outcome ~ '${AUTH_FUNNEL_STATE_ID.source}')`);
  });
});

describe('delete-account view counts', () => {
  const view = () => createElement(QueryClientProvider, { client: new QueryClient() }, createElement(MemoryRouter, null, createElement(Delete)));
  const confirm = async () => {
    fireEvent.change(await screen.findByTestId('delete-type-input'), { target: { value: 'DELETE' } });
    fireEvent.click(screen.getByTestId('delete-confirm'));
  };
  beforeEach(() => {
    Object.assign(h, { log: [], user: { id: 'u1' }, canErase: true, counter: () => Promise.resolve({}), erase: async () => ({ kind: 'hidden' }) });
  });
  afterEach(cleanup);

  it.each<[string, () => unknown]>([
    ['resolves', () => Promise.resolve({})],
    ['rejects', () => ({ then: (_ok: unknown, bad: (e: Error) => void) => bad(new Error('offline')) })],
    ['throws', () => { throw new Error('not loaded'); }],
    ['never settles', () => ({ then: () => undefined })],
  ])('counter %s: delete still signs out, done counted first', async (_n, counter) => {
    h.counter = counter;
    render(view());
    await confirm();
    await waitFor(() => expect(h.log).toEqual(['delete_view:ok', 'delete_tap:ok', 'delete_done:ok', 'signout']));
  });

  it('signed out: nothing is sent', () => {
    h.user = null;
    render(view());
    fireEvent.click(screen.getByTestId('delete-hide-instead'));
    expect(h.log).toEqual([]);
  });

  it('once per visit: re-renders and second taps add nothing, a new visit counts again', () => {
    const { rerender, unmount } = render(view());
    rerender(view());
    fireEvent.click(screen.getByTestId('delete-hide-instead'));
    fireEvent.click(screen.getByTestId('delete-hide-instead'));
    expect(h.log).toEqual(['delete_view:ok', 'delete_hide_instead:ok']);
    unmount();
    render(view());
    expect(h.log.at(-1)).toBe('delete_view:ok');
    expect(h.log).toHaveLength(3);
  });

  it('refused by the check: blocked', async () => {
    h.canErase = false;
    render(view());
    await waitFor(() => expect(h.log).toEqual(['delete_view:ok', 'delete_blocked:ok']));
  });

  it('refused by a late answer: blocked', async () => {
    h.erase = async () => ({ kind: 'refused', code: 'rate_limited', blockers: [] });
    render(view());
    await confirm();
    await waitFor(() => expect(h.log).toEqual(['delete_view:ok', 'delete_tap:ok', 'delete_blocked:ok']));
  });

  it.each(['unknown', 'failed'])('%s answer, tapped twice: each step once', async (kind) => {
    const erase = vi.fn(async () => ({ kind }));
    h.erase = erase;
    render(view());
    await confirm();
    await screen.findByTestId('delete-error');
    fireEvent.click(screen.getByTestId('delete-confirm'));
    await waitFor(() => expect(erase).toHaveBeenCalledTimes(2));
    await screen.findByTestId('delete-error');
    expect(h.log).toEqual(['delete_view:ok', 'delete_tap:ok', ...(kind === 'unknown' ? ['delete_unknown:ok'] : [])]);
  });
});
