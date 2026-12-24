// =============================================================================
// FestivalRaffleSection -- the raffle box on a festival page, in the Timeline
// look (cream and black, big type; styles in components/raffles/raffleTimeline.css).
//
// Same raffle as before: same get_event_raffle config, same RaffleEntryDialog
// submit flow. This component only emits the markup and wires the real data and
// the entry screen.
//
// Time display: the close clock and draw date are shown AS-STORED (event
// timezone) via raffleCountdown helpers, never browser-tz-converted. The
// countdown duration is timezone-invariant.
// =============================================================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useEventRaffleConfig } from '@/hooks/useEventRaffleConfig';
import { useRaffleSwitch } from '@/hooks/useRaffleSwitch';
import { getRaffleSessionId, raffleEnteredKey, tryVibrate } from '@/lib/raffleSession';
import {
  countdownParts,
  formatCloseClock,
  formatDrawDate,
  parseCutoffMs,
  useRaffleNow,
} from '@/modules/event-page/utils/raffleCountdown';
import { RaffleEntryDialog } from '@/modules/event-page/bento/modals/RaffleEntryDialog';
import { loadRaffleTimelineFonts } from '@/components/raffles/raffleTimelineFonts';
import '@/components/raffles/raffleTimeline.css';

const pad = (n: number) => (n < 10 ? '0' : '') + n;

// Read the per-browser "already entered" flag. Guarded: sessionStorage.getItem
// can throw (sandboxed iframes / strict privacy modes) and this runs during
// render via the lazy initializer, so an unguarded throw would crash the band.
const readEntered = (eventId: string | null | undefined): boolean => {
  if (typeof window === 'undefined') return false;
  const key = raffleEnteredKey(eventId);
  if (!key) return false;
  try { return window.sessionStorage.getItem(key) === '1'; } catch { return false; }
};

// Live "16d 06h left" label. Ticks via useRaffleNow (adaptive: 1s under
// 10 minutes, 30s otherwise). The countdown duration is timezone-invariant.
function useCountdownLabel(cutoffAt: string | null, closed: boolean): string {
  const cutoffMs = useMemo(() => parseCutoffMs(cutoffAt), [cutoffAt]);
  const now = useRaffleNow(cutoffMs, closed);
  return useMemo(() => {
    if (cutoffMs === null) return '';
    if (closed || cutoffMs - now <= 0) return 'Closed';
    const { days, hours, mins } = countdownParts(cutoffMs - now);
    if (days > 0) return `${days}d ${pad(hours)}h left`;
    if (hours > 0) return `${hours}h ${pad(mins)}m left`;
    return `${mins}m left`;
  }, [cutoffMs, now, closed]);
}

export function FestivalRaffleSection({ eventId }: { eventId: string | null }) {
  const sessionId = typeof window !== 'undefined' ? getRaffleSessionId() : null;
  const { config, loading, refresh } = useEventRaffleConfig(eventId ?? null, sessionId);
  const raffleSwitch = useRaffleSwitch(eventId ?? null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [hasEntered, setHasEntered] = useState<boolean>(() => readEntered(eventId));
  const [announce, setAnnounce] = useState('');

  useEffect(() => { setHasEntered(readEntered(eventId)); }, [eventId]);
  useEffect(() => { loadRaffleTimelineFonts(); }, []);

  const markEntered = useCallback(() => {
    if (typeof window === 'undefined' || !eventId) return;
    const key = raffleEnteredKey(eventId);
    try { if (key) window.sessionStorage.setItem(key, '1'); } catch { /* no-op */ }
    setHasEntered(true);
    setAnnounce('You are entered in the draw.');
    void refresh();
  }, [eventId, refresh]);

  // The one entry control: opens the entry screen. The winner is a random draw; nothing here decides it.
  const handlePull = useCallback(() => {
    tryVibrate([20, 40, 30]);
    setAnnounce('Opening entry form.');
    setDialogOpen(true);
  }, []);

  const closed = !!config?.cutoff_passed;
  const winner = config?.winner_display ?? null;
  const entered = hasEntered || !!config?.my_status?.entered;
  const cutoffLabel = useCountdownLabel(config?.cutoff_at ?? null, closed);

  // Gate: nothing about the raffle until we know it is on (switch off, not read yet, or not enabled).
  if (raffleSwitch === 'loading' || raffleSwitch === 'off') return null;
  if (loading && !config) return null;
  if (!config || !config.enabled) return null;

  const prizeText = config.prize_text?.trim() || '';
  const prizeFull = prizeText || 'a free pass';
  const closeClock = formatCloseClock(config.cutoff_time, config.cutoff_at);
  const drawDate = formatDrawDate(config.draw_date ?? config.cutoff_at);
  const totalWinners = config.total_winners ?? 0;

  const isWinnerState = !!winner;
  const canEnter = !closed && !entered;

  return (
    <>
      <section className="rtl-d rtl-part" aria-label="Festival raffle" data-testid="festival-raffle">
        <div className="blk">
          <p className="ey">Free Prize Draw</p>
          <h2 className="rtl-h2" style={{ marginBottom: 14 }}>
            {isWinnerState ? 'We have a winner' : prizeText ? `Win ${prizeText}` : 'Win a free prize'}
          </h2>
          <p className="sub" style={{ marginTop: 0 }}>Lucky Reels</p>
          <div className="reels" aria-hidden="true"><span>7</span><span>7</span><span>7</span></div>
          <p className="won">{isWinnerState ? `${winner!.first_name} won` : <>Win &mdash; {prizeFull}</>}</p>
          {!isWinnerState && (
            <div className="cnt">
              <div><b>{totalWinners}</b>People contacted<small>{totalWinners === 0 ? 'Be the first' : 'All time'}</small></div>
              <div><b className="sm">{closeClock}</b>{closed ? 'Closed' : 'Closes'}<small>{closed ? drawDate : cutoffLabel}</small></div>
              <div><b className="sm">Free</b>Entry<small>no purchase</small></div>
            </div>
          )}
          {canEnter ? (
            <>
              <button className="go" type="button" onClick={handlePull}>
                <span><small>Enter Raffle</small>Pull to enter</span><span aria-hidden="true">&rarr;</span>
              </button>
              <p className="note">Free to enter &middot; one entry per person &middot; just your phone</p>
            </>
          ) : isWinnerState ? (
            <p className="note">Winner drawn{drawDate ? ` ${drawDate}` : ''} &mdash; thanks for playing.</p>
          ) : entered ? (
            <p className="chip" role="status"><span aria-hidden="true">&#10003;</span> You&rsquo;re in</p>
          ) : (
            <p className="chip">Entries closed</p>
          )}
        </div>
        <p className="sr-only" aria-live="polite">{announce}</p>
      </section>

      {eventId && (
        <RaffleEntryDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          eventId={eventId}
          consentVersion={config.consent_version ?? null}
          onSubmitted={markEntered}
          redesign
        />
      )}
    </>
  );
}
