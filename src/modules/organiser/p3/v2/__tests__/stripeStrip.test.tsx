// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({
  flag: true,
  role: 'owner' as string,
  home: true,
  admin: false,
  stripeState: 'started' as string | null,
  types: { isSuccess: true, data: [{ status: 'on_sale', pricePence: 1000 }] as unknown[] | undefined },
  stripeArgs: [] as unknown[],
  typesArgs: [] as unknown[],
}));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserTicketing' ? h.flag : t[k as string]) }) };
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: h.home ? { organisers: [{ id: 'o1', role: h.role, series: [{ id: 's1' }] }] } : undefined }) }));
vi.mock('../../tickets/data', () => ({
  organiserOfSeries: (home: { organisers: Array<{ id: string; role: string; series: Array<{ id: string }> }> } | undefined, id: string) => {
    const org = home?.organisers.find((o) => o.series.some((s) => s.id === id));
    return org ? { org, series: org.series[0] } : null;
  },
  useStripe: (...a: unknown[]) => { h.stripeArgs = a; return { state: a[0] ? h.stripeState : null }; },
  useSeriesTypes: (...a: unknown[]) => { h.typesArgs = a; return h.types; },
}));
import { StripeStrip } from '../StripeStrip';

const night = (s = 'scheduled') => ({ id: 'n', occurrence_date: '2026-12-04', lifecycle_status: s });
const ws = (lc = 'live', dates: unknown[] = [night()]) => ({ series: { id: 's1', lifecycle_status: lc }, organiserIds: ['o9'], dates }) as unknown as EventWorkspace;
const show = (w = ws(), every = false) => render(<MemoryRouter><StripeStrip ws={w} every={every} /></MemoryRouter>);
const shown = () => screen.queryByTestId('evs-stripe') !== null;

beforeEach(() => { h.flag = true; h.role = 'owner'; h.home = true; h.admin = false; h.stripeState = 'started'; h.types = { isSuccess: true, data: [{ status: 'on_sale', pricePence: 1000 }] }; h.stripeArgs = []; h.typesArgs = []; });
afterEach(cleanup);

describe('StripeStrip: each rule flipped once', () => {
  const rows: Array<[string, () => void, () => ReturnType<typeof show>, boolean]> = [
    ['all rules met (started)', () => undefined, () => show(), true],
    ['waiting also shows', () => { h.stripeState = 'waiting'; }, () => show(), true],
    ['none (no account) shows', () => { h.stripeState = 'none'; }, () => show(), true],
    ['paused series shows', () => undefined, () => show(ws('paused')), true],
    ['flag off hides', () => { h.flag = false; }, () => show(), false],
    ['an admin who is a manager here shows', () => { h.role = 'manager'; h.admin = true; }, () => show(), true],
    ['manager hides', () => { h.role = 'manager'; }, () => show(), false],
    ['home not loaded hides', () => { h.home = false; }, () => show(), false],
    ['draft hides', () => undefined, () => show(ws('draft')), false],
    ['ended hides', () => undefined, () => show(ws('ended')), false],
    ['Every tab hides', () => undefined, () => show(ws(), true), false],
    ['all nights cancelled hides', () => undefined, () => show(ws('live', [night('cancelled'), night('cancelled')])), false],
    ['one night cancelled still shows', () => undefined, () => show(ws('live', [night('cancelled'), night()])), true],
    ['no on_sale type hides', () => { h.types = { isSuccess: true, data: [{ status: 'draft', pricePence: 1000 }] }; }, () => show(), false],
    ['free on_sale type hides', () => { h.types = { isSuccess: true, data: [{ status: 'on_sale', pricePence: 0 }] }; }, () => show(), false],
    ['types loading hides', () => { h.types = { isSuccess: false, data: undefined }; }, () => show(), false],
    ['Stripe connected hides', () => { h.stripeState = 'connected'; }, () => show(), false],
    ['Stripe loading/failed hides', () => { h.stripeState = null; }, () => show(), false],
  ];
  it.each(rows)('%s', (_n, setup, go, want) => { setup(); go(); expect(shown()).toBe(want); });
});

describe('StripeStrip: reads and link', () => {
  it('a manager triggers no Stripe or ticket-type read', () => {
    h.role = 'manager';
    show();
    expect(h.stripeArgs[0]).toBeUndefined();
    expect(h.typesArgs[0]).toBeUndefined();
    expect(h.typesArgs[3]).toBe(false);
  });
  it('the owner reads for their organiser', () => {
    show();
    expect(h.stripeArgs[0]).toBe('o1');
    expect(h.typesArgs.slice(0, 2)).toEqual(['o1', 's1']);
  });
  it('shows the words and Open Stripe goes to Get paid with a return to the event', () => {
    show();
    expect(screen.getByText('Stripe needs more from you')).toBeTruthy();
    expect(screen.getByText('Paid tickets are off until you give Stripe what it asks for.')).toBeTruthy();
    const a = screen.getByText('Open Stripe').closest('a') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toBe(`/account/p3/you/get-paid?o=o1&returnTo=${encodeURIComponent('/account/p3/events/s1')}`);
  });
});

it('an admin who does not run the event sees the warning for its page, with no link to their own Get paid', () => {
  h.admin = true; h.home = false;
  show();
  expect(shown()).toBe(true);
  expect(h.stripeArgs[0]).toBe('o9');
  expect(screen.queryByTestId('evs-stripe-open')).toBeNull();
});
