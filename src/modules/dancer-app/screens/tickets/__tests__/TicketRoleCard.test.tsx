// @vitest-environment jsdom
/** The one-tap lead/follow card on the poster ticket screen: the real save path over the fake backend. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ poster: true, kind: 'tickets' }));
const trackAuthStep = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep }));
vi.mock('@/lib/featureFlags', () => ({ flags: { publicTicketing: true, get dancerSignupPoster() { return h.poster; } } }));
vi.mock('../useTicketCard', () => ({ useTicketCard: () => ({ view: { kind: h.kind, tickets: [], free: false, eventId: null }, retry: () => {} }) }));
vi.mock('../TicketCard', () => ({ default: () => null, PosterTickets: () => null }));

import TicketsScreen from '../TicketsScreen';
import { ROLE_CARD_COPY } from '../TicketRoleCard';
import { createFakeBackend } from '../../../api/fakeBackend';
import { makeProfile } from '../../../api/fixtures';
import { setFakeBackend } from '../../../api/rpc';
import type { DanceRole, MyDancerEdit } from '../../../api/types';
import { ViewOnlyContext } from '../../../gate/viewOnly';
import { ProfileSheetProvider } from '../../../shell/profileSheet';
import { setTestUser } from '../../../shell/testAuth';
import { PosterLead } from '../../onboarding/PosterSteps';
import { myDancerEditKey } from '../../../api/useMyDancerEdit';

const USER = 'a1000000-0000-4000-8000-000000000001';
const profile = makeProfile({ first_name: 'Ana', dance_role: null });

// `read`: the profile is already in the cache, so "no card" cannot pass just because the read is still pending.
const mount = async ({ person = profile as MyDancerEdit, viewOnly = false, incomplete = true, read = false } = {}) => {
  const backend = createFakeBackend({ profile: person });
  setFakeBackend(backend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (read) client.setQueryData(myDancerEditKey(USER), person);
  render(
    <QueryClientProvider client={client}>
      <ViewOnlyContext.Provider value={viewOnly}>
        <MemoryRouter>
          <ProfileSheetProvider incomplete={incomplete} viewOnly={viewOnly}><TicketsScreen /></ProfileSheetProvider>
        </MemoryRouter>
      </ViewOnlyContext.Provider>
    </QueryClientProvider>,
  );
  await settle();
  return { backend, client };
};
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const card = () => screen.queryByTestId('tickets-role-card');
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const tap = async (name: string) => { fireEvent.click(await screen.findByRole('button', { name })); await settle(); };
const saves = (b: ReturnType<typeof createFakeBackend>) => b.calls.filter((c) => c.fn === 'saveMyDancerProfile');

beforeEach(() => {
  h.poster = true;
  h.kind = 'tickets';
  trackAuthStep.mockReset();
  setTestUser({ id: USER });
});
afterEach(() => { cleanup(); setFakeBackend(null); vi.restoreAllMocks(); });

describe('TicketRoleCard: saving', () => {
  it.each([['Leader', 'Leader'], ['Follower', 'Follower'], ['Both', 'Lead and Follow']])('one tap on %s sends one save with only dance_role, counted once', async (label, value) => {
    const { backend } = await mount();
    const before = backend.current()!;
    await tap(label);
    expect(saves(backend)).toHaveLength(1);
    expect(saves(backend)[0].args).toEqual({ dance_role: value });
    expect(screen.getByText(`${ROLE_CARD_COPY.saved}: ${label}`)).toBeTruthy();
    expect(trackAuthStep.mock.calls).toEqual([[{ step: 'ticket_role', outcome: 'ok' }]]);
    // No other stored field changes (strength and complete are derived from the role).
    const { dance_role, strength, complete, ...rest } = backend.current()!;
    const { dance_role: _r, strength: _s, complete: _c, ...was } = before;
    expect(dance_role).toBe(value);
    expect(rest).toEqual(was);
  });

  it('two quick taps send one save', async () => {
    const { backend } = await mount();
    const leader = await screen.findByRole('button', { name: 'Leader' });
    const follower = button('Follower');
    act(() => { leader.click(); follower.click(); });
    await settle();
    expect(saves(backend)).toHaveLength(1);
    expect(trackAuthStep).toHaveBeenCalledTimes(1);
  });

  it('failed save shows the message, keeps the buttons and counts nothing', async () => {
    const { backend } = await mount();
    backend.failNextWith('rate_limited');
    await tap('Leader');
    expect(screen.getByRole('alert').textContent).toBeTruthy();
    expect(button('Leader').disabled).toBe(false);
    expect(card()?.getAttribute('data-state')).toBe('error');
    expect(trackAuthStep).not.toHaveBeenCalled();
  });

  it('offline: message, buttons stay, nothing sent or counted', async () => {
    const { backend } = await mount();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await tap('Follower');
    expect(screen.getByRole('alert').textContent).toBe(ROLE_CARD_COPY.offline);
    expect(button('Follower').disabled).toBe(false);
    expect(saves(backend)).toHaveLength(0);
    expect(trackAuthStep).not.toHaveBeenCalled();
  });

  it('Start\u2019s lead step arrives with the saved role', async () => {
    const { client } = await mount();
    await tap('Follower');
    const saved = client.getQueryData<MyDancerEdit>(myDancerEditKey(USER))!;
    cleanup();
    render(<PosterLead profile={saved} busy={false} error={null} plain={false} onSubmit={() => {}} draftUser={USER} />);
    expect(screen.getByTestId('poster-lead-follower').getAttribute('aria-checked')).toBe('true');
  });
});

describe('TicketRoleCard: when it shows', () => {
  it.each(['tickets', 'none'])('shows for ticket view %s', async (kind) => {
    h.kind = kind;
    await mount();
    expect(await screen.findByTestId('tickets-role-card')).toBeTruthy();
  });

  it.each(['loading', 'pending', 'processing', 'paid_email', 'failed', 'qr_error'])('no card for ticket view %s', async (kind) => {
    h.kind = kind;
    await mount({ read: true });
    expect(card()).toBeNull();
  });

  it('no card for view-only', async () => {
    await mount({ viewOnly: true, read: true });
    expect(card()).toBeNull();
  });

  it.each<DanceRole>(['Leader', 'Follower', 'Lead and Follow'])('no card when the role is already %s', async (dance_role) => {
    await mount({ person: makeProfile({ first_name: 'Ana', dance_role }), read: true });
    expect(card()).toBeNull();
  });

  it('no card while the profile is not read, on a finished profile, or with the poster off', async () => {
    setTestUser(null);
    await mount();
    expect(card()).toBeNull();
    cleanup();
    setTestUser({ id: USER });
    await mount({ incomplete: false, read: true });
    expect(card()).toBeNull();
    cleanup();
    h.poster = false;
    await mount({ read: true });
    expect(card()).toBeNull();
  });
});
