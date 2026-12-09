// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';

vi.mock('../../tickets/data', () => ({
  useStripe: () => ({ query: { isSuccess: true, data: { charges_enabled: true, payouts_enabled: false, details_submitted: true } } }),
}));
import { StripeStatusCard } from '../StripeStatusCard';

const saved = { ...flags };
afterEach(() => { cleanup(); Object.assign(flags, saved); });

describe('StripeStatusCard "more" (organiserGuardsB, P371)', () => {
  it.each([[false], [true]])('selling switched off: no card (look %s)', (look) => {
    Object.assign(flags, { stripeNudgeV2: true, organiserGuardsB: true, organiserTicketing: false });
    const { container } = render(<MemoryRouter><StripeStatusCard organiserId="o1" role="owner" look={look} /></MemoryRouter>);
    expect(container.innerHTML).toBe('');
  });
  it('selling switched on: the card shows', () => {
    Object.assign(flags, { stripeNudgeV2: true, organiserGuardsB: true, organiserTicketing: true });
    render(<MemoryRouter><StripeStatusCard organiserId="o1" role="owner" /></MemoryRouter>);
    expect(screen.getByTestId('stripe-status-card').getAttribute('data-kind')).toBe('more');
  });
});
