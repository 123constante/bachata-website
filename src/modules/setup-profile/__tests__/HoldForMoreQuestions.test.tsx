// @vitest-environment jsdom
/** The redirect around /finish-profile must not cut off the must-answer questions (gate open, as on production). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock('@/hooks/useAuth', async (orig) => ({ ...(await orig<object>()), useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/dancer-app/gate/useDancerArea', async (orig) => ({ ...(await orig<object>()), useDancerArea: () => ({ open: true, allowed: true, status: 'ready' }) }));
vi.mock('@/modules/setup-profile/profileFinishApi', () => ({ readProfileFinish: h.read, onFinishSaved: () => () => {} }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  fetchMyAccessRequests: async () => [], fetchOrganiserHome: async () => ({ organisers: [] }),
  myAccessRequestsQueryKey: () => ['r'], organiserHomeQueryKey: () => ['h'],
}));

import { ProfileGateContext } from '@/hooks/useAuth';
import { RedirectIfAllowed } from '@/modules/dancer-app/gate/RedirectIfAllowed';
import { HoldForMoreQuestions } from '../HoldForMoreQuestions';

const Where = () => <p data-testid="at">{useLocation().pathname}</p>;
const mount = (path: string) => {
  const qc = new QueryClient();
  // The answer the gate value above is published from (ProfileCompletionChrome).
  qc.setQueryData(['profile-completion', 'u1'], { status: 'complete', missing: [], profileId: 'u1' });
  return render(
  <QueryClientProvider client={qc}>
    <MemoryRouter initialEntries={[path]}>
      <Where />
      <ProfileGateContext.Provider value={{ status: 'complete', missing: [] } as never}>
        <Routes>
          <Route path="/finish-profile" element={<HoldForMoreQuestions><RedirectIfAllowed><p data-testid="page" /></RedirectIfAllowed></HoldForMoreQuestions>} />
          <Route path="*" element={null} />
        </Routes>
      </ProfileGateContext.Provider>
    </MemoryRouter>
  </QueryClientProvider>,
  );
};
const at = () => screen.getByTestId('at').textContent;
const settle = () => new Promise((r) => setTimeout(r, 40));
const FINISH = '/finish-profile?returnTo=%2Fevent%2Fe1';
afterEach(cleanup);

describe('the redirect around /finish-profile, gate fields complete', () => {
  it('something left to ask: stays, with the page on screen', async () => {
    h.read.mockResolvedValue({ more: ['partner'] });
    mount(FINISH);
    expect(await screen.findByTestId('page')).toBeTruthy();
    expect(screen.queryByTestId('profile-loading')).toBeNull();
    expect(at()).toBe('/finish-profile');
  });
  it('not known yet: stays, on the loading screen', async () => {
    h.read.mockReturnValue(new Promise(() => {}));
    mount(FINISH);
    await settle();
    expect(at()).toBe('/finish-profile');
    expect(screen.getByTestId('profile-loading')).toBeTruthy();
    expect(screen.queryByTestId('page')).toBeNull();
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
  it('the question read failed but the account is locked: stays, never dropped on the home page', async () => {
    h.read.mockReset().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ more: ['partner'], mustFinish: true });
    mount(FINISH);
    await settle();
    expect(at()).toBe('/finish-profile');
    expect(screen.getByTestId('page')).toBeTruthy();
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
  ])('%s: a required answer left is asked first; only ones to skip left: on to the page', async (_n, to, end) => {
    h.read.mockReset().mockResolvedValue({ more: ['partner'], extras: ['bio'] });
    mount(`/finish-profile?returnTo=${to}`);
    expect(await screen.findByTestId('page')).toBeTruthy();
    expect(at()).toBe('/finish-profile');
    cleanup();
    h.read.mockResolvedValue({ more: [], extras: ['bio'] });
    mount(`/finish-profile?returnTo=${to}`);
    await waitFor(() => expect(at()).toBe(end));
  });
});
