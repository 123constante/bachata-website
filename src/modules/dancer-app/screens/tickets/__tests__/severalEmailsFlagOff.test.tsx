// @vitest-environment jsdom
/**
 * Several emails C4b: both mount points. Switch OFF = AccountLinkPanel and no sign-in RPC; ON = the new
 * entry. The ON case proves the OFF assertions can fail.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ on: false, postpay: false, profile: null as unknown }));
const rpcLoose = vi.hoisted(() => vi.fn());

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: { ...real.flags, publicTicketing: true, get severalEmails() { return h.on; } } };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose }));
vi.mock('@/lib/buyerOnboardingFlag', () => ({ BUYER_ONBOARDING_ENABLED: true }));
vi.mock('@/lib/postpayTicketsTabFlag', () => ({ get POSTPAY_TICKETS_TAB_ENABLED() { return h.postpay; } }));
vi.mock('../TicketsEmailEntry', () => ({ default: () => <div data-testid="new-email-entry" /> }));
vi.mock('../../../api/accountLink', async (orig) => ({
  ...(await orig<typeof import('../../../api/accountLink')>()),
  fetchAccountLinks: () => Promise.resolve({ ok: true, value: [] }),
}));
vi.mock('@/modules/tickets/myTicketsApi', () => ({
  fetchMyTickets: () => Promise.resolve({ kind: 'ok', reply: { tickets: [], truncated: false, totalCount: 0 } }),
  fetchOrderQr: vi.fn(),
}));
vi.mock('@/modules/tickets/ticketCheckoutApi', () => ({ readOrderStatus: vi.fn() }));
vi.mock('../../../api/useMyDancerEdit', () => ({
  useMyDancerEdit: () => ({ isPending: false, isError: false, error: null, data: h.profile, refetch: () => undefined }),
}));
vi.mock('../../options/NoProfileWayOut', () => ({ default: () => null }));
vi.mock('../../home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));

import TicketsScreen from '../TicketsScreen';
import MeScreen from '../../me/MeScreen';
import { ProfileSheetProvider } from '../../../shell/profileSheet';
import { CITY_LONDON, makeProfile } from '../../../api/fixtures';

const mount = (name: 'tickets' | 'me') => {
  h.postpay = name === 'me';
  render(
    <MemoryRouter>
      {name === 'me' ? <MeScreen /> : (
        <ProfileSheetProvider incomplete={false} viewOnly={false}><TicketsScreen /></ProfileSheetProvider>
      )}
    </MemoryRouter>,
  );
};

beforeEach(() => {
  h.on = false;
  h.profile = { ...makeProfile({ first_name: 'Sofia', surname: 'Reyes', based_city_id: CITY_LONDON.id } as never), city_name: 'London' };
  rpcLoose.mockReset().mockResolvedValue({ data: null, error: null });
});
afterEach(cleanup);

describe.each(['tickets', 'me'] as const)('several emails switch on the %s screen', (name) => {
  it('OFF keeps AccountLinkPanel and makes no sign-in RPC', async () => {
    mount(name);
    // Me (cream look) draws its own row for the same linked-accounts calls; Tickets keeps the panel.
    if (name === 'me') await waitFor(() => expect(screen.getByTestId('dancer-screen-me').getAttribute('data-link')).toBe('on'));
    else expect(await screen.findByTestId('account-link-panel')).toBeTruthy();
    expect(screen.queryByTestId('new-email-entry')).toBeNull();
    expect(rpcLoose.mock.calls.filter((c) => String(c[0]).includes('signin'))).toEqual([]);
  });

  it('ON shows the new entry instead', async () => {
    h.on = true;
    mount(name);
    expect(await screen.findByTestId('new-email-entry')).toBeTruthy();
    expect(screen.queryByTestId('account-link-panel')).toBeNull();
  });
});
