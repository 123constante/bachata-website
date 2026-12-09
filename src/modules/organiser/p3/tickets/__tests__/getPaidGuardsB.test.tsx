// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import { flags } from '@/lib/featureFlags';
import { SHAPES, type Shape } from './fixtures';
import { dataMock, load, ok, show, q } from './harness';

vi.mock('../data', (orig) => dataMock(orig as never));

import { GetPaidScreen } from '../GetPaid';

afterEach(() => { cleanup(); flags.organiserGuardsB = false; flags.organiserLookTickets = false; });

const connected = (payouts: unknown) => {
  load({ ...SHAPES.bare, role: 'owner', stripe: 'connected' } as Shape);
  q.stripe = { query: ok({ charges_enabled: true, payouts_enabled: payouts, details_submitted: true }), state: 'connected' };
};
const GP = '/account/p3/you/get-paid';

describe.each([false, true])('GetPaid payouts off (P371), V2 look %s', (look) => {
  it('flag on + payouts false: Stripe button shown', () => {
    flags.organiserGuardsB = true; flags.organiserLookTickets = look;
    connected(false);
    show(<GetPaidScreen />, GP);
    expect(screen.getByTestId('tix-getpaid-go').textContent).toBe('Finish setting up with Stripe');
  });
  it.each([[true], [undefined], [null]])('flag on + payouts %s: unchanged, no button', (p) => {
    flags.organiserGuardsB = true; flags.organiserLookTickets = look;
    connected(p);
    show(<GetPaidScreen />, GP);
    expect(screen.queryByTestId('tix-getpaid-go')).toBeNull();
  });
  it('flag off + payouts false: unchanged', () => {
    flags.organiserLookTickets = look;
    connected(false);
    show(<GetPaidScreen />, GP);
    expect(screen.queryByTestId('tix-getpaid-go')).toBeNull();
  });
});
