// @vitest-environment jsdom
/**
 * Flag organiserExtraDate: while the removed-date check is pending, the page shows nothing about the
 * other night (title, sticky bar, group chat card). Once answered, a removed date gets its own screen.
 * Also: raffle switch off (or not yet answered) means no bento raffle tile and no festival raffle band.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  flag: { eventSheetBar: true, organiserExtraDate: true } as Record<string, boolean>,
  kinds: {} as Record<string, string>,
  snapshot: null as unknown,
  Null: () => null,
  rpc: vi.fn(),
  top: null as null | { venue: unknown },
  raffle: 'on',
  raffleCalls: [] as unknown[][],
  raffleConfig: null as unknown,
}));
vi.mock('@/hooks/useRaffleSwitch', () => ({
  useRaffleSwitch: (...args: unknown[]) => { h.raffleCalls.push(args); return h.raffle; },
}));
vi.mock('@/modules/event-page/bento/modals/RaffleEntryDialog', () => ({ RaffleEntryDialog: h.Null }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: h.rpc } }));


vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children?: ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/event-page/bento/BentoGrid', () => ({
  BentoGrid: ({ hiddenBlocks }: { hiddenBlocks: Set<string> }) => (hiddenBlocks.has('raffle') ? null : <div data-testid="raffle-tile" />),
  BLOCK_COLORS: {}, BLOCK_TITLES: {},
}));
vi.mock('@/modules/event-page/bento/blocks/MusicStylesRow', () => ({ MusicStylesRow: h.Null }));
vi.mock('@/modules/event-page/sections/MoreEventsSection', () => ({ MoreEventsSection: h.Null }));
vi.mock('@/modules/event-page/bento/modals/AddToCalendarChooser', () => ({ AddToCalendarChooser: h.Null }));
vi.mock('@/modules/event-page/bento/EventTopBoxes', () => ({ EventShareButton: h.Null, EventTopBoxes: (p: { venue: unknown }) => { h.top = p; return null; } }));
vi.mock('@/modules/event-page/useRecordEventView', () => ({ useRecordEventView: () => {} }));
vi.mock('@/modules/event-page/hooks/useEventGuestList', () => ({ useEventGuestList: () => ({ data: null }) }));
vi.mock('@/modules/event-page/hooks/useGuestListRealtime', () => ({ useGuestListRealtime: () => {} }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({ useEventRaffleConfig: () => ({ config: h.raffleConfig }) }));
// The festival band now reads the public raffle board (one reel per free pass): a board with the festival's own date.
vi.mock('@/hooks/useRaffleBoard', () => ({
  useRaffleBoard: () => ({ data: { poolCount: 9, winnersThisMonth: 0, totalWinners: 0, winnersEver: null, entriesEver: null, nights: [{ occurrenceId: 'o1', publicEventId: 'e1', title: 'Fest', start: '2999-01-01T20:00:00Z', venue: null, winnerFirstName: null, winnersCount: 3, seatsLeft: 3, winnerNames: [], winnerChips: [] }] }, isLoading: false, isError: false }),
}));
vi.mock('@/modules/event-page/sections/EventScheduleGrid', () => ({
  useOccurrenceProgram: () => ({ data: [] }), useProgramItems: () => ({ data: [] }),
}));
vi.mock('@/modules/event-page/bento/EventStickyActionBar', () => ({ EventStickyActionBar: () => <div data-testid="sticky" /> }));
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
import { FestivalRaffleSection } from '@/modules/event-page/sections/FestivalRaffleSection';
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
    actions: { ticketUrl: 'https://tickets.example/x', websiteUrl: null, facebookUrl: null, instagramUrl: null, whatsappLink: 'https://chat.whatsapp.com/abc', tiktokUrl: null, livestreamUrl: null, pricing: null },
  },
  organisers: [], organiserCard: { slot1: null, slot2: null }, occurrences: [occ], occurrenceEffective: occ,
  locationDefault: { city: null, venue: null, timezone: 'Europe/London' },
  attendance: { goingCount: 0, interestedCount: 0, currentUserStatus: null, preview: [] },
};


afterEach(() => { cleanup(); h.rpc.mockReset(); h.flag.organiserExtraDate = true;
  h.flag.raffleV2 = false; h.raffle = 'on'; h.raffleConfig = null; h.raffleCalls.length = 0;
});
const mount = (occurrenceId: string) =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <BentoPage eventId="e1" occurrenceId={occurrenceId} />
      </QueryClientProvider>
    </MemoryRouter>,
  );

describe('BentoPage while the removed-date check is pending (flag organiserExtraDate)', () => {
  it('shows no other-night title, sticky bar or night card until the call answers', async () => {
    h.rpc.mockReturnValue(new Promise(() => {}));
    mount('gone');
    expect(screen.queryByTestId('sticky')).toBeNull();
    expect(screen.queryByText('Bachata Picnic')).toBeNull();
    expect(screen.queryByText(/This event has ended/)).toBeNull();
    expect(screen.queryByText(/Join the group chat/)).toBeNull();
  });
  it('flag off: the page renders as before and makes no call', () => {
    h.flag.organiserExtraDate = false;
    mount('gone');
    expect(h.rpc).not.toHaveBeenCalled();
    expect(screen.getByTestId('sticky')).toBeTruthy();
  });
  it('no venue name and no address: the whole venue box hides (no empty top box)', () => {
    h.flag.organiserExtraDate = false;
    mount('gone');
    expect(h.top).not.toBeNull();
    expect(h.top!.venue).toBeNull();
  });
  it('removed date answered: the removed-date screen replaces the page', async () => {
    h.rpc.mockResolvedValue({ data: '2099-01-14', error: null });
    mount('gone');
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(screen.queryByTestId('sticky')).toBeNull();
  });
});

describe.each([
  ['off', false], ['loading', false], ['on', true], ['error', true],
])('raffle switch %s', (state, shown) => {
  it.each([true, false])('bento tile (raffleV2 %s), asked for the night on screen', (v2) => {
    h.flag.organiserExtraDate = false;
    h.flag.raffleV2 = v2;
    h.raffle = state;
    mount('gone');
    expect(screen.queryByTestId('raffle-tile') !== null).toBe(shown);
    expect(h.raffleCalls.at(-1)).toEqual(['e1', 'occ-1']);
  });
  it('festival band', () => {
    h.raffle = state;
    h.flag.raffleV2 = true; // the band reads the raffle v2 board, so it only shows with that flag on
    h.raffleConfig = { enabled: true, total_winners: 0 };
    render(<FestivalRaffleSection eventId="e1" />);
    expect(screen.queryByRole('region', { name: 'Festival raffle' }) !== null).toBe(shown);
  });
});
