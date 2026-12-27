// @vitest-environment jsdom
/** Public page with no coming date: every "Public page" state of the approved drawing (prototype/when-is-it/screens/public-home/cases.json). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ raw: null as unknown, asked: null as string | null, Null: () => null }));
vi.mock('@/lib/featureFlags', () => ({ flags: { eventSheetBar: true, waysInV2: true } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(async () => ({ data: null, error: null })) } }));
vi.mock('@/components/layout/GlobalLayout', () => ({
  default: ({ children, hero }: { children?: ReactNode; hero?: { titleOrange?: string } }) => <div><h1>{hero?.titleOrange}</h1>{children}</div>,
}));
vi.mock('@/modules/event-page/sections/MoreEventsSection', () => ({ MoreEventsSection: h.Null }));
vi.mock('@/modules/event-page/bento/modals/AddToCalendarChooser', () => ({ AddToCalendarChooser: h.Null }));
vi.mock('@/lib/goingCheckin', async (orig) => ({ ...(await orig<object>()), GOING_CHECKIN_ENABLED: true }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: null, setCity: () => {}, cities: [] }) }));
vi.mock('@/modules/event-page/useRecordEventView', () => ({ useRecordEventView: () => {} }));
vi.mock('@/modules/event-page/hooks/useEventGuestList', () => ({ useEventGuestList: () => ({ data: null }) }));
vi.mock('@/modules/event-page/hooks/useGuestListRealtime', () => ({ useGuestListRealtime: () => {} }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({ useEventRaffleConfig: () => ({ config: null }) }));
vi.mock('@/modules/event-page/sections/EventScheduleGrid', () => ({
  useOccurrenceProgram: () => ({ data: [] }), useProgramItems: () => ({ data: [] }), useProgramSections: () => ({ data: [] }),
}));
vi.mock('@/modules/event-page/useEventPage', async () => {
  const { buildEventPageModel } = await import('@/modules/event-page/buildEventPageModel');
  const { parseEventPageSnapshot } = await import('@/modules/event-page/useEventPageQuery');
  const { forAskedNight } = await import('@/modules/event-page/noComingDate');
  return {
    useEventPage: () => {
      const snapshot = forAskedNight(parseEventPageSnapshot(h.raw), h.asked);
      return { snapshot, pageModel: buildEventPageModel({ snapshot, canEdit: false, isLoading: false, hasError: false }) };
    },
  };
});

import cases from '../../../../../prototype/when-is-it/screens/public-home/cases.json';
import { BentoPage } from '../BentoPage';
import { hasNoComingDate } from '../../noComingDate';

const night = (date: string, o: Record<string, unknown> = {}) => ({
  occurrence_id: `occ-${date}`, starts_at: `${date}T21:00:00Z`, ends_at: `${date}T23:30:00Z`, local_date: date, timezone: 'Europe/London',
  is_cancelled: false, cancellation_reason_label: null, is_live: false, is_past: false, is_upcoming: true,
  lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] }, ...o,
});
const past = (date: string) => night(date, { is_past: true, is_upcoming: false });
/** `event_view_p5` (snapshot_compat) as production sends it: with nothing coming the server picks the last past night. */
const payload = (nights: ReturnType<typeof night>[], coming: boolean | undefined, event: Record<string, unknown> = {}) => ({
  event_id: 'e1', occurrence_id: nights[0]?.occurrence_id ?? null, ...(coming === undefined ? {} : { has_coming_date: coming }),
  event: {
    name: 'Example Saturday Social', description: 'A friendly bachata night. Come on your own.', date: nights[0]?.local_date ?? null,
    type: 'party', format: 'recurring', timezone: 'Europe/London', city_slug: 'london-gb', status: 'published', lifecycle_status: 'live',
    is_published: true, payment_methods: ['door'], actions: { ticket_url: 'https://tickets.example/night' }, ...event,
  },
  organisers: [], occurrences: nights, occurrence_effective: nights[0] ?? null,
  location_default: { city: null, venue: null, timezone: 'Europe/London' },
  attendance: { going_count: 0, interested_count: 0, current_user_status: null, preview: [] },
});

afterEach(cleanup);
const show = (raw: unknown, asked: string | null = null) => {
  h.raw = raw; h.asked = asked;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><BentoPage eventId="e1" occurrenceId={asked} /></MemoryRouter>
    </QueryClientProvider>,
  );
};
const text = () => document.body.textContent ?? '';
const bar = () => document.querySelector('[data-sticky-action-bar], [data-testid="pay-bar"]');
const google = () => document.querySelector('script[type="application/ld+json"]')?.textContent ?? null;

const LAST = '2020-12-19';
const CASE: Record<string, () => void> = {
  'pub-many': () => show(payload([night('2099-01-02'), night('2099-01-09')], true)),
  'pub-one': () => show(payload([night('2099-01-02')], true)),
  'pub-none': () => show(payload([past(LAST)], false)),
  'pub-cancelled': () => show(payload([night('2099-01-02', { is_cancelled: true, cancellation_reason_label: 'Venue closed' }), night('2099-01-09')], true)),
  'pub-past': () => show(payload([past(LAST)], false), `occ-${LAST}`),
};

describe('every drawn public state', () => {
  it.each((cases as { id: string; shows: string[]; gone?: string[] }[]).filter((c) => c.id.startsWith('pub-')))('$id', async (c) => {
    CASE[c.id]();
    // "Who's going" loads on its own
    for (const w of c.shows) await waitFor(() => expect(text()).toContain(w), { timeout: 4000 });
    for (const w of c.gone ?? []) expect(text()).not.toContain(w);
  });
});

describe('no coming date', () => {
  it('no ticket bar, no past date on the tile, no Google event', () => {
    CASE['pub-none']();
    expect(bar()).toBeNull();
    expect(text()).not.toContain('SATURDAY');
    expect(text()).not.toContain('Add to calendar');
    expect(google()).toBeNull();
  });
  it('a coming date keeps the bar, the tile and the Google event', () => {
    CASE['pub-one']();
    expect(bar()).not.toBeNull();
    expect(text()).not.toContain('No date announced yet');
    expect(google()).toContain('2099-01-02');
  });
  it('a link to a past night still shows that night', () => {
    CASE['pub-past']();
    expect(text()).toContain('SATURDAY');
    expect(text()).not.toContain('No date announced yet');
  });
  it('the only coming night is cancelled: the page still says so', () => {
    show(payload([night('2099-01-02', { is_cancelled: true, cancellation_reason_label: 'Venue closed' })], false));
    expect(text()).toContain('Venue closed');
    expect(text()).not.toContain('No date announced yet');
  });
  it.each([
    ['paused', payload([past(LAST)], false, { lifecycle_status: 'paused' })],
    ['ended', payload([past(LAST)], false, { lifecycle_status: 'ended', ended_on: LAST })],
    ['one-off (the server sends no has_coming_date)', payload([past(LAST)], undefined, { format: 'one_off' })],
  ])('%s looks as before', (_n, raw) => {
    show(raw);
    expect(text()).not.toContain('No date announced yet');
    expect(text()).toContain('SATURDAY');
  });
});

describe('hasNoComingDate', () => {
  const base = { hasComingDate: false as unknown, lifecycleStatus: 'live', askedNight: null as string | null, pickedIsPast: true as boolean | null };
  it.each([
    [{}, true], [{ pickedIsPast: null }, true], [{ pickedIsPast: false }, false], [{ askedNight: 'o1' }, false],
    [{ hasComingDate: true }, false], [{ hasComingDate: undefined }, false], [{ hasComingDate: 'false' }, false],
    [{ lifecycleStatus: 'paused' }, false], [{ lifecycleStatus: 'ended' }, false], [{ lifecycleStatus: 'cancelled' }, false],
  ])('%o -> %s', (o, want) => expect(hasNoComingDate({ ...base, ...o })).toBe(want));
});
