// @vitest-environment jsdom
/**
 * P260 (flag eventSheetBar): the bar's big-button kind is stored WITH the night it is about, so the
 * quick row never shows a previous night's kind on a new night. Same-night pending keeps the kind.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  flag: { eventSheetBar: true } as Record<string, boolean>,
  report: (_k: string) => {},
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
vi.mock('@/modules/event-page/bento/TapHintSticker', () => ({ TapHintSticker: h.Null }));
vi.mock('@/modules/event-page/useRecordEventView', () => ({ useRecordEventView: () => {} }));
vi.mock('@/modules/event-page/hooks/useEventGuestList', () => ({ useEventGuestList: () => ({ data: null }) }));
vi.mock('@/modules/event-page/hooks/useGuestListRealtime', () => ({ useGuestListRealtime: () => {} }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({ useEventRaffleConfig: () => ({ config: null }) }));
vi.mock('@/modules/event-page/sections/EventScheduleGrid', () => ({
  useOccurrenceProgram: () => ({ data: [] }), useProgramItems: () => ({ data: [] }),
}));
vi.mock('@/modules/event-page/bento/EventStickyActionBar', () => ({
  EventStickyActionBar: ({ onPrimaryKind }: { onPrimaryKind?: (k: string) => void }) => {
    h.report = (k) => onPrimaryKind?.(k);
    return null;
  },
}));
vi.mock('@/modules/event-page/bento/EventQuickActions', () => ({
  EventQuickActions: ({ showDirections }: { showDirections: boolean }) => (
    <div data-testid="qa">{showDirections ? 'directions-pill' : 'no-pill'}</div>
  ),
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
const report = (k: string) => act(() => h.report(k));
afterEach(cleanup);

describe('BentoPage primary kind is keyed by night', () => {
  it('a previous night kind is never shown on a new night', () => {
    const { rerender } = render(<BentoPage eventId="e1" occurrenceId="A" />);
    expect(pill()).toBe('no-pill');
    report('buy');
    expect(pill()).toBe('directions-pill');
    rerender(<BentoPage eventId="e1" occurrenceId="B" />);
    expect(pill()).toBe('no-pill');
    report('pending');
    expect(pill()).toBe('no-pill');
    report('directions');
    expect(pill()).toBe('no-pill');
    report('buy');
    expect(pill()).toBe('directions-pill');
  });

  it('same night: buy then pending keeps the pill', () => {
    render(<BentoPage eventId="e1" occurrenceId="A" />);
    report('buy');
    report('pending');
    expect(pill()).toBe('directions-pill');
  });

  it('moving to another event also resets', () => {
    const { rerender } = render(<BentoPage eventId="e1" occurrenceId="A" />);
    report('buy');
    rerender(<BentoPage eventId="e2" occurrenceId="A" />);
    expect(pill()).toBe('no-pill');
  });
});
