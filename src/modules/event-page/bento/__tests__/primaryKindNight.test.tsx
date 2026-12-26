// @vitest-environment jsdom
/**
 * Event page round 2: the Get directions box shows on an upcoming night whatever the bar's big-button
 * kind is (and whichever night it switches to); it no longer depends on the bar at all.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  flag: { eventSheetBar: true } as Record<string, boolean>,
  kinds: {} as Record<string, string>,
  snapshot: null as unknown,
  Null: () => null,
}));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn() } }));


vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children?: ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/event-page/bento/BentoGrid', () => ({
  BentoGrid: h.Null, BLOCK_COLORS: {}, BLOCK_TITLES: {},
}));
vi.mock('@/modules/event-page/bento/blocks/MusicStylesRow', () => ({ MusicStylesRow: h.Null }));
vi.mock('@/modules/event-page/sections/MoreEventsSection', () => ({ MoreEventsSection: h.Null }));
vi.mock('@/modules/event-page/bento/modals/AddToCalendarChooser', () => ({ AddToCalendarChooser: h.Null }));
vi.mock('@/modules/event-page/bento/EventTopBoxes', () => ({
  EventShareButton: () => null,
  EventTopBoxes: ({ directionsUrl }: { directionsUrl: string | null }) => (
    <div data-testid="qa">{directionsUrl ? 'directions-pill' : 'no-pill'}</div>
  ),
}));
vi.mock('@/modules/event-page/bento/utils/eventActions', async (orig) => ({
  ...(await orig<typeof import('@/modules/event-page/bento/utils/eventActions')>()),
  buildDirectionsUrl: () => 'https://maps.example/x',
}));
vi.mock('@/modules/event-page/useRecordEventView', () => ({ useRecordEventView: () => {} }));
vi.mock('@/modules/event-page/hooks/useEventGuestList', () => ({ useEventGuestList: () => ({ data: null }) }));
vi.mock('@/modules/event-page/hooks/useGuestListRealtime', () => ({ useGuestListRealtime: () => {} }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({ useEventRaffleConfig: () => ({ config: null }) }));
vi.mock('@/modules/event-page/sections/EventScheduleGrid', () => ({
  useOccurrenceProgram: () => ({ data: [] }), useProgramItems: () => ({ data: [] }),
}));
vi.mock('@/modules/event-page/bento/EventStickyActionBar', () => ({
  // Mirrors the real bar: reports inside useEffect([onPrimaryKind, kind]); kind comes from a per-night map.
  EventStickyActionBar: ({ onPrimaryKind, occurrenceId }: { onPrimaryKind?: (k: string) => void; occurrenceId: string | null }) => {
    const kind = h.kinds[occurrenceId ?? ''] ?? 'pending';
    useEffect(() => {
      onPrimaryKind?.(kind);
    }, [onPrimaryKind, kind]);
    return <div data-testid="bar" />;
  },
}));
vi.mock('@/modules/event-page/useEventPage', async () => {
  const { buildEventPageModel } = await import('@/modules/event-page/buildEventPageModel');
  return {
    useEventPage: () => ({
      snapshot: h.snapshot,
      pageModel: buildEventPageModel({ snapshot: h.snapshot as never, canEdit: false, isLoading: false, hasError: false }),
    }),
  };
});

import { BentoPage } from '../BentoPage';
import { asWallClock } from '@/lib/time/wallClock';

const occ = {
  occurrenceId: 'occ-1', startsAt: asWallClock('2099-01-15T20:00:00Z'), endsAt: asWallClock('2099-01-16T02:00:00Z'),
  localDate: asWallClock('2099-01-15'), timezone: 'Europe/London', isCancelled: false, cancellationReasonLabel: null,
  isLive: false, isPast: false, isUpcoming: true,
  lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
};
h.snapshot = {
  eventId: 'e1', occurrenceId: 'occ-1',
  event: {
    name: 'Bachata Picnic', description: null, date: '2099-01-15', type: 'party', timezone: 'Europe/London', citySlug: 'london',
    location: null, status: 'published', lifecycleStatus: 'live', isPublished: true, createdBy: null, imageUrl: null,
    posterUrl: null, galleryUrls: [], musicStyles: [], paymentMethods: null, level: null, keyTimes: null, metaDataPublic: {},
    tickets: [], promoCodes: [],
    actions: { ticketUrl: null, websiteUrl: null, facebookUrl: null, instagramUrl: null, whatsappLink: null, tiktokUrl: null, livestreamUrl: null, pricing: null },
  },
  organisers: [], organiserCard: { slot1: null, slot2: null }, occurrences: [occ], occurrenceEffective: occ,
  locationDefault: { city: null, venue: null, timezone: 'Europe/London' },
  attendance: { goingCount: 0, interestedCount: 0, currentUserStatus: null, preview: [] },
};

const pill = () => screen.getByTestId('qa').textContent;
const VIS = 'directions-pill';
const HID = VIS; // the Get directions box shows whatever the bar's big button is (brief item 6)
afterEach(() => {
  cleanup();
  h.kinds = {};
});
const qc = new QueryClient();
const at = (eventId: string, occ: string) => (<MemoryRouter><QueryClientProvider client={qc}><BentoPage eventId={eventId} occurrenceId={occ} /></QueryClientProvider></MemoryRouter>);

describe('BentoPage primary kind is keyed by night', () => {
  it('a previous night kind is never shown on a new night', () => {
    h.kinds = { A: 'buy', B: 'pending' };
    const { rerender } = render(at('e1', 'A'));
    expect(pill()).toBe(VIS);
    rerender(at('e1', 'B'));
    expect(pill()).toBe(HID);
    h.kinds.B = 'directions';
    rerender(at('e1', 'B'));
    expect(pill()).toBe(HID);
    h.kinds.B = 'buy';
    rerender(at('e1', 'B'));
    expect(pill()).toBe(VIS);
  });

  it('(a) ticket-link to ticket-link (never pending) stays visible after the switch', () => {
    h.kinds = { A: 'ticket-link', B: 'ticket-link' };
    const { rerender } = render(at('e1', 'A'));
    expect(pill()).toBe(VIS);
    rerender(at('e1', 'B'));
    expect(pill()).toBe(VIS);
  });

  it('(b) buy, buy, back to the first night: visible at every step', () => {
    h.kinds = { A: 'buy', B: 'buy' };
    const { rerender } = render(at('e1', 'A'));
    expect(pill()).toBe(VIS);
    rerender(at('e1', 'B'));
    expect(pill()).toBe(VIS);
    rerender(at('e1', 'A'));
    expect(pill()).toBe(VIS);
  });

  it('same night: buy then pending keeps the pill', () => {
    h.kinds = { A: 'buy' };
    const { rerender } = render(at('e1', 'A'));
    h.kinds.A = 'pending';
    rerender(at('e1', 'A'));
    expect(pill()).toBe(VIS);
  });

  it('moving to another event resets the same way', () => {
    h.kinds = { A: 'buy' };
    const { rerender } = render(at('e1', 'A'));
    expect(pill()).toBe(VIS);
    h.kinds.A = 'pending';
    rerender(at('e2', 'A'));
    expect(pill()).toBe(HID);
  });

  // Pay bar (owner pick 2026-12-22): with no link the bar still shows when there are how-to-pay words;
  // it is absent only when there is nothing to say (nothing saved and this night has no door).
  it.each([true, false])('no ticket link and nothing to say = no bar (eventSheetBar %s); words or a ticket link bring it back', (on) => {
    h.flag.eventSheetBar = on;
    h.kinds = { A: 'ticket-link' };
    const snap = h.snapshot as { noDoor?: boolean; event: { actions: { ticketUrl: string | null } } };
    const ev = snap.event;
    ev.actions.ticketUrl = null;
    snap.noDoor = true;
    const first = render(at('e1', 'A'));
    expect(screen.queryByTestId('bar')).toBeNull();
    first.unmount();
    snap.noDoor = false;
    const second = render(at('e1', 'A'));
    expect(screen.queryByTestId('bar')).not.toBeNull();
    second.unmount();
    snap.noDoor = true;
    ev.actions.ticketUrl = 'https://tickets.example/x';
    render(at('e1', 'A'));
    expect(screen.queryByTestId('bar')).not.toBeNull();
    ev.actions.ticketUrl = null;
    delete snap.noDoor;
  });
});
