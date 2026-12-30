// =============================================================================
// RaffleBlock -- bento-tile raffle as a "Lucky Reels" slot machine.
//
// Replaces the earlier animated-chest tile. Data: raffle_event_box_v1 (read by
// BentoPage); entry: the pool join in RaffleEntryDialog. Skinned as the
// festival slot machine but scaled for the bento grid and themed to the bento
// dark-surface / gold-black-cabinet hybrid. All keyframes + pseudo-elements
// live in the co-located RaffleBlock.css under the `.rsb-` prefix.
//
// The lever IS the entry action and the SOLE entry control (the redundant
// "Pull To Enter" CTA was removed -- the lever's PULL hint + the "Free to
// enter" badge already cover it). Pulling -> reels spin -> land -> the entry
// dialog opens. The lever is therefore the accessible, labelled control.
// =============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import './RaffleBlock.css';
import '@/components/raffles/RaffleRedesignA.css';
import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { BLOCK_COLORS, BLOCK_TITLES } from '@/modules/event-page/bento/BentoGrid';
import { isRafflePoolJoined, markRafflePoolJoined, tryVibrate } from '@/lib/raffleSession';
import { RaffleEntryDialog, RaffleUnreachableNote } from '@/modules/event-page/bento/modals/RaffleEntryDialog';
import { loadRaffleTimelineFonts } from '@/components/raffles/raffleTimelineFonts';
import '@/components/raffles/raffleTimeline.css';
import { Link } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import { useRaffleBoard } from '@/hooks/useRaffleBoard';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';
import { raffleBoxShows, useRaffleUnreachable, type RaffleEventBox } from '@/hooks/useRaffleEventBox';
import { COURSE_FAR_DATE_LINE, FAR_DATE_LINE, isFarNight, multiWinnerOn, nightsWithWinner, recentWinnersForWall, winnerNamesLabel, nightDayLabel } from '@/lib/raffleBoard';
import { useWinnersStrip } from '@/lib/raffleWinnersWall';

// Each reel repeats its 3-symbol pattern 4x so the CSS translateY loop is
// seamless. Symbols are JS escapes (ASCII source): gift, star, ticket. The
// three reels are index rotations of one base set (no repeated literals).
const REEL_SYMS = ['\u{1F381}', '\u{2605}', '\u{1F39F}\u{FE0F}'];
const REELS: string[][] = [
  REEL_SYMS,
  [...REEL_SYMS.slice(1), ...REEL_SYMS.slice(0, 1)],
  [...REEL_SYMS.slice(2), ...REEL_SYMS.slice(0, 2)],
];

type SpinPhase = 'idle' | 'spinning' | 'landed';

// The cabinet: marquee, chasing bulbs, reels (+ landing flash) and the winline.
// Shared by the live tile and the past-date box. winnerName, when
// set, replaces the prize on the winline ("[name] WON").
function Cabinet({ spinPhase, prizeFull, winnerName, marquee, youreIn, flashText }: {
  flashText?: string;
  spinPhase: SpinPhase;
  prizeFull: string;
  winnerName?: string | null;
  marquee?: string;
  youreIn?: boolean;
}) {
  const reelsCls =
    spinPhase === 'spinning' ? ' is-spinning' : spinPhase === 'landed' ? ' is-landed' : '';
  return (
    <div className="rsb-cabinet">
      <p className="rsb-marquee">{marquee ?? 'Lucky Reels'}</p>
      <div className="rsb-bulbs"><i /><i /><i /><i /><i /></div>

      <div className="rsb-bezel">
        <div className={`rsb-reels${reelsCls}`} aria-hidden="true">
          {REELS.map((syms, ri) => (
            <div className={`rsb-reel rsb-reel${ri + 1}`} key={ri}>
              <div className="rsb-strip">
                {[0, 1, 2, 3].map((rep) =>
                  syms.map((s, si) => (
                    <span className="rsb-sym" key={`${rep}-${si}`}>{s}</span>
                  )),
                )}
              </div>
            </div>
          ))}
        </div>
        <div className={`rsb-reel-flash${spinPhase === 'landed' ? ' show' : ''}`} aria-hidden="true">
          <span>{flashText ?? <>You&rsquo;re in!</>}</span>
        </div>
        {youreIn && (
          <div className="rsb-youre-in" role="status" data-testid="raffle-youre-in">
            You&rsquo;re in
          </div>
        )}
      </div>

      <div className="rsb-winline">
        <span className="rsb-lamp" />
        <span className="rsb-winlabel">
          {winnerName
            ? <>{'\u{1F389}'} <b>{winnerName}</b> WON</>
            : <>WIN &#8212; <b>{prizeFull}</b></>}
        </span>
        <span className="rsb-lamp" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Raffle v2: one pool. `box` (raffle_event_box_v1, read once by
// BentoPage for the date on screen) says whether THIS date is in the raffle and who
// has won it. The public board only feeds "Recent winners" here: if it fails, the
// box stays. Entry is the pool join (dialog without an event id).
// ---------------------------------------------------------------------------
type PastWinner = { firstName: string; avatarUrl?: string | null; profileSlug?: string | null };

/** A winner: small round photo and first name, linked when there is a public profile. */
const WinnerChip = ({ w, testId }: { w: PastWinner; testId?: string }) => {
  const inner = <><PersonAvatar photoUrl={w.avatarUrl} name={w.firstName} size={28} />{w.firstName}</>;
  return w.profileSlug
    ? <Link to={`/dancers/${w.profileSlug}`} data-testid={testId}>{inner}</Link>
    : <span data-testid={testId}>{inner}</span>;
};
type RaffleBlockProps = {
  eventId: string | null;
  /** The raffle on the date being viewed; null = not read, no box. */
  box: RaffleEventBox | null;
  isCourse?: boolean;
};

/** The old Lucky Reels machine on the pool rules: pull, short spin, then the entry form. */
function LiveMachine({ bad, prize, onDone }: { bad: boolean; prize: string; onDone: () => void }) {
  const [spinPhase, setSpinPhase] = useState<SpinPhase>('idle');
  const [leverDown, setLeverDown] = useState(false);
  // The sticker and the half pull stop for good after the first pull.
  const [pulled, setPulled] = useState(false);
  const timers = useRef<number[]>([]);
  const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
  useEffect(() => clear, []);

  const pull = () => {
    if (spinPhase === 'spinning') return;
    setPulled(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (spinPhase === 'landed' || reduced) {
      clear();
      setSpinPhase('idle');
      setLeverDown(false);
      onDone();
      return;
    }
    tryVibrate([20, 40, 30]);
    setLeverDown(true);
    setSpinPhase('spinning');
    timers.current.push(window.setTimeout(() => setLeverDown(false), 1000));
    timers.current.push(window.setTimeout(() => setSpinPhase('landed'), 1800));
    timers.current.push(window.setTimeout(() => { setSpinPhase('idle'); onDone(); }, 2500));
  };

  return (
    <div className="rsb-live">
      {!bad && <div className="rsb-free-badge"><span>Free to enter</span></div>}
      <div className={`rsb-machine-row${bad ? ' rsb-is-dimmed' : ''}`}>
        <Cabinet spinPhase={spinPhase} prizeFull={prize} flashText="Good luck!" />
        {!bad && (
          <div className={`rsb-lever-col${pulled ? '' : ' rsb-tease'}`}>
            <button
              className={`rsb-lever${spinPhase !== 'idle' ? ' is-active' : ''}${leverDown ? ' is-pulled' : ''}`}
              type="button"
              onClick={pull}
              aria-busy={spinPhase !== 'idle'}
              aria-label="Pull the lever to enter the raffle"
              data-testid="raffle-enter"
            >
              <span className="rsb-lever-track" />
              <span className="rsb-lever-arm" />
              <span className="rsb-lever-knob" />
              <span className="rsb-lever-hint">Pull</span>
            </button>
          </div>
        )}
      </div>
      {!bad && !pulled && <div className="rsb-sticker" aria-hidden="true">PULL ME!<br />{'\u{1F447}'}</div>}
    </div>
  );
}

export const RaffleBlock = ({ eventId, box, isCourse = false }: RaffleBlockProps) => {
  const { data: board } = useRaffleBoard();
  const unreachable = useRaffleUnreachable();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [joined, setJoined] = useState<boolean>(() => isRafflePoolJoined());
  // Read again when the check comes back: an unreachable number has just lost its joined mark.
  useEffect(() => { setJoined(isRafflePoolJoined()); }, [eventId, unreachable]);
  useEffect(() => { loadRaffleTimelineFonts(); }, []);
  const { data: strip } = useWinnersStrip();

  const onSubmitted = useCallback(() => {
    markRafflePoolJoined();
    setJoined(true);
  }, []);

  const anyWinner = !!board && nightsWithWinner(board).length > 0;
  const wall = useMemo(() => (joined && board ? recentWinnersForWall(board) : []), [joined, board]);

  // Off, not read, or this date has no raffle: nothing about the raffle is shown (owner decision).
  if (!raffleBoxShows(box)) return null;
  const { night, pastWinners } = box;
  const prize = isCourse ? 'a free class' : 'a free night';
  const wonWords = isCourse ? 'Won a free class here' : 'Won this event';

  // A past date shows its own winners, never the next raffle: no way to enter, no recent winners.
  if (!night) {
    return (
      <BentoTile title={BLOCK_TITLES.raffle} color={BLOCK_COLORS.raffle}>
        <div className="rsb-root" aria-label="Raffle" data-testid="raffle-box">
          <div className="rsb-machine-row"><Cabinet spinPhase="idle" prizeFull={prize} /></div>
          <div data-testid="raffle-winner-strip">
            <p className="sub">{wonWords}</p>
            <div className="wchips">
              {pastWinners.map((c, i) => <WinnerChip key={i} w={c} />)}
            </div>
          </div>
        </div>
      </BentoTile>
    );
  }

  const farLine = isFarNight(night.start) ? <p className="note" data-testid="far-date-line">{isCourse ? COURSE_FAR_DATE_LINE : FAR_DATE_LINE}</p> : null;
  const winnerName = winnerNamesLabel(night);
  const chips = night.winnerChips;
  const bad = unreachable && !joined;
  const latest = strip ?? [];
  const wonHere: PastWinner[] = multiWinnerOn() ? chips : winnerName ? [{ firstName: winnerName, avatarUrl: chips[0]?.avatarUrl }] : [];
  const chipId = multiWinnerOn() ? 'raffle-winner-chip' : undefined;
  const seeAll = latest.length > 0 || (anyWinner && flags.rafflesPage);
  const open = () => { tryVibrate([20, 40, 30]); setDialogOpen(true); };

  return (
    <>
      <BentoTile title={BLOCK_TITLES.raffle} color={BLOCK_COLORS.raffle} mode="multi-target">
        <div className="rsb-root" aria-label="Raffle" data-testid="raffle-box">
          {joined ? (
            <p className="rsb-joined" role="status" data-testid="raffle-youre-in">You&rsquo;re in!</p>
          ) : (
            <LiveMachine bad={bad} prize={prize} onDone={open} />
          )}
          {bad && <RaffleUnreachableNote onTry={open} />}
          {wonHere.length > 0 && (
            <div data-testid="raffle-winner-strip">
              <p className="sub">{wonWords}</p>
              <div className="wchips">
                {wonHere.map((c, i) => <WinnerChip key={i} w={c} testId={chipId} />)}
              </div>
            </div>
          )}
          {latest.length > 0 ? (
            <div data-testid="raffle-winners-strip">
              <p className="sub">Recent winners</p>
              <div className="wchips">
                {latest.map((w) => <WinnerChip key={w.winId} w={w} testId="raffle-strip-chip" />)}
              </div>
            </div>
          ) : wall.length > 0 ? (
            <div data-testid="raffle-winners-wall">
              <p className="sub">Recent winners</p>
              <div className="wchips">
                {wall.map((w, i) => <WinnerChip key={i} w={w} testId="raffle-wall-winner" />)}
              </div>
            </div>
          ) : null}
          {joined && (latest.length > 0 || wall.length > 0) && <p className="note">This could be you next.</p>}
          {farLine}
          {seeAll && (
            <Link to="/raffles" className="rsb-lkr" data-testid={latest.length > 0 ? 'raffle-strip-see-all' : 'raffle-see-who-won'}>
              See who won <span aria-hidden="true">&rarr;</span>
            </Link>
          )}
        </div>
      </BentoTile>
      <RaffleEntryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        consentVersion={null}
        onSubmitted={onSubmitted}
        redesign
        isCourse={isCourse}
        unreachable={bad}
        nightName={nightDayLabel(night.start)}
      />
    </>
  );
};
