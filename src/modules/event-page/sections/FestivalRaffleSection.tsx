// =============================================================================
// FestivalRaffleSection -- the raffle box on a festival page: the dark Lucky
// Reels box, one reel per free pass (owner pick B, docs/design/raffle-job3-festival-b.md).
// Styles: components/raffles/raffleTimeline.css.
//
// FestivalRaffleBox is presentational: every fact comes in as a prop.
// FestivalRaffleSection reads those facts and wires the entry screen:
//   - on or off, passes, passes left and winners of the date being viewed:
//     raffle_event_box_v1 (useRaffleEventBox). Never the old has_raffle.
//   - dancers in the draw: raffle_public_board_v1 (useRaffleBoard); not read = that count is left out
//   - "You're in": remembered on this phone only (raffleSession)
// Enter is the one shared draw (the pool join), the same as the event page box.
// =============================================================================

import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useRaffleBoard } from '@/hooks/useRaffleBoard';
import { raffleBoxShows, useRaffleEventBox, useRaffleUnreachable } from '@/hooks/useRaffleEventBox';
import { flags } from '@/lib/featureFlags';
import { FAR_DATE_LINE, isFarNight } from '@/lib/raffleBoard';
import { useEventPageQuery } from '@/modules/event-page/useEventPageQuery';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';
import { isRafflePoolJoined, markRafflePoolJoined, tryVibrate } from '@/lib/raffleSession';
import { RaffleEntryDialog } from '@/modules/event-page/bento/modals/RaffleEntryDialog';
import { loadRaffleTimelineFonts } from '@/components/raffles/raffleTimelineFonts';
import '@/components/raffles/raffleTimeline.css';

/** The most reels on one row; more passes wrap onto the next row. */
const REELS_PER_ROW = 4;
/** A festival gives 1 to 10 free passes (raffle_nights.winners_count). */
const MAX_PASSES = 10;

const passWord = (n: number) => (n === 1 ? 'pass' : 'passes');

/** "Maya", "Maya and Leo", "Maya, Leo and Aaliyah", then "Maya, Leo, Aaliyah and 2 more". */
function namesLine(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  if (names.length <= 3) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
}

type FestivalWinner = string | { firstName: string; avatarUrl?: string | null };

export interface FestivalRaffleBoxProps {
  /** Free passes this festival gives (1 to 10). */
  passes: number;
  /** Passes nobody has won yet. */
  passesLeft: number;
  /** The winners the server lets the page show (first name and photo), oldest first. Never a surname. */
  winners: readonly FestivalWinner[];
  /** The festival is more than 60 days away. */
  far?: boolean;
  /** Dancers in the one shared draw; null = not read, the count is left out. */
  poolCount: number | null;
  /** This phone has entered the draw. */
  joined: boolean;
  /** A past date of a running event: `winners` are that date's winners. No counts and no way to enter. */
  past?: boolean;
  onEnter: () => void;
}

/** The festival raffle box. Presentational: nothing is read or saved here. */
export function FestivalRaffleBox({ passes: rawPasses, passesLeft, winners, poolCount, joined, past = false, far = false, onEnter }: FestivalRaffleBoxProps) {
  const passes = Math.min(MAX_PASSES, Math.max(1, Math.floor(rawPasses) || 1));
  const left = Math.min(passes, Math.max(0, Math.floor(passesLeft) || 0));
  const won = passes - left;
  // A first name only: anything after the first space is dropped, so a surname can never show.
  const people = winners
    .map((w) => (typeof w === 'string' ? { firstName: w, avatarUrl: null } : w))
    .map((w) => ({ name: w.firstName.trim().split(/\s+/)[0], photo: w.avatarUrl ?? null }))
    .filter((w) => w.name)
    .slice(0, won);
  const names = people.map((w) => w.name);
  const allWon = left === 0;
  const reels = Array.from({ length: passes }, (_, i) => (i < people.length ? people[i] : i < won ? { name: null, photo: null } : null));

  const reelsLabel = allWon && names.length === won
    ? `${won === 1 ? 'Winner' : 'Winners'}: ${namesLine(names)}`
    : won === 0
      ? `${passes} free ${passWord(passes)}, none won yet`
      : `${passes} free ${passWord(passes)}, ${won} won, ${left} still to win`;

  const wonLine = won === 0
    ? passes === 1 ? 'This could be yours' : 'One of these could be yours'
    : names.length < won
      ? `${won} of ${passes} ${passWord(passes)} won`
      : allWon || won > 1
        ? `${namesLine(names)} won`
        : `${names[0]} won the first pass`;

  const goneLine = passes === 1 ? 'The free pass is gone' : passes === 2 ? 'Both free passes are gone' : `All ${passes} free passes are gone`;

  return (
    <section className="rtl-d rtl-part" aria-label="Festival raffle" data-testid="festival-raffle">
      <div className="blk">
        <p className="ey">Free Prize Draw</p>
        <h2 className="rtl-h2" style={{ marginBottom: 14 }}>
          {past ? (passes === 1 ? 'Winner' : 'Winners') : allWon ? (passes === 1 ? 'Pass won' : 'All passes won') : 'Win a free pass'}
        </h2>
        <p className="sub" style={{ marginTop: 0 }}>
          Lucky Reels{!allWon && <> &middot; {left} {passWord(left)} to win</>}
        </p>
        <div className="reels pass" role="img" aria-label={reelsLabel} style={{ gridTemplateColumns: `repeat(${Math.min(passes, REELS_PER_ROW)}, minmax(0, 1fr))` }} data-testid="festival-raffle-reels">
          {reels.map((r, i) => (r
            ? <span key={i} className="two" data-reel="won">{r.name ? <PersonAvatar photoUrl={r.photo} name={r.name} size={36} /> : <>&#10003;</>}<em>{r.name ?? 'Won'}</em></span>
            : <span key={i} className="two open" data-reel="open">?<em>Pass {i + 1}</em></span>))}
        </div>
        <p className="won" data-testid="festival-raffle-line">{wonLine}</p>
        {!allWon && (
          <div className="cnt">
            <div><b>{left}</b>{left === 1 ? 'Pass left' : 'Passes left'}<small>Of {passes}</small></div>
            {poolCount !== null && <div><b>{poolCount.toLocaleString('en-GB')}</b>Dancers in the draw<small>{joined ? 'You are one of them' : 'One draw, every event'}</small></div>}
            <div><b className="sm">Free</b>Entry<small>no purchase</small></div>
          </div>
        )}
        {past ? null : allWon ? (
          <p className="note">{goneLine} &mdash; thanks for playing.</p>
        ) : joined ? (
          <>
            <p className="chip" role="status"><span aria-hidden="true">&#10003;</span> You&rsquo;re in</p>
            <p className="note">If you win, we message you on WhatsApp.</p>
          </>
        ) : (
          <>
            <button className="go" type="button" onClick={onEnter} data-testid="festival-raffle-enter">
              <span><small>Enter Raffle</small>Pull to enter</span><span aria-hidden="true">&rarr;</span>
            </button>
            <p className="note">Free to enter &middot; one entry per person &middot; just your phone</p>
          </>
        )}
        {far && !past && <p className="note" data-testid="far-date-line">{FAR_DATE_LINE}</p>}
      </div>
    </section>
  );
}

const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The date being viewed, as EventPage resolves it: same query and key, so on /event it is already in the cache. */
function useViewedDate(eventId: string | null): { ready: boolean; occurrenceId: string | null } {
  const raw = new URLSearchParams(useLocation().search).get('occurrenceId');
  const requested = raw && UUID_RE.test(raw) ? raw : null;
  const { data, isPending } = useEventPageQuery(flags.raffleV2 ? eventId : null, requested);
  return { ready: !isPending, occurrenceId: data?.occurrenceId ?? requested };
}

export function FestivalRaffleSection({ eventId }: { eventId: string | null }) {
  const viewed = useViewedDate(eventId);
  // With flags.raffleV2 off nothing is read, and there is no box.
  const box = useRaffleEventBox(flags.raffleV2 && viewed.ready ? eventId || null : null, viewed.occurrenceId);
  const { data: board } = useRaffleBoard({ enabled: flags.raffleV2 });
  const unreachable = useRaffleUnreachable(flags.raffleV2);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [joined, setJoined] = useState<boolean>(() => isRafflePoolJoined());
  const [announce, setAnnounce] = useState('');

  useEffect(() => { setJoined(isRafflePoolJoined()); }, [eventId, unreachable]);
  useEffect(() => { loadRaffleTimelineFonts(); }, []);

  const markEntered = useCallback(() => {
    markRafflePoolJoined();
    setJoined(true);
    setAnnounce('You are entered in the draw.');
  }, []);

  // The one entry control: opens the entry screen. The winner is a random draw; nothing here decides it.
  const handlePull = useCallback(() => {
    tryVibrate([20, 40, 30]);
    setAnnounce('Opening entry form.');
    setDialogOpen(true);
  }, []);

  // Nothing about the raffle until we know it is on. A past date shows its own winners, or nothing.
  if (!raffleBoxShows(box)) return null;
  const { night, pastWinners } = box;
  if (!night) {
    return (
      <FestivalRaffleBox passes={pastWinners.length} passesLeft={0} winners={pastWinners} poolCount={0} joined={false} past onEnter={handlePull} />
    );
  }

  const passes = night.winnersCount ?? 1;
  const passesLeft = night.seatsLeft ?? (night.winnerFirstName ? 0 : passes);

  return (
    <>
      <FestivalRaffleBox
        passes={passes}
        passesLeft={passesLeft}
        winners={night.winnerChips}
        far={isFarNight(night.start)}
        poolCount={board?.poolCount ?? null}
        joined={joined}
        onEnter={handlePull}
      />
      <p className="sr-only" aria-live="polite">{announce}</p>
      <RaffleEntryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        consentVersion={null}
        onSubmitted={markEntered}
        redesign
        unreachable={unreachable && !joined}
      />
    </>
  );
}
