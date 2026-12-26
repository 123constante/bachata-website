// @vitest-environment jsdom
/** B63: "could not check" is not "not allowed". The real gate query runs; only the network read is mocked. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ gate: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/dancer-app/api/gateRpc', async (orig) => ({ ...(await orig<object>()), fetchGateRaw: h.gate }));

import { DancerAreaGate } from '@/modules/dancer-app/gate/DancerAreaGate';

const Where = () => <output data-testid="where">{useLocation().pathname + useLocation().search}</output>;
const retry = () => screen.findAllByRole('button', { name: 'Try again' });
beforeEach(() => { h.gate.mockReset().mockRejectedValue(new Error('Failed to fetch')); });
afterEach(() => { cleanup(); onlineManager.setOnline(true); });

describe('B63: a failed gate read keeps the deep link', () => {
  const LINK = '/app/party-chat/abc?from=email';
  const app = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[LINK]}>
    <Routes>
      <Route path="/app/*" element={<DancerAreaGate><p>member content</p></DancerAreaGate>} />
      <Route path="/account" element={<p>account</p>} />
    </Routes><Where />
  </MemoryRouter></QueryClientProvider>);
  const where = () => screen.getByTestId('where').textContent;

  it.each([['rejected', false], ['no signal', true]])('%s: closed, same URL, Try again opens it', async (_n, offline) => {
    if (offline) onlineManager.setOnline(false);
    app();
    const [button] = await waitFor(retry, { timeout: 4000 });
    expect(where()).toBe(LINK);
    expect(screen.queryByText('member content')).toBeNull();
    h.gate.mockResolvedValue({ open: true, allowed: true });
    if (offline) act(() => onlineManager.setOnline(true));
    else fireEvent.click(button);
    expect(await screen.findByText('member content')).toBeTruthy();
    expect(where()).toBe(LINK);
  });

  it('a real not-allowed answer still goes to /account', async () => {
    h.gate.mockResolvedValue({ open: true, allowed: false });
    app();
    expect(await screen.findByText('account')).toBeTruthy();
    expect(where()).toBe('/account');
  });
});
