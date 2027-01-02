// @vitest-environment jsdom
/**
 * Job A: EventStickyActionBar variant="block" (event page) is one edge-to-edge one-word block;
 * the default variant (FestivalDetail) is unchanged.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ flag: { eventSheetBar: false, waysInV2: true } as Record<string, boolean>, click: vi.fn() }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn() } }));
vi.mock('@/lib/eventLinkClicks', () => ({ recordEventLinkClick: h.click }));
vi.mock('@/modules/event-page/bento/utils/eventActions', () => ({ shareEvent: vi.fn() }));
const api = vi.hoisted(() => ({ fetchPublicTicketTypes: vi.fn() }));
vi.mock('@/modules/tickets/ticketCheckoutApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/tickets/ticketCheckoutApi')>()),
  ...api,
}));

import { EventStickyActionBar } from '../EventStickyActionBar';
import type { PublicTicketType } from '@/modules/tickets/ticketCheckoutModel';

const U = 'https://tickets.example.test';
const D = 'https://maps.example.test';
const mk = (p: Partial<PublicTicketType> = {}): PublicTicketType => ({
  id: 'a', occurrenceId: null, name: 'A', pricePence: 1200, status: 'on_sale', remaining: 30, salesOpenAt: null, salesCloseAt: null, ...p,
});

type Opts = { types?: PublicTicketType[]; link?: string | null; dir?: string | null; ticketing?: boolean; variant?: 'block' | 'default'; doorToo?: boolean; onOpenTickets?: () => void; panel?: HTMLElement | null; payWords?: string };
function renderBar(o: Opts = {}) {
  api.fetchPublicTicketTypes.mockImplementation(async () => o.types ?? []);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <EventStickyActionBar
        eventId="e1"
        directionsUrl={o.dir === undefined ? D : o.dir}
        ticketUrl={o.link === undefined ? U : o.link}
        inSiteTicketing={o.ticketing ?? false}
        variant={o.variant ?? 'block'}
        doorToo={o.doorToo}
        onOpenTickets={o.onOpenTickets}
        panel={o.panel}
        payWords={o.payWords}
        shareTitle="t"
        shareSubtitle={null}
        canAddToCalendar
        onAddToCalendar={() => {}}
      />
    </QueryClientProvider>,
  );
}
const bar = () => document.querySelector('[data-sticky-action-bar]');
const settle = () => waitFor(() => expect(document.querySelector('[data-testid="buy-pending"]')).toBeNull());

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.clearAllMocks();
  h.flag.eventSheetBar = false;
});

describe('block variant', () => {
  it('in-site buy: TICKETS opens the Tickets page, one block, no icon buttons', async () => {
    const open = vi.fn();
    renderBar({ types: [mk()], ticketing: true, onOpenTickets: open });
    const b = await screen.findByTestId('buy-in-site');
    expect(b.textContent).toBe('TICKETS');
    expect(b.getAttribute('data-primary')).toBe('true');
    expect(bar()).not.toBeNull();
    expect(screen.queryByLabelText('Share')).toBeNull();
    expect(screen.queryByLabelText('Add to calendar')).toBeNull();
    expect(screen.queryByText(/directions/i)).toBeNull();
    fireEvent.click(b);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('organiser link: TICKETS goes there and records the click as today', () => {
    renderBar({ types: [], ticketing: false });
    const a = screen.getByText('TICKETS').closest('a') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toBe(U);
    expect(a.getAttribute('data-primary')).toBe('true');
    fireEvent.click(a);
    expect(h.click).toHaveBeenCalledWith({ eventId: 'e1', linkType: 'ticket', targetUrl: U, source: 'bento_action_bar:ticket' });
  });

  it('no ticket link: DIRECTIONS, records the click', () => {
    renderBar({ link: null });
    const a = screen.getByText('DIRECTIONS').closest('a') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toBe(D);
    fireEvent.click(a);
    expect(h.click).toHaveBeenCalledWith({ eventId: 'e1', linkType: 'other', targetUrl: D, source: 'bento_action_bar:directions' });
  });

  it('works as one button whatever eventSheetBar says', async () => {
    for (const v of [true, false]) {
      h.flag.eventSheetBar = v;
      renderBar({ link: null });
      expect(screen.getAllByText('DIRECTIONS')).toHaveLength(1);
      cleanup();
    }
  });

  it('sold out: dark disabled block with the small Tickets elsewhere link above', async () => {
    renderBar({ types: [mk({ status: 'sold_out', remaining: 0 })], ticketing: true });
    const b = await screen.findByTestId('buy-quiet');
    expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(b.textContent).toBe('Sold out');
    expect(b.style.background).toMatch(/36, 59, 54|#243b36/i);
    const el = screen.getByTestId('tickets-elsewhere');
    fireEvent.click(el);
    expect(h.click).toHaveBeenCalledWith({ eventId: 'e1', linkType: 'ticket', targetUrl: U, source: 'bento_action_bar:ticket' });
  });

  it('sold out with pay at the door: full words on one line (no wrapping)', async () => {
    renderBar({ types: [mk({ status: 'sold_out', remaining: 0 })], ticketing: true, doorToo: true });
    const b = await screen.findByTestId('buy-quiet');
    expect(b.textContent).toBe('Sold out online. Pay at the door.');
    expect(b.style.whiteSpace).toBe('nowrap');
    expect(parseFloat(b.style.letterSpacing)).toBeLessThan(0.06 * 15 / 13);
  });

  it('sold out, no organiser link: no Tickets elsewhere', async () => {
    renderBar({ types: [mk({ status: 'sold_out', remaining: 0 })], ticketing: true, link: null });
    await screen.findByTestId('buy-quiet');
    expect(screen.queryByTestId('tickets-elsewhere')).toBeNull();
  });

  it('choose a night: dark block that still opens the Tickets page', async () => {
    const open = vi.fn();
    renderBar({ types: [mk({ needsNight: true })], ticketing: true, onOpenTickets: open });
    const b = await screen.findByTestId('buy-choose-night');
    expect(b.textContent).toBe('Choose a night');
    fireEvent.click(b);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('checking: blank dimmed block, no words', () => {
    api.fetchPublicTicketTypes.mockImplementation(() => new Promise(() => {}));
    renderBar({ ticketing: true });
    const p = screen.getByTestId('buy-pending');
    expect(p.textContent).toBe('');
    expect(p.getAttribute('aria-hidden')).toBe('true');
    expect(p.style.opacity).toBe('0.6');
  });

  it('ended / cancelled / paused (no link, no directions): nothing at all', async () => {
    renderBar({ link: null, dir: null });
    await settle();
    expect(bar()).toBeNull();
  });

  it('block is 58px plus the safe area, edge to edge, max 430 centred', () => {
    renderBar({ link: null });
    const a = screen.getByText('DIRECTIONS');
    expect(a.style.height).toBe('calc(58px + env(safe-area-inset-bottom))');
    expect(a.style.width).toBe('100%');
    expect(bar()!.getAttribute('data-sticky-action-bar')).toBe('always');
    expect(bar()!.firstElementChild!.className).toContain('max-w-[430px]');
  });
});

describe('default variant is unchanged (FestivalDetail)', () => {
  it('keeps the pill bar words and icon buttons', () => {
    renderBar({ variant: 'default' });
    expect(screen.getByText('Get Tickets')).toBeTruthy();
    expect(screen.getByText('Directions')).toBeTruthy();
    expect(screen.getByLabelText('Share')).toBeTruthy();
    expect(screen.getByLabelText('Add to calendar')).toBeTruthy();
    expect(bar()!.getAttribute('data-variant')).toBeNull();
  });
  it('in-site buy still says Buy tickets', async () => {
    renderBar({ types: [mk()], ticketing: true, variant: 'default' });
    expect((await screen.findByTestId('buy-in-site')).textContent).toContain('Buy tickets');
  });
});

describe('computer side panel: the bar renders inside it, never along the window bottom too', () => {
  const panelEl = () => document.body.appendChild(document.createElement('aside'));
  const shapes: Array<[string, Opts, string]> = [
    ['buy', { types: [mk()], ticketing: true }, '[data-testid="buy-in-site"]'],
    ['organiser link', {}, 'a[data-primary="true"]'],
    ['sold out', { types: [mk({ status: 'sold_out', remaining: 0 })], ticketing: true }, '[data-testid="buy-quiet"]'],
    ['directions', { link: null }, 'a[data-primary="true"]'],
    ['how to pay', { link: null, dir: null, payWords: 'Pay at the door' }, '[data-sticky-action-bar]'],
    ['pill bar', { variant: 'default' }, '[data-sticky-action-bar]'],
  ];
  it.each(shapes)('%s', async (_name, opts, primary) => {
    const panel = panelEl();
    renderBar({ ...opts, panel });
    await waitFor(() => expect(panel.querySelector(primary)).not.toBeNull());
    await settle();
    expect(document.querySelectorAll('[data-sticky-action-bar]')).toHaveLength(1);
    expect(panel.contains(bar())).toBe(true);
  });

  it('nothing to offer: the panel stays empty', async () => {
    const panel = panelEl();
    renderBar({ link: null, dir: null, panel });
    await settle();
    expect(panel.childElementCount).toBe(0);
  });

  it('no panel (phones, FestivalDetail): the bar is on the body as before', () => {
    renderBar({ panel: null });
    expect(bar()!.parentElement).toBe(document.body);
  });
});
