// @vitest-environment jsdom
/** The redirect around /finish-profile must not cut off the must-answer questions (gate open, as on production). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock('@/hooks/useAuth', async (orig) => ({ ...(await orig<object>()), useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/dancer-app/gate/useDancerArea', async (orig) => ({ ...(await orig<object>()), useDancerArea: () => ({ open: true, allowed: true, status: 'ready' }) }));
vi.mock('@/modules/setup-profile/profileFinishApi', () => ({ readProfileFinish: h.read }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  fetchMyAccessRequests: async () => [], fetchOrganiserHome: async () => ({ organisers: [] }),
  myAccessRequestsQueryKey: () => ['r'], organiserHomeQueryKey: () => ['h'],
}));

import { ProfileGateContext } from '@/hooks/useAuth';
import { RedirectIfAllowed } from '@/modules/dancer-app/gate/RedirectIfAllowed';
import { HoldForMoreQuestions } from '../HoldForMoreQuestions';

const Where = () => <p data-testid="at">{useLocation().pathname}</p>;
const mount = (path: string) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}>
      <ProfileGateContext.Provider value={{ status: 'complete', missing: [] } as never}>
        <Routes>
          <Route path="/finish-profile" element={<HoldForMoreQuestions><RedirectIfAllowed><Where /></RedirectIfAllowed></HoldForMoreQuestions>} />
          <Route path="*" element={<Where />} />
        </Routes>
      </ProfileGateContext.Provider>
    </MemoryRouter>
  </QueryClientProvider>,
);
const at = () => screen.getByTestId('at').textContent;
const settle = () => new Promise((r) => setTimeout(r, 40));
const FINISH = '/finish-profile?returnTo=%2Fevent%2Fe1';
afterEach(cleanup);

describe('the redirect around /finish-profile, gate fields complete', () => {
  it('something left to ask: stays', async () => {
    h.read.mockResolvedValue({ more: ['nationality'] });
    mount(FINISH);
    await settle();
    expect(at()).toBe('/finish-profile');
  });
  it('not known yet: stays', async () => {
    h.read.mockReturnValue(new Promise(() => {}));
    mount(FINISH);
    await settle();
    expect(at()).toBe('/finish-profile');
  });
  it('a read that hangs: held for 6 seconds, then on', async () => {
    vi.useFakeTimers();
    try {
      h.read.mockReturnValue(new Promise(() => {}));
      mount(FINISH);
      await act(() => vi.advanceTimersByTimeAsync(5900));
      expect(at()).toBe('/finish-profile');
      await act(() => vi.advanceTimersByTimeAsync(200));
      expect(at()).toBe('/event/e1');
    } finally {
      vi.useRealTimers();
    }
  });
  it.each([
    ['nothing left', () => h.read.mockResolvedValue({ more: [] })],
    ['the read failed', () => h.read.mockRejectedValue(new Error('offline'))],
  ])('%s: on to where they were going', async (_n, set) => {
    set();
    mount(FINISH);
    await waitFor(() => expect(at()).toBe('/event/e1'));
  });
  it.each([
    ['making a page', '%2Faccount%2Fo', '/account/o'],
    ['claiming one', '%2Forganisers%2Fx%3Fclaim%3D1', '/organisers/x'],
  ])('%s: the page comes first, nothing is asked or even read', async (_n, to, end) => {
    h.read.mockReset().mockResolvedValue({ more: ['nationality'] });
    mount(`/finish-profile?returnTo=${to}`);
    await waitFor(() => expect(at()).toBe(end));
    expect(h.read).not.toHaveBeenCalled();
  });
});
