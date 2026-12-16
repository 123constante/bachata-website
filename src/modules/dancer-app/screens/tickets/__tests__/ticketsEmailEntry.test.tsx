// @vitest-environment jsdom
/** Several emails C4b: TicketsEmailEntry states (mocked at the RPC edge and the AddEmail chunk). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpcLoose = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/organiser/theme.css', () => ({}));
vi.mock('@/components/account/AddEmail', () => ({
  default: ({ onClose, onListChanged }: { onClose(r: boolean): void; onListChanged?: () => void }) => (
    <div data-testid="add-email">
      <button type="button" onClick={() => onListChanged?.()}>changed</button>
      <button type="button" onClick={() => onClose(true)}>close-refetch</button>
    </div>
  ),
}));

import TicketsEmailEntry, { ENTRY_ERROR, ENTRY_OPEN } from '../TicketsEmailEntry';

const reply = (data: unknown) => rpcLoose.mockImplementation(async () => ({ data, error: null }));
const ok = (n: number, max = 3) => ({ ok: true, max_emails: max, emails: Array.from({ length: n }, (_, i) => ({ user_id: `a${i}`, email: `a${i}@x.com`, joined_at: '2026-12-01T00:00:00Z' })) });
const mount = async (onLinked = vi.fn()) => {
  const qc = new QueryClient();
  render(<QueryClientProvider client={qc}><TicketsEmailEntry onLinked={onLinked} /></QueryClientProvider>);
  await act(async () => { await Promise.resolve(); });
  return onLinked;
};
const calls = (fn: string) => rpcLoose.mock.calls.filter((c) => c[0] === fn);

beforeEach(() => rpcLoose.mockReset());
afterEach(cleanup);

describe('TicketsEmailEntry', () => {
  it('0 added shows the button', async () => {
    reply(ok(0));
    await mount();
    expect(await screen.findByText(ENTRY_OPEN)).toBeTruthy();
  });
  it('at max renders nothing', async () => {
    reply(ok(2));
    await mount();
    await waitFor(() => expect(calls('my_signin_emails_v1').length).toBe(1));
    expect(screen.queryByTestId('tickets-email-entry')).toBeNull();
    expect(screen.queryByText(ENTRY_OPEN)).toBeNull();
  });
  it('disabled falls back to AccountLinkPanel', async () => {
    rpcLoose.mockImplementation(async (fn: string) => ({
      data: fn === 'my_signin_emails_v1' ? { ok: false, error: 'disabled' } : { ok: true, value: [] },
      error: null,
    }));
    await mount();
    expect(await screen.findByTestId('account-link-panel')).toBeTruthy();
  });
  it('error then retry', async () => {
    rpcLoose.mockImplementationOnce(async () => ({ data: null, error: { message: 'boom' } }));
    reply(ok(0));
    await mount();
    expect(await screen.findByText(ENTRY_ERROR)).toBeTruthy();
    fireEvent.click(screen.getByTestId('tickets-email-retry'));
    expect(await screen.findByText(ENTRY_OPEN)).toBeTruthy();
  });
  it('tap opens the dialog; close with refetch calls onLinked once', async () => {
    reply(ok(0));
    const onLinked = await mount();
    fireEvent.click(await screen.findByTestId('tickets-email-open'));
    expect(await screen.findByTestId('add-email')).toBeTruthy();
    fireEvent.click(screen.getByText('close-refetch'));
    await waitFor(() => expect(screen.queryByTestId('add-email')).toBeNull());
    expect(onLinked).toHaveBeenCalledTimes(1);
  });
});
