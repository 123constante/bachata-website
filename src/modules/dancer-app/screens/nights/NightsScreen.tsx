import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, EmptyState, GhostButton } from '@/modules/organiser/ui';
import { GOING_CHECKIN_ENABLED } from '@/lib/goingCheckin';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { useMyDancerEdit } from '../../api/useMyDancerEdit';
import { LevelVote } from './LevelVote';
import { isFestivalNight, NIGHTS_OFF_LINE, placeAndTime } from './nightsDates';
import { NightsOff } from './NightsOff';
import type { Night } from './nightsModel';
import { MoonArt } from '../art';
import { ScreenTitle, SectionTitle } from '../blocks';
import { DateBlock, StatusPill } from './nightsUi';
import { Sheet } from '../options/optionsUi';
import { FIND_A_NIGHT } from '../../copy/sharedCopy';
import type { MyTicket } from '@/modules/tickets/myTicketsModel';
import { NIGHTS_TICKET_QR_ENABLED } from './nightsTicketFlag';
import { PARTY_CHAT_ENABLED } from './partyChatFlag';
import { GIG_POSTER_ENABLED } from '../../shell/gigPosterFlag';
import './posterNights.css';

import { PartyChatCard } from './partyChatCardLazy';
import { PartyWeekPicker } from './partyWeekPickerLazy';
import { NIGHTS_POSTER_CARD_ENABLED, PARTY_WEEK_ENABLED } from './partyWeekApi';
import { DANCER_RATE_ENABLED } from './heldRatings';
import { RateList } from './rateListLazy';


/**
 * Going P2: the nights the person said I'm going to (get_my_going_v1), in the
 * going module's words. The zero-nights state says how a night gets here (the
 * event page's one I'm going button) and how to find one (the home link top
 * left, D130); while the going switch is off the screen is NightsOff (only the
 * second line).
 *
 * The list and its words come from ONE lazy feed, nightsGoing.tsx, mounted only
 * while the going switch is on (the CalendarGoingFeed pattern): switch off,
 * the /app/* first load carries none of the going module (perf-budgets.json,
 * dancer-app row). The going words are in the feed's NightsGoing value; this
 * view has no going import.
 */
/** D130: no Browse events button anywhere in /app/*; the way on is the home link top left. Review S9: ONE sentence app-wide. */
export const NO_NIGHTS_FIND = FIND_A_NIGHT;
export { NIGHTS_OFF_LINE };

/** One row, already in the going module's words (nightsGoing.tsx maps it). */
export type NightRowData = Night & { tag: string; tone: string; note: string | null };

/** Everything Nights shows from the going list. Built ONLY by nightsGoing.tsx. */
export type NightsGoing = {
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
  nights: { upcoming: NightRowData[]; past: NightRowData[] };
  /** The going module's words for the screen ('' while the feed is loading, when none shows). */
  words: { empty: string; emptyHow: string; upcomingTitle: string; pastTitle: string; pastEmpty: string };
};

/** The feed's chunk is on its way: the same as the list loading. */
const NIGHTS_GOING_LOADING: NightsGoing = {
  isLoading: true,
  isError: false,
  retry: () => undefined,
  nights: { upcoming: [], past: [] },
  words: { empty: '', emptyHow: '', upcomingTitle: '', pastTitle: '', pastEmpty: '' },
};

const NightsGoingFeed = lazyWithRetry(() => import('./nightsGoing'));
/** Ticket QR (flag VITE_ENABLE_NIGHTS_TICKET_QR): the ticket read and the QR sheet, one lazy chunk. */
const NightTicketQr = lazyWithRetry(() => import('./NightTicketQr'));
const NightQrBody = lazyWithRetry(() => import('./NightTicketQr').then((m) => ({ default: m.NightQrBody })));

/** `rate`: this row carries its series' level vote (one per series, review N10: the vote is series-wide). */
const NightRow = ({ night, profileComplete, focused, rate, onQr }: { night: NightRowData; profileComplete: boolean; focused: boolean; rate: boolean; onQr?: () => void }) => {
  const ref = useRef<HTMLLIElement | null>(null);
  const note = night.note;
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView?.({ block: 'center' });
  }, [focused]);
  return (
    <li
      ref={ref}
      data-testid="night-row"
      data-series={night.seriesId ?? undefined}
      data-status={night.status}
      data-focused={focused ? 'true' : undefined}
      className={`nights-poster-nrow flex items-start gap-[10px] py-[10px]${focused ? ' rounded-[10px] outline outline-2 outline-offset-2 outline-[var(--gold)]' : ''}`}
    >
      <DateBlock dateKey={night.date} />
      <div className="nights-poster-nm min-w-0 flex-1">
        <div className="flex items-start justify-between gap-[8px]">
          {night.href ? (
            <a href={night.href} className="flex min-h-[44px] items-center break-words text-[15px] font-bold text-[var(--fg)]">
              {night.name}
            </a>
          ) : (
            <span className="flex min-h-[44px] items-center break-words text-[15px] font-bold">{night.name}</span>
          )}
          <StatusPill label={night.tag} tone={night.tone} />
        </div>
        {night.seriesName && <div className="break-words text-[12px] text-[var(--mut)]" data-testid="night-series">{night.seriesName}</div>}
        <div className={`text-[13px] text-[var(--mut)]${placeAndTime(night) ? '' : ' nights-poster-tbc'}`}>{placeAndTime(night) || 'Place to be confirmed'}</div>
        {night.address && <div className="break-words text-[13px] text-[var(--mut)]" data-testid="night-address">{night.address}</div>}
        {note && (
          <div className="text-[13px] text-[var(--mut)]" data-testid="night-note">
            {note}
          </div>
        )}
        {rate && night.listed && night.seriesId !== null && night.status === 'ended' && !isFestivalNight(night) && (
          <div className="nights-poster-rate mt-[6px]">
            <LevelVote seriesId={night.seriesId} profileComplete={profileComplete} />
          </div>
        )}
      </div>
      {onQr && (
        <button
          type="button"
          data-testid="night-qr"
          aria-label={`Show ticket QR code for ${night.name}`}
          onClick={onQr}
          className="nights-poster-qrb grid h-[44px] w-[44px] shrink-0 place-items-center self-center rounded-[12px] border border-[var(--line)] bg-[var(--card)] text-[var(--fg)]"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect width="5" height="5" x="3" y="3" rx="1" />
            <rect width="5" height="5" x="16" y="3" rx="1" />
            <rect width="5" height="5" x="3" y="16" rx="1" />
            <path d="M21 16h-3a2 2 0 0 0-2 2v3M21 21v.01M12 7v3a2 2 0 0 1-2 2H7M3 12h.01M12 3h.01M12 16v.01M16 12h1M21 12v.01M12 21v-1" />
          </svg>
        </button>
      )}
    </li>
  );
};

const NightsView = ({ going }: { going: NightsGoing }) => {
  const { isLoading, isError, retry, nights, words } = going;
  const profile = useMyDancerEdit();
  const [params] = useSearchParams();
  const focus = params.get('focus');
  const complete = profile.data?.complete === true;
  // One focused row: the most recent past night of that series.
  const qrOn = NIGHTS_TICKET_QR_ENABLED && nights.upcoming.length > 0;
  const [byNight, setByNight] = useState<Map<string, MyTicket[]>>(() => new Map());
  const [qrFor, setQrFor] = useState<NightRowData | null>(null);
  // Nights with a ticket in hand: the picker marks them. byNight is filled only while NIGHTS_TICKET_QR is on.
  const ticketDates = nights.upcoming.flatMap((x) => (x.date !== null && (byNight.get(x.occurrenceId)?.length ?? 0) > 0 ? [x.date] : []));
  const pastRef = useRef<HTMLElement | null>(null);
  const rateOn = DANCER_RATE_ENABLED() && !isLoading && !isError && nights.upcoming.length === 0;
  const focusedKey = focus ? nights.past.find((n) => n.seriesId === focus) : undefined;

  return (
    <div data-testid="dancer-screen-nights" className="grid grid-cols-[minmax(0,1fr)] gap-[12px]">
      {!NIGHTS_POSTER_CARD_ENABLED() && <ScreenTitle className="nights-poster-ptitle">Nights</ScreenTitle>}
      {PARTY_WEEK_ENABLED() ? (
        <Suspense fallback={null}>
          <PartyWeekPicker where="nights" ticketDates={ticketDates} />
        </Suspense>
      ) : PARTY_CHAT_ENABLED() && (
        <Suspense fallback={null}>
          <PartyChatCard />
        </Suspense>
      )}
      {rateOn && (
        <Suspense fallback={null}>
          <RateList hasPast={nights.past.length > 0} onSeePast={() => pastRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })} />
        </Suspense>
      )}
      {isLoading && <p className="text-[var(--mut)]" role="status">Loading your nights&hellip;</p>}
      {isError && (
        <Card variant="padded" role="alert" className="grid gap-[8px]">
          <p className="m-0">We couldn&rsquo;t load your nights.</p>
          <GhostButton size="sm" className="nights-poster-retry" onClick={retry}>Try again</GhostButton>
        </Card>
      )}
      {!isLoading && !isError && nights.upcoming.length === 0 && nights.past.length === 0 && !rateOn && GIG_POSTER_ENABLED && (
        <div data-testid="nights-empty" className="nights-poster-empty">
          <div className="nights-poster-big">No nights <span>yet.</span></div>
          <p>Buy a ticket or tap &ldquo;Going&rdquo; on any night on the calendar and it shows up here &mdash; upcoming at the top, past ones below.</p>
        </div>
      )}
      {!isLoading && !isError && nights.upcoming.length === 0 && nights.past.length === 0 && !rateOn && !GIG_POSTER_ENABLED && (
        <EmptyState
          testId="nights-empty"
          icon={<MoonArt />}
          title={words.empty}
          body={
            <>
              <span className="block">{words.emptyHow}</span>
              <span className="block">{NO_NIGHTS_FIND}</span>
            </>
          }
        />
      )}
      {!isLoading && !isError && (nights.upcoming.length > 0 || nights.past.length > 0) && (
        <>
          <section aria-label="Upcoming nights" data-testid="nights-upcoming" className="nights-poster-sec">
            <SectionTitle>{words.upcomingTitle}{GIG_POSTER_ENABLED && <> <em>{nights.upcoming.length}</em></>}</SectionTitle>
            <Card variant="padded" className="nights-poster-card py-[6px]">
              {nights.upcoming.length === 0 ? (
                <p className="my-[10px] text-[14px]" data-testid="nights-upcoming-empty">
                  {words.empty} {words.emptyHow} {NO_NIGHTS_FIND}
                </p>
              ) : (
                <ul className="m-0 list-none divide-y divide-[var(--line)] p-0">
                  {nights.upcoming.map((n, i) => (
                    <NightRow key={n.occurrenceId} night={n} profileComplete={complete} focused={false} rate={false} onQr={byNight.has(n.occurrenceId) ? () => setQrFor(n) : undefined} />
                  ))}
                </ul>
              )}
            </Card>
          </section>
          <section ref={pastRef} aria-label="Past nights" data-testid="nights-past" className="nights-poster-sec nights-poster-past">
            <SectionTitle>{words.pastTitle}{GIG_POSTER_ENABLED && <> <em>{nights.past.length}</em></>}</SectionTitle>
            <Card variant="padded" className="nights-poster-card py-[6px]">
              {nights.past.length === 0 ? (
                <p className="my-[10px] text-[14px] text-[var(--mut)]" data-testid="nights-past-empty">
                  {words.pastEmpty}
                </p>
              ) : (
                <ul className="m-0 list-none divide-y divide-[var(--line)] p-0">
                  {nights.past.map((n, i) => (
                    <NightRow
                      key={n.occurrenceId}
                      night={n}
                      profileComplete={complete}
                      focused={n === focusedKey}
                      rate={nights.past.findIndex((x) => x.seriesId === n.seriesId) === i}
                    />
                  ))}
                </ul>
              )}
            </Card>
          </section>
        </>
      )}
      {qrOn && (
        <Suspense fallback={null}>
          <NightTicketQr nights={nights.upcoming} onTickets={setByNight} />
        </Suspense>
      )}
      {qrOn && qrFor && byNight.has(qrFor.occurrenceId) && (
        <Sheet title={qrFor.name} testId="night-qr-sheet" onClose={() => setQrFor(null)}>
          <Suspense fallback={null}>
            <NightQrBody key={qrFor.occurrenceId} night={qrFor} tickets={byNight.get(qrFor.occurrenceId) ?? []} />
          </Suspense>
        </Sheet>
      )}
    </div>
  );
};

const NightsScreen = () => {
  const [going, setGoing] = useState<NightsGoing>(NIGHTS_GOING_LOADING);
  // Read at render (not at import): the switch is the only thing deciding, and tests flip it.
  if (!GOING_CHECKIN_ENABLED) return <NightsOff />;
  return (
    <>
      <Suspense fallback={null}>
        <NightsGoingFeed onGoing={setGoing} />
      </Suspense>
      <NightsView going={going} />
    </>
  );
};

export default NightsScreen;
