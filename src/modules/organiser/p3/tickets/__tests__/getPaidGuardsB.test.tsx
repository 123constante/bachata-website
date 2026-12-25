// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import { flags } from '@/lib/featureFlags';
import { SHAPES, type Shape } from './fixtures';
import { dataMock, load, ok, show, q } from './harness';

vi.mock('../data', (orig) => dataMock(orig as never));

import { GetPaidScreen } from '../GetPaid';

const mut = flags as { organiserGuardsB: boolean; organiserLookTickets: boolean };

afterEach(() => { vi.unstubAllEnvs(); q.onboard.switchedOff = false; cleanup(); mut.organiserGuardsB = false; mut.organiserLookTickets = false; });

const connected = (payouts: unknown) => {
  load({ ...SHAPES.bare, role: 'owner', stripe: 'connected' } as Shape);
  q.stripe = { query: ok({ charges_enabled: true, payouts_enabled: payouts, details_submitted: true }), state: 'connected' };
};
const GP = '/account/p3/you/get-paid';

describe.each([false, true])('GetPaid payouts off (P371), V2 look %s', (look) => {
  it('flag on + payouts false: Stripe button shown', () => {
    vi.stubEnv('VITE_ENABLE_STRIPE_NUDGE_V2', 'true');
    mut.organiserGuardsB = true; mut.organiserLookTickets = look;
    connected(false);
    show(<GetPaidScreen />, GP);
    expect(screen.getByTestId('tix-hub-go').textContent).toBe('Finish setting up with Stripe');
  });
  it.each([[true], [undefined], [null]])('flag on + payouts %s: unchanged, no button', (p) => {
    vi.stubEnv('VITE_ENABLE_STRIPE_NUDGE_V2', 'true');
    mut.organiserGuardsB = true; mut.organiserLookTickets = look;
    connected(p);
    show(<GetPaidScreen />, GP);
    expect(screen.queryByTestId('tix-getpaid-go')).toBeNull();
    expect(screen.queryByTestId('tix-hub-go')).toBeNull();
    // The drawn screen shows no steps once connected, just the connected line.
    expect(screen.queryByTestId('tix-hub-step-done')).toBeNull();
    expect(screen.getByTestId('tix-hub-connected')).toBeTruthy();
  });
  it('flag off + payouts false: unchanged', () => {
    vi.stubEnv('VITE_ENABLE_STRIPE_NUDGE_V2', 'true');
    mut.organiserLookTickets = look;
    connected(false);
    show(<GetPaidScreen />, GP);
    expect(screen.queryByTestId('tix-getpaid-go')).toBeNull();
    expect(screen.queryByTestId('tix-hub-go')).toBeNull();
    // The drawn screen shows no steps once connected, just the connected line.
    expect(screen.queryByTestId('tix-hub-step-done')).toBeNull();
    expect(screen.getByTestId('tix-hub-connected')).toBeTruthy();
  });
  it('flag on + payouts false: the last step is not ticked', () => {
    vi.stubEnv('VITE_ENABLE_STRIPE_NUDGE_V2', 'true');
    mut.organiserGuardsB = true; mut.organiserLookTickets = look;
    connected(false);
    show(<GetPaidScreen />, GP);
    expect(screen.getByTestId('tix-hub-step-done').getAttribute('data-done')).toBe('false');
    expect(screen.queryByTestId('tix-hub-connected')).toBeNull();
  });
  it('flag B on + nudgeV2 off + payouts false: no Finish button', () => {
    mut.organiserGuardsB = true; mut.organiserLookTickets = look;
    connected(false);
    show(<GetPaidScreen />, GP);
    expect(screen.queryByTestId('tix-getpaid-go')).toBeNull();
    expect(screen.queryByTestId('tix-hub-go')).toBeNull();
    expect(screen.queryByText('Finish setting up with Stripe')).toBeNull();
  });
  it('flag on + payouts false + switched off: no go button', () => {
    vi.stubEnv('VITE_ENABLE_STRIPE_NUDGE_V2', 'true');
    mut.organiserGuardsB = true; mut.organiserLookTickets = look;
    connected(false);
    q.onboard.switchedOff = true;
    show(<GetPaidScreen />, GP);
    expect(screen.queryByTestId('tix-hub-go')).toBeNull();
    expect(screen.queryByTestId('tix-getpaid-go')).toBeNull();
    expect(screen.getByTestId('tix-getpaid-off')).toBeTruthy();
  });
});
