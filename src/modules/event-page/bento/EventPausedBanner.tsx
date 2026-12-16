import { PauseCircle } from 'lucide-react';
import { isRealDateKey, keyToUtcNoon, londonTodayKey } from '@/lib/londonDate';
import { longDay } from '@/modules/organiser/p3/v2/eventStatusModel';

// Reachable since admin #716/#718 (2026-10-08): a paused series WITH a past
// public date resolves (200, indexable, in the sitemap). This line is the page's
// visible "On hiatus" statement, which the owner's SEO decision requires and
// eventPageSeoPolicy pairs with "no Event node" in the JSON-LD. A paused series
// with no past date still 404s.
//
// Stickiness lives on the WRAPPER in BentoPage, not here -- banners can stack,
// and two sticky siblings at the same top offset overlap on scroll.
/** "Wed 20 Jan" (never a year: matches the mockup and the organiser shortDay; the DB caps back_on at 365 days),
 *  or null unless backOn is a real YYYY-MM-DD key today or later (London). */
export const backOnLabel = (backOn: string | null | undefined, now: Date = new Date()): string | null => {
  if (!backOn || !isRealDateKey(backOn)) return null;
  const today = londonTodayKey(now);
  if (backOn < today) return null;
  const d = new Date(keyToUtcNoon(backOn));
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }).format(d);
  return `${part({ weekday: 'short' })} ${d.getUTCDate()} ${part({ month: 'short' })}`;
};

/** backOn when it is a real YYYY-MM-DD key today or later (London), else null. */
export const liveBackOn = (backOn: string | null | undefined, now: Date = new Date()): string | null =>
  backOn && isRealDateKey(backOn) && backOn >= londonTodayKey(now) ? backOn : null;

/** pause-until W5 (flag ON): "Wed 20 Jan", or "Wed 20 Jan 2027" by the ONE year rule (organiser longDay);
 *  null unless `liveBackOn`. */
export const backOnLongLabel = (backOn: string | null | undefined, now: Date = new Date()): string | null => {
  const key = liveBackOn(backOn, now);
  return key ? longDay(key, londonTodayKey(now)) : null;
};

/** The date a shared paused page names: "Back on Wed 20 Jan", or none while "Not sure yet". The page's
 *  own night is the last PAST one there, so it is never shared. Flag off or not paused = `dateLabel`. */
export const shareDateLabel = (
  pauseUntil: boolean,
  isPaused: boolean,
  backOn: string | null | undefined,
  dateLabel: string | null,
  now: Date = new Date(),
): string | null => {
  if (!pauseUntil || !isPaused) return dateLabel;
  const label = backOnLongLabel(backOn, now);
  return label ? `Back on ${label}` : null;
};

export const EventPausedBanner = ({ backOn = null, pauseUntil = false }: { backOn?: string | null; pauseUntil?: boolean } = {}) => {
  const label = pauseUntil ? backOnLongLabel(backOn) : backOnLabel(backOn);
  return (
    <div
      className="w-full border-b-2 border-slate-600 px-4 py-2.5 text-white shadow-lg"
      style={{
        background: 'linear-gradient(180deg, #475569 0%, #334155 100%)',
      }}
      data-testid="event-paused-banner"
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto flex max-w-[430px] items-start gap-2.5">
        <PauseCircle className="h-4 w-4 shrink-0 mt-[1px]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold leading-tight tracking-[-0.01em]">
            {pauseUntil ? <>On hiatus &middot; PAUSED</> : <>On hiatus &mdash; no upcoming dates</>}
          </div>
          <div className="mt-0.5 text-[11px] leading-tight opacity-90">
            {label ? `Back on ${label}.` : 'Check back later or follow the organiser for updates.'}
          </div>
        </div>
        {!pauseUntil && (<span
          className="shrink-0 rounded-[3px] bg-white px-1.5 py-0.5 text-[9px] font-black tracking-[0.1em] text-slate-600"
          aria-hidden="true"
        >
          PAUSED
        </span>)}
      </div>
    </div>
  );
};
