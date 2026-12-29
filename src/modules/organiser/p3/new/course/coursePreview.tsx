import { useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider, type QueryKey, type QueryObserverOptions, type DefaultedQueryObserverOptions } from '@tanstack/react-query';
import { parseRaffleEventBox, type RaffleEventBox } from '@/hooks/useRaffleEventBox';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { parseProgramItems, type ScheduleSession } from '@/modules/event-page/sections/EventScheduleGrid';
import type { EventPageSnapshot } from '@/modules/event-page/types';
import { eventPageQueryKey, parseEventPageSnapshot } from '@/modules/event-page/useEventPageQuery';
import { goingKeys, type MyGoing } from '@/modules/going';
import { publicTicketKeys } from '@/modules/tickets/ticketCheckoutApi';
import { useAuth } from '@/hooks/useAuth';
import type { VenueOption } from '@/modules/organiser/shared/publicVenues';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { asksLate, classDates, isFree, isOver, isPrice, priceOf, type CourseMake, type Now } from './courseMake';

/** Made-up ids: nothing the page does can name the draft itself. */
const uid = (n: number) => `00000000-0000-4000-9200-${String(n).padStart(12, '0')}`;
const PREVIEW_ID = uid(1);

type Page = Pick<HomeOrganiser, 'id' | 'name' | 'avatar_url'>;
interface Preview { snapshot: EventPageSnapshot | null; programme: ScheduleSession[]; raffle: RaffleEventBox }

/** The answers the live page would read for this course, built from the course on this phone and read by the page's own parsers. */
export function coursePreviewSnapshot(c: CourseMake, page: Page, venue: VenueOption | null, now: Now, nextDates: string[] = []): Preview {
  const own = classDates(c);
  const occurrences = [...own, ...nextDates].map((date, i) => ({
    occurrence_id: uid(100 + i), starts_at: `${date}T${c.start}:00Z`, ends_at: `${date}T${c.end}:00Z`, local_date: date,
    timezone: 'Europe/London', is_cancelled: false, cancellation_reason_label: null, is_live: false, is_past: date < now.today, is_upcoming: date >= now.today,
    lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  }));
  const shown = occurrences.find((o) => !o.is_past) ?? null;
  const price = (kind: string, name: string, p: string) => (isPrice(p) ? [{ kind, name, price: p.trim(), currency: 'GBP' }] : []);
  const whole = priceOf(c);
  const city = venue?.city_name ?? c.venue?.cityName ?? null;
  const snapshot = parseEventPageSnapshot({
    event_id: PREVIEW_ID, occurrence_id: shown?.occurrence_id ?? null, has_coming_date: !!shown,
    course: { finished: false, classes: occurrences.map((o, i) => ({ occurrence_id: o.occurrence_id, date: o.local_date, run_no: i < own.length ? 1 : 2, is_extra: false })) },
    event: {
      name: c.name.trim(), description: c.description.trim() || null, date: shown?.local_date ?? null, type: 'course', format: 'course',
      signup_rule: c.rule, late_join: !isFree(c) && asksLate(c) ? { rule: c.late, up_to: c.late === 'upto' ? c.upTo : null } : null,
      timezone: 'Europe/London', city_slug: null, location: null, status: 'published', lifecycle_status: 'live', is_published: true,
      created_by: null, cover_image_url: c.cover, photo_urls: [], music_styles: [], payment_methods: c.pay, level: c.level,
      key_times: { classes: { start: c.start, end: c.end } },
      meta_data_public: { tickets: [...price('course', 'Whole course', whole), ...price('one_class', 'One class', isPrice(whole) ? c.onePrice : '')] },
      actions: { ticket_url: c.link.trim() || null, website_url: null, facebook_url: null, instagram_url: null, pricing: null },
    },
    // A new course has no contact buttons on its organiser card (organiser_card_slot_1 and _2 are empty), so none are shown here.
    organisers: [{ id: page.id, display_name: page.name, avatar_url: page.avatar_url, href: null }], organiser_card: { slot_1: null, slot_2: null },
    occurrences, occurrence_effective: shown,
    location_default: {
      city: city ? { id: uid(70), name: city, slug: city.toLowerCase() } : null, timezone: 'Europe/London',
      venue: c.venue ? { id: c.venue.id, name: c.venue.name, address_line: venue?.address ?? null, postcode: venue?.postcode ?? null, timezone: 'Europe/London', linkable: false } : null,
    },
    attendance: { going_count: 0, interested_count: 0, current_user_status: null, preview: [] },
  });
  const programme = parseProgramItems([{
    id: uid(80), title: 'Class', type: 'class', start_time: shown?.starts_at ?? null, end_time: shown?.ends_at ?? null, sort_order: 0, levels: c.level ? [c.level] : [], room: null,
    people: c.teachers.map((t, i) => ({ profile_id: t.id, profile_type: 'teacher', display_name: t.name, avatar_url: null, sort_order: i, level: null, nationality_code: null })),
  }]);
  const one = c.raffle && !isFree(c) ? occurrences[0] : undefined;
  const raffle = parseRaffleEventBox(!one || isOver(one.local_date, c.start, now) ? { on: false, past: false, night: null, pastWinners: [] } : {
    on: true, past: false, pastWinners: [], night: {
      occurrence_id: one.occurrence_id, public_event_id: PREVIEW_ID, title: c.name.trim(), start_local: one.starts_at.slice(0, 19), venue_name: c.venue?.name ?? null,
      winner_first_name: null, winners_count: 1, seats_left: 1, winners: [],
    },
  });
  return { snapshot, programme, raffle };
}

let madeCount = 0;

/** A client that only holds what it was given: no screen inside it can send a read. */
class StillClient extends QueryClient {
  readonly made = ++madeCount;

  override defaultQueryOptions<A = unknown, B = Error, C = A, D = A, K extends QueryKey = QueryKey, P = never>(
    options: QueryObserverOptions<A, B, C, D, K, P> | DefaultedQueryObserverOptions<A, B, C, D, K>,
  ): DefaultedQueryObserverOptions<A, B, C, D, K> {
    return { ...super.defaultQueryOptions<A, B, C, D, K, P>(options), enabled: false };
  }
}

/** The real event page over the course on this phone. */
export default function CoursePreview({ course, page, venue, now, nextDates }: { course: CourseMake; page: Page; venue: VenueOption | null; now: Now; /** The classes of the run after this one. */ nextDates?: string[] }) {
  const [at] = useState(now);
  const user = useAuth().user?.id ?? null;
  const { id, name, avatar_url } = page;
  const client = useMemo(() => {
    const qc = new StillClient();
    const { snapshot, programme, raffle } = coursePreviewSnapshot(course, { id, name, avatar_url }, venue, at, nextDates);
    qc.setQueryData(eventPageQueryKey(PREVIEW_ID, null), snapshot);
    qc.setQueryData(['event-program-items', PREVIEW_ID], programme);
    // Nobody has said they are going yet. Without an answer the box would load for ever.
    qc.setQueryData<MyGoing>(goingKeys.mine(user), { upcoming: [], past: [] });
    // No tickets on a course not saved yet: the bar waits for this answer before it shows.
    qc.setQueryData(publicTicketKeys.types(PREVIEW_ID, null), []);
    snapshot?.occurrences.forEach((o) => {
      qc.setQueryData(publicTicketKeys.types(PREVIEW_ID, o.occurrenceId), []);
      qc.setQueryData(goingKeys.nightsFaces([o.occurrenceId]), { [o.occurrenceId]: { occurrence_id: o.occurrenceId, going_count: 0, people: [] } });
      qc.setQueryData(['occurrence-program', o.occurrenceId], programme);
      qc.setQueryData(['raffle-box', PREVIEW_ID, o.occurrenceId], raffle);
    });
    return qc;
  }, [course, id, name, avatar_url, venue, at, user, nextDates]);
  // The page's reads stay with the client they started on, so a new one (the venue list came in late) needs a new page.
  return <QueryClientProvider key={client.made} client={client}><BentoPage eventId={PREVIEW_ID} occurrenceId={null} preview /></QueryClientProvider>;
}
