// @vitest-environment jsdom
/**
 * Brief A (flag eventSheetBar): primaryKind picks the one big button; the bar renders exactly
 * that button when the flag is on and is unchanged when off; EventQuickActions hides pills per props.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ flag: { eventSheetBar: false, waysInV2: false } as Record<string, boolean> }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn() } }));
vi.mock('@/lib/eventLinkClicks', () => ({ recordEventLinkClick: vi.fn() }));
vi.mock('@/modules/event-page/bento/utils/eventActions', () => ({ shareEvent: vi.fn() }));
const api = vi.hoisted(() => ({ fetchPublicTicketTypes: vi.fn() }));
vi.mock('@/modules/tickets/ticketCheckoutApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/tickets/ticketCheckoutApi')>()),
  ...api,
}));

import { keepResolvedKind, primaryKind, type PrimaryKind } from '../primaryKind';
import { EventStickyActionBar } from '../EventStickyActionBar';
import { EventQuickActions } from '../EventQuickActions';
import type { PublicTicketType } from '@/modules/tickets/ticketCheckoutModel';

const base = { inSite: false, quiet: false, quietLabel: 'Sold out', pending: false, ticketUrl: null, directionsUrl: null };
const U = 'https://x.example.test';
const kinds: Array<[string, Partial<typeof base>, PrimaryKind]> = [
  ['inSite wins over everything', { inSite: true, quiet: true, pending: true, ticketUrl: U, directionsUrl: U }, 'buy'],
  ['choose a night', { quiet: true, quietLabel: 'Choose a night', ticketUrl: U }, 'choose-night'],
  ['quiet sold out', { quiet: true }, 'quiet'],
  ['quiet beats pending', { quiet: true, pending: true }, 'quiet'],
  ['pending beats link', { pending: true, ticketUrl: U, directionsUrl: U }, 'pending'],
  ['link beats directions', { ticketUrl: U, directionsUrl: U }, 'ticket-link'],
  ['directions only', { directionsUrl: U }, 'directions'],
  ['nothing', {}, 'none'],
];
describe('primaryKind', () => {
  it.each(kinds)('%s', (_n, patch, want) => {
    expect(primaryKind({ ...base, ...patch })).toBe(want);
  });
});

describe('keepResolvedKind (night switch keeps the Directions pill steady)', () => {
  const showDirections = (k: PrimaryKind | null) => k !== null && k !== 'pending' && k !== 'directions';
  it('resolved buy then pending keeps the last kind, so Directions stays shown', () => {
    const after = keepResolvedKind(keepResolvedKind(null, 'buy'), 'pending');
    expect(after).toBe('buy');
    expect(showDirections(after)).toBe(true);
  });
  it('first report of pending (nothing resolved) stays pending', () => {
    expect(keepResolvedKind(null, 'pending')).toBe('pending');
  });
  it('resolved then directions hides the pill', () => {
    expect(showDirections(keepResolvedKind('buy', 'directions'))).toBe(false);
  });
});

const mk = (p: Partial<PublicTicketType> = {}): PublicTicketType => ({
  id: 'a', occurrenceId: null, name: 'A', pricePence: 1200, status: 'on_sale', remaining: 30, salesOpenAt: null, salesCloseAt: null, ...p,
});
type BarRow = { name: string; types: PublicTicketType[]; link: string | null; dir: string | null; ticketing: boolean; kind: PrimaryKind };
const barRows: BarRow[] = [
  { name: 'buy', types: [mk()], link: U, dir: U, ticketing: true, kind: 'buy' },
  { name: 'quiet', types: [mk({ status: 'sold_out', remaining: 0 })], link: U, dir: U, ticketing: true, kind: 'quiet' },
  { name: 'choose-night', types: [mk({ needsNight: true })], link: U, dir: U, ticketing: true, kind: 'choose-night' },
  { name: 'ticket-link', types: [], link: U, dir: U, ticketing: true, kind: 'ticket-link' },
  { name: 'directions', types: [], link: null, dir: U, ticketing: false, kind: 'directions' },
  { name: 'none', types: [], link: null, dir: null, ticketing: false, kind: 'none' },
];

function renderBar(r: BarRow, onPrimaryKind?: (k: PrimaryKind) => void) {
  api.fetchPublicTicketTypes.mockImplementation(async () => r.types);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <EventStickyActionBar
        eventId="e1"
        directionsUrl={r.dir}
        ticketUrl={r.link}
        inSiteTicketing={r.ticketing}
        shareTitle="t"
        shareSubtitle={null}
        canAddToCalendar
        onAddToCalendar={() => {}}
        onPrimaryKind={onPrimaryKind}
      />
    </QueryClientProvider>,
  );
}
const bar = () => document.querySelector('[data-sticky-action-bar]');
const settle = async (r: BarRow) => {
  if (r.kind === 'none') return;
  await waitFor(() => expect(document.querySelector('[data-testid="buy-pending"]')).toBeNull());
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  h.flag.eventSheetBar = false;
});

describe('bar, flag OFF: today (all four buttons stay)', () => {
  it.each(barRows)('$name', async (r) => {
    renderBar(r);
    await settle(r);
    expect(bar()).not.toBeNull();
    expect(screen.getByLabelText('Share')).toBeTruthy();
    expect(screen.getByLabelText('Add to calendar')).toBeTruthy();
    expect(!!screen.queryByText(/directions/i)).toBe(!!r.dir);
  });
});

describe('bar, flag ON: one big button', () => {
  it.each(barRows)('$name', async (r) => {
    h.flag.eventSheetBar = true;
    const seen: PrimaryKind[] = [];
    renderBar(r, (k) => seen.push(k));
    await settle(r);
    expect(screen.queryByLabelText('Share')).toBeNull();
    expect(screen.queryByLabelText('Add to calendar')).toBeNull();
    const buttons = bar() ? bar()!.querySelectorAll('button:not([aria-label]), a[data-primary], a[href]') : [];
    if (r.kind === 'none') {
      expect(bar()).toBeNull();
    } else {
      // "Tickets elsewhere" is the small link above the bar, not a button.
      const big = Array.from(buttons).filter((el) => el.getAttribute('data-testid') !== 'tickets-elsewhere');
      expect(big.length).toBe(1);
      // Directions never rides along as a second button unless it IS the big one.
      expect(!!screen.queryByText(/directions/i)).toBe(r.kind === 'directions');
    }
    expect(seen[seen.length - 1]).toBe(r.kind);
  });
});

describe('bar, flag ON: pending while the probe has not answered', () => {
  it('reports pending, then settles on the real kind (no Directions button meanwhile)', async () => {
    h.flag.eventSheetBar = true;
    let release: (v: PublicTicketType[]) => void = () => {};
    api.fetchPublicTicketTypes.mockImplementation(() => new Promise<PublicTicketType[]>((r) => { release = r; }));
    const seen: PrimaryKind[] = [];
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <EventStickyActionBar eventId="e1" directionsUrl={U} ticketUrl={null} inSiteTicketing shareTitle="t" shareSubtitle={null} canAddToCalendar onAddToCalendar={() => {}} onPrimaryKind={(k) => seen.push(k)} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(seen).toContain('pending'));
    expect(seen).not.toContain('directions');
    release([mk()]);
    await waitFor(() => expect(seen[seen.length - 1]).toBe('buy'));
  });
});

describe('EventQuickActions', () => {
  const props = { eventId: 'e1', directionsUrl: U, showDirections: true, canAddToCalendar: true, onAddToCalendar: () => {}, shareTitle: 't', shareSubtitle: null };
  it.each([
    ['all three', {}, ['Directions', 'Calendar', 'Share']],
    ['directions hidden by prop', { showDirections: false }, ['Calendar', 'Share']],
    ['no directions url', { directionsUrl: null }, ['Calendar', 'Share']],
    ['no calendar', { canAddToCalendar: false }, ['Directions', 'Share']],
    ['share only', { showDirections: false, canAddToCalendar: false }, ['Share']],
  ])('%s', (_n, patch, want) => {
    render(<EventQuickActions {...props} {...patch} />);
    for (const l of ['Directions', 'Calendar', 'Share']) {
      expect(!!screen.queryByText(l)).toBe(want.includes(l));
    }
  });
});
