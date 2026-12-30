// @vitest-environment jsdom
/**
 * TICKET_LEAD_IN_SITE (fix round 2): screen x shape table on the REAL page. Mounts BentoPage
 * against a fake Supabase and reads (a) the sticky bar's primary action, (b) whether the
 * organiser's link is on screen, (c) the offer URL in the JSON-LD <script> the page emits.
 * Nothing here re-implements ticketOfferUrl: the URL is read out of the rendered script.
 *
 * A MutationObserver records every committed bar state, so "never two primaries" and "her
 * link never flashes on a live night" are checked across the whole run, not just at the end.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import './jsdomPolyfills';

const LINK = 'https://tickets.example.test/ritmo';


const h = vi.hoisted(() => {
  const state = {
    link: null as string | null,
    // The organiser's own external ticket rows (meta_data_public.tickets); a pure in-site event has none.
    rows: true,
    past: false,
    occurrence: 'o1' as string,
    // Flag eventSheetBar rows: a venue (for Directions) and a cancelled night.
    venue: false,
    cancelled: false,
    // ticket_types_public_v2 rows by night; a function returning a promise lets a row hang.
    types: (_occ: string | null): Promise<unknown[]> => Promise.resolve([]),
  };
  const chain = (): unknown =>
    new Proxy(function () {}, {
      get: (_t, prop) =>
        prop === 'then' ? (resolve: (v: unknown) => void) => resolve({ data: null, error: null }) : chain(),
      apply: () => chain(),
    });
  const occ = (id: string) => ({
    occurrence_id: id,
    starts_at: state.past ? '2020-01-01T20:00:00+00:00' : '2099-01-01T20:00:00+00:00',
    ends_at: state.past ? '2020-01-01T23:00:00+00:00' : '2099-01-01T23:00:00+00:00',
    local_date: state.past ? '2020-01-01' : '2099-01-01',
    timezone: 'Europe/London',
    is_cancelled: state.cancelled,
    is_past: state.past,
    is_upcoming: !state.past,
    is_live: false,
    lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  });
  const snapshot = (occurrenceId: string) => ({
    event_id: 'e1',
    occurrence_id: occurrenceId,
    event: {
      name: 'Ritmo Test Night',
      description: 'Bachata Party',
      format: 'party',
      type: 'party',
      lifecycle_status: 'live',
      is_published: true,
      date: '2099-01-01T20:00:00+00:00',
      actions: { ticket_url: state.link },
      meta_data_public: { tickets: state.rows ? [{ id: 'm1', name: 'Entry', price: '10' }] : [] },
      photo_urls: [],
      video_urls: [],
      music_styles: [],
    },
    location_default: state.venue ? { venue: { id: 'v1', name: 'Test Hall', google_maps_link: 'https://maps.example.test/v1' } } : {},
    attendance: { going_count: 0, interested_count: 0, preview: [] },
    organisers: [],
    occurrences: [occ('o1'), occ('o2')],
    occurrence_effective: occ(occurrenceId),
  });
  const rpc = vi.fn(async (name: string, args: Record<string, unknown> = {}) => {
    if (name === 'event_view_p5') return { data: snapshot((args.p_occurrence_id as string) ?? state.occurrence), error: null };
    if (name === 'ticket_types_public_v2') {
      try {
        return { data: await state.types((args.p_occurrence_id as string) ?? null), error: null };
      } catch (e) {
        return { data: null, error: { message: String(e) } };
      }
    }
    return { data: null, error: null };
  });
  const fakeClient = new Proxy({ rpc } as Record<string | symbol, unknown>, {
    get: (t, prop) => (prop === 'then' ? undefined : prop in t ? t[prop] : chain()),
  });
  const flags: Record<string, boolean> = {};
  return { rpc, fakeClient, state, flags };
});

vi.mock('@/integrations/supabase/client', () => ({ supabase: h.fakeClient }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => h.fakeClient }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: Object.assign(h.flags, m.flags, { publicTicketing: true }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: null, session: null, loading: false }),
}));

import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { CityProvider } from '@/contexts/CityContext';
import { SITE_ORIGIN } from '@/lib/seo';

const OURS = `${SITE_ORIGIN}/event/ritmo-test`;

type Kind = 'ours' | 'hers' | 'quiet' | 'placeholder' | 'directions';
const row = (o: Record<string, unknown>) => ({
  id: 't1', occurrence_id: null, name: 'Entry', price_pence: 1000, status: 'on_sale', remaining: 50,
  sales_open_at: null, sales_close_at: null, sold_out: false, effective_close_at: null, currency: 'GBP', kind: null, ...o,
});
const PAST = '2020-01-01T00:00:00Z';
const FUTURE = '2099-01-01T00:00:00Z';

/** Every primary-looking thing on the bar right now. */
function barKinds(): Kind[] {
  const bar = document.querySelector('[data-sticky-action-bar]');
  if (!bar) return [];
  const k: Kind[] = [];
  if (bar.querySelector('[data-testid="buy-in-site"]')) k.push('ours');
  if (bar.querySelector(`a[data-primary="true"][href="${LINK}"]`)) k.push('hers');
  if (bar.querySelector('[data-testid="buy-quiet"],[data-testid="buy-choose-night"]')) k.push('quiet');
  if (bar.querySelector('[data-testid="buy-pending"]')) k.push('placeholder');
  const dir = bar.querySelector('a[data-primary="true"]:not([href^="https://tickets"])');
  if (dir && /directions/i.test(dir.textContent ?? '')) k.push('directions');
  return k;
}
const herLinkOnScreen = () => !!document.querySelector(`[data-sticky-action-bar] a[href="${LINK}"]`);
function offerNodes(): Array<Record<string, unknown>> | null {
  const node = Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    .map((s) => JSON.parse(s.textContent ?? '{}') as { '@type'?: string; offers?: unknown })
    .find((n) => n['@type'] !== 'BreadcrumbList');
  if (!node) return null;
  return node.offers == null ? [] : (Array.isArray(node.offers) ? node.offers : [node.offers]) as Array<Record<string, unknown>>;
}
function offerUrls(): (string | null)[] | null {
  const node = Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    .map((s) => JSON.parse(s.textContent ?? '{}') as { '@type'?: string; offers?: Array<{ url?: string }> | { url?: string } })
    .find((n) => n['@type'] !== 'BreadcrumbList');
  if (!node) return null;
  const offers = node.offers == null ? [] : Array.isArray(node.offers) ? node.offers : [node.offers];
  return offers.map((o) => o.url ?? null);
}

let history: Kind[][] = [];
let herHistory: boolean[] = [];
let observer: MutationObserver | null = null;
function watch() {
  history = [];
  herHistory = [];
  observer = new MutationObserver(() => {
    history.push(barKinds());
    herHistory.push(herLinkOnScreen());
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true });
}

function page(occurrenceId: string) {
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/event/ritmo-test']}>
        <CityProvider>
          <BentoPage eventId="e1" occurrenceId={occurrenceId} eventSlug="ritmo-test" />
        </CityProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}
let qc: QueryClient;

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  h.state.link = LINK;
  h.state.rows = true;
  h.state.past = false;
  h.state.occurrence = 'o1';
  h.state.venue = false;
  h.state.cancelled = false;
  h.flags.eventSheetBar = false;
  h.rpc.mockClear();
  watch();
});
afterEach(() => {
  observer?.disconnect();
  vi.useRealTimers();
  cleanup();
});

type Shape = {
  name: string;
  link: string | null;
  past?: boolean;
  types: (occ: string | null) => Promise<unknown[]>;
  primary: Kind | null;
  herLink: boolean;
  offer: 'ours' | 'hers' | null;
};
const ok = (rows: unknown[]) => () => Promise.resolve(rows);
const shapes: Shape[] = [
  { name: 'A buyable now + her link', link: LINK, types: ok([row({})]), primary: 'ours', herLink: false, offer: 'ours' },
  { name: 'C sold out + her link', link: LINK, types: ok([row({ status: 'sold_out', remaining: 0, sold_out: true })]), primary: 'quiet', herLink: true, offer: 'hers' },
  { name: 'C closed + her link', link: LINK, types: ok([row({ sales_close_at: PAST })]), primary: 'quiet', herLink: true, offer: 'hers' },
  { name: 'C not yet open + her link', link: LINK, types: ok([row({ sales_open_at: FUTURE })]), primary: 'quiet', herLink: true, offer: 'hers' },
  {
    name: 'mixed nights: this night (o1) not open, o2 open',
    link: LINK,
    types: (occ) => Promise.resolve(occ === 'o1' ? [row({ occurrence_id: 'o1', sales_open_at: FUTURE })] : [row({ occurrence_id: 'o2' })]),
    primary: 'quiet', herLink: true, offer: 'hers',
  },
  { name: 'D no in-site types + her link', link: LINK, types: ok([]), primary: 'hers', herLink: true, offer: 'hers' },
  { name: 'link only: ticket RPC fails', link: LINK, types: () => Promise.reject(new Error('down')), primary: 'hers', herLink: true, offer: 'hers' },
  { name: 'no link, buyable', link: null, types: ok([row({})]), primary: 'ours', herLink: false, offer: 'ours' },
  { name: 'no link, no types', link: null, types: ok([]), primary: null, herLink: false, offer: null },
  { name: 'past night, buyable types + her link (page suppresses both on the bar)', link: LINK, past: true, types: ok([row({})]), primary: null, herLink: false, offer: 'hers' },
];

describe('event page x ticket shape: bar primary, her link, JSON-LD offer URL', () => {
  for (const s of shapes) {
    it(s.name, async () => {
      h.state.link = s.link;
      h.state.past = !!s.past;
      h.state.types = s.types;
      render(page('o1'));
      const want = s.primary === null ? [] : [s.primary];
      await waitFor(() => {
        const k = barKinds().filter((x) => x !== 'directions');
        expect(k).toEqual(want);
        // Block variant: no ticket, no directions (or a dead night) = no block at all.
        if (want.length) expect(document.querySelector('[data-sticky-action-bar]')).not.toBeNull();
      }, { timeout: 3000});
      // Settle: the probe answered (or was never asked) and nothing is pending.
      await waitFor(() => expect(barKinds()).not.toContain('placeholder'));
      expect(herLinkOnScreen()).toBe(s.herLink);
      const wantUrl = s.offer === 'ours' ? OURS : s.offer === 'hers' ? LINK : null;
      await waitFor(() => expect(offerUrls()).toEqual([wantUrl]));
      // Whole-run invariants.
      for (const k of history) expect(k.filter((x) => x !== 'directions').length).toBeLessThanOrEqual(1);
      if (s.primary === 'ours') expect(herHistory.some(Boolean)).toBe(false);
    });
  }
});

describe('probe timeout (4s): her link, and no later swap', () => {
  it('a slow answer after the timeout never swaps to ours or a placeholder', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let resolve: (v: unknown[]) => void = () => {};
    h.state.types = () => new Promise<unknown[]>((r) => { resolve = r; });
    render(page('o1'));
    await waitFor(() => expect(barKinds()).toEqual(['placeholder']));
    await act(async () => { vi.advanceTimersByTime(4100); });
    await waitFor(() => expect(barKinds()).toEqual(['hers']));
    const mark = history.length;
    await act(async () => { resolve([row({})]); });
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(barKinds()).toEqual(['hers']);
    for (const k of history.slice(mark)) expect(k.filter((x) => x !== 'directions')).toEqual(['hers']);
    expect(offerUrls()).toEqual([LINK]);
  });
});

describe('night switch resets the live flag', () => {
  it('o1 not open -> o2 not open -> back to cached o1 -> o2 open: each night answers for itself', async () => {
    h.state.types = (occ) => Promise.resolve(occ === 'o1'
      ? [row({ occurrence_id: 'o1', sales_open_at: FUTURE })]
      : [row({ occurrence_id: 'o2', sales_open_at: FUTURE })]);
    const { rerender } = render(page('o1'));
    await waitFor(() => expect(barKinds()).toEqual(['quiet']));
    rerender(page('o2'));
    await waitFor(() => expect(barKinds()).toEqual(['quiet']));
    // Back to o1: its answer is cached and identical to o2's; it must still settle (not stick pending).
    rerender(page('o1'));
    await waitFor(() => expect(barKinds()).toEqual(['quiet']));
    expect(offerUrls()).toEqual([LINK]);
  });
  it('live o1 -> o2 (pending, then not open): never inherits o1, JSON-LD back to hers', async () => {
    let resolveO2: (v: unknown[]) => void = () => {};
    h.state.types = (occ) => occ === 'o1'
      ? Promise.resolve([row({ occurrence_id: 'o1' })])
      : new Promise<unknown[]>((r) => { resolveO2 = r; });
    const { rerender } = render(page('o1'));
    await waitFor(() => expect(barKinds()).toEqual(['ours']));
    await waitFor(() => expect(offerUrls()).toEqual([OURS]));
    const mark = history.length;
    h.state.occurrence = 'o2';
    rerender(page('o2'));
    await waitFor(() => expect(h.rpc.mock.calls.some(([n, a]) => n === 'ticket_types_public_v2' && (a as { p_occurrence_id?: string }).p_occurrence_id === 'o2')).toBe(true));
    // o2 has not answered: o1's Buy must be gone, and the JSON-LD must not still say ours.
    await waitFor(() => expect(barKinds()).toEqual(['placeholder']));
    expect(offerUrls()).toEqual([LINK]);
    await act(async () => { resolveO2([row({ occurrence_id: 'o2', sales_open_at: FUTURE })]); });
    await waitFor(() => expect(barKinds()).toEqual(['quiet']));
    expect(herLinkOnScreen()).toBe(true);
    expect(offerUrls()).toEqual([LINK]);
    // After the switch, ours never showed again for o2.
    const after = history.slice(mark);
    const firstPlaceholder = after.findIndex((k) => k.includes('placeholder'));
    expect(after.slice(Math.max(firstPlaceholder, 0)).some((k) => k.includes('ours'))).toBe(false);
  });
});

describe('JSON-LD offers for a pure in-site event (no organiser rows) -- queue #1516', () => {
  const settle = async () => {
    await waitFor(() => expect(barKinds()).not.toContain('placeholder'), { timeout: 3000 });
  };
  it('A. live types, Stripe ready, no external link: one offer per buyable type, our url, wire price, GBP', async () => {
    h.state.rows = false; h.state.link = null;
    h.state.types = ok([row({ id: 't1', name: 'Early', price_pence: 1000 }), row({ id: 't2', name: 'Door', price_pence: 1250 }), row({ id: 't3', name: 'Gone', status: 'sold_out', remaining: 0, sold_out: true })]);
    render(page('o1'));
    await waitFor(() => expect(offerNodes()).toEqual([
      { '@type': 'Offer', url: OURS, name: 'Early', price: '10.00', priceCurrency: 'GBP' },
      { '@type': 'Offer', url: OURS, name: 'Door', price: '12.50', priceCurrency: 'GBP' },
    ]), { timeout: 3000 });
  });
  it('B. live AND organiser rows: our url wins, exactly one offer per organiser row (no duplicates from types)', async () => {
    h.state.rows = true; h.state.link = LINK;
    h.state.types = ok([row({ id: 't1' }), row({ id: 't2', name: 'Other' })]);
    render(page('o1'));
    await waitFor(() => expect(offerNodes()).toEqual([{ '@type': 'Offer', url: OURS, name: 'Entry', price: '10', priceCurrency: 'GBP' }]), { timeout: 3000 });
  });
  it('C. sale window closed, no rows: NO offers from us', async () => {
    h.state.rows = false; h.state.link = null;
    h.state.types = ok([row({ sales_close_at: PAST })]);
    render(page('o1'));
    await settle();
    expect(offerNodes()).toEqual([]);
  });
  it('C2. sale window closed WITH organiser rows: her link only', async () => {
    h.state.types = ok([row({ sales_close_at: PAST })]);
    render(page('o1'));
    await settle();
    await waitFor(() => expect(offerUrls()).toEqual([LINK]));
  });
  for (const [name, rows] of [['sold out', [row({ status: 'sold_out', remaining: 0, sold_out: true })]], ['not yet open', [row({ sales_open_at: FUTURE })]], ['no types', []]] as const) {
    it(`D. not live (${name}), no rows: no offers`, async () => {
      h.state.rows = false; h.state.link = null;
      h.state.types = ok([...rows]);
      render(page('o1'));
      await settle();
      expect(offerNodes()).toEqual([]);
    });
  }
  it('E. past night (ended): policy still suppresses offers from us', async () => {
    h.state.rows = false; h.state.link = null; h.state.past = true;
    h.state.types = ok([row({})]);
    render(page('o1'));
    await waitFor(() => expect(document.querySelector('script[type="application/ld+json"]')).not.toBeNull(), { timeout: 3000 });
    expect(JSON.stringify(offerNodes())).not.toContain(OURS);
  });
  it('night switch: o1 live -> o2 pending: o1\'s offers are gone until o2 answers for itself', async () => {
    h.state.rows = false; h.state.link = null;
    let resolveO2: (v: unknown[]) => void = () => {};
    h.state.types = (occ) => occ === 'o1'
      ? Promise.resolve([row({ occurrence_id: 'o1', name: 'N1' })])
      : new Promise<unknown[]>((r) => { resolveO2 = r; });
    const { rerender } = render(page('o1'));
    await waitFor(() => expect(offerNodes()?.map((o) => o.name)).toEqual(['N1']), { timeout: 3000 });
    h.state.occurrence = 'o2';
    rerender(page('o2'));
    await waitFor(() => expect(h.rpc.mock.calls.some(([n, a]) => n === 'ticket_types_public_v2' && (a as { p_occurrence_id?: string }).p_occurrence_id === 'o2')).toBe(true));
    await waitFor(() => expect(offerNodes()).toEqual([]));
    await act(async () => { resolveO2([row({ occurrence_id: 'o2', name: 'N2', price_pence: 2000 })]); });
    await waitFor(() => expect(offerNodes()).toEqual([{ '@type': 'Offer', url: OURS, name: 'N2', price: '20.00', priceCurrency: 'GBP' }]));
  });
});

/** Flag eventSheetBar: the Directions / Calendar / Share row above the grid, per prod shape (2026-11-30 survey). */
describe('quick actions row (flag eventSheetBar) x ticket shape', () => {
  // Round 2: the old quick row is gone; the same three actions are the Get directions / Add to calendar
  // boxes and the share icon (now on the breadcrumb row; same labels as before, for the same ticket shapes).
  // City and Date share the row but sit in their own slots; only the two action boxes are direct children.
  const rowLabels = () => {
    const top = document.querySelector('[data-testid="event-top-boxes"]');
    if (!top) return null;
    const names: Record<string, string> = { 'Get directions': 'Directions', 'Add to calendar': 'Calendar' };
    const boxes = Array.from(top.querySelectorAll('[data-testid="top-action-boxes"] > a,[data-testid="top-action-boxes"] > button'))
      .map((b) => (b.textContent ?? '').replace(/[^A-Za-z ]/g, '').trim()).map((t) => names[t] ?? t);
    const share = document.querySelectorAll('button[aria-label="Share"]').length === 1 ? ['Share'] : [];
    return [...boxes, ...share];
  };
  // Row order as drawn: City, Date, then Add to calendar, then Get directions.
  const ALL = ['Calendar', 'Directions', 'Share'];
  // Round 2: the Get directions box no longer depends on the ticket shape (the bar never carries Directions).
  const NO_DIR = ['Calendar', 'Directions', 'Share'];
  type RowShape = { name: string; link: string | null; rows?: boolean; types: (occ: string | null) => Promise<unknown[]>; want: string[] };
  const rowShapes: RowShape[] = [
    { name: 'outside link only', link: LINK, rows: true, types: ok([]), want: ALL },
    { name: 'no tickets at all (Directions is the big button)', link: null, rows: false, types: ok([]), want: NO_DIR },
    { name: 'ours, on sale', link: null, rows: false, types: ok([row({})]), want: ALL },
    { name: 'ours + outside link', link: LINK, rows: true, types: ok([row({})]), want: ALL },
    { name: 'ours, not open yet', link: null, rows: false, types: ok([row({ sales_open_at: FUTURE })]), want: ALL },
    { name: 'ours, sales closed', link: null, rows: false, types: ok([row({ sales_close_at: PAST })]), want: ALL },
    // A paused type is not buyable; with no link the big button falls to Directions.
    { name: 'ours, paused (no link)', link: null, rows: false, types: ok([row({ status: 'paused' })]), want: NO_DIR },
    { name: 'ours, paused + outside link', link: LINK, rows: true, types: ok([row({ status: 'paused' })]), want: ALL },
    { name: 'ours, free (price 0)', link: null, rows: false, types: ok([row({ price_pence: 0 })]), want: ALL },
    { name: 'ours, per-night type', link: null, rows: false, types: (occ) => Promise.resolve([row({ occurrence_id: occ })]), want: ALL },
  ];
  for (const s of rowShapes) {
    it(`upcoming night, ${s.name}: ${s.want.join(' / ')}`, async () => {
      h.flags.eventSheetBar = true;
      h.state.venue = true;
      h.state.link = s.link;
      h.state.rows = s.rows ?? true;
      h.state.types = s.types;
      render(page('o1'));
      await waitFor(() => expect(barKinds()).not.toContain('placeholder'), { timeout: 3000 });
      await waitFor(() => expect(rowLabels()).toEqual(s.want), { timeout: 3000 });
    });
  }
  it('ended (past) night: Share only, and the bar has no Directions button', async () => {
    h.flags.eventSheetBar = true;
    h.state.venue = true; h.state.past = true; h.state.link = null; h.state.rows = false;
    h.state.types = ok([row({})]);
    render(page('o1'));
    await waitFor(() => expect(rowLabels()).toEqual(['Share']), { timeout: 3000 });
    await waitFor(() => expect(barKinds()).toEqual([]), { timeout: 3000 });
  });
  it('cancelled night: Share only', async () => {
    h.flags.eventSheetBar = true;
    h.state.venue = true; h.state.cancelled = true; h.state.link = LINK;
    h.state.types = ok([row({})]);
    render(page('o1'));
    await waitFor(() => expect(rowLabels()).toEqual(['Share']), { timeout: 3000 });
    await waitFor(() => expect(barKinds()).toEqual([]), { timeout: 3000 });
  });
  it('Directions never shows then hides: once the row renders, a buy/ticket-link page keeps it', async () => {
    h.flags.eventSheetBar = true;
    h.state.venue = true; h.state.link = LINK; h.state.types = ok([row({})]);
    const seenLabels: string[][] = [];
    const mo = new MutationObserver(() => { const l = rowLabels(); if (l) seenLabels.push(l); });
    mo.observe(document.body, { childList: true, subtree: true });
    render(page('o1'));
    await waitFor(() => expect(rowLabels()).toEqual(ALL), { timeout: 3000 });
    mo.disconnect();
    // Directions may appear once the kind resolves, but is never shown and then hidden.
    const firstWith = seenLabels.findIndex((l) => l.includes('Directions'));
    expect(firstWith).toBeGreaterThan(-1);
    expect(seenLabels.slice(firstWith).every((l) => l.includes('Directions'))).toBe(true);
  });
  it('cancelled-night shape (defensive check; page.isCancelled implies the night is cancelled): Share only, no big button', async () => {
    h.flags.eventSheetBar = true;
    h.state.venue = true; h.state.cancelled = true; h.state.link = null; h.state.rows = false;
    h.state.types = ok([row({})]);
    render(page('o1'));
    await waitFor(() => expect(rowLabels()).toEqual(['Share']), { timeout: 3000 });
    await waitFor(() => expect(barKinds()).toEqual([]), { timeout: 3000 });
  });
  it('no ticket link and no in-site ticketing: no bar, and the Directions box shows from the first resolved render', async () => {
    h.flags.eventSheetBar = true;
    h.state.venue = true; h.state.link = null; h.state.rows = false;
    h.state.types = ok([]);
    render(page('o1'));
    await waitFor(() => expect(rowLabels()).toEqual(NO_DIR), { timeout: 3000 });
    // The top boxes can render while the ticket probe is still pending: wait for the settled bar.
    await waitFor(() => expect(barKinds()).toEqual([]), { timeout: 3000 });
  });
  it('flag off: the top boxes do not depend on the flag', async () => {
    h.state.venue = true;
    h.state.types = ok([row({})]);
    render(page('o1'));
    await waitFor(() => expect(barKinds()).toEqual(['ours']), { timeout: 3000 });
    expect(rowLabels()).toEqual(ALL);
  });
});
