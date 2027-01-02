import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { recordEventLinkClick } from '@/lib/eventLinkClicks';
import { shareEvent } from '@/modules/event-page/bento/utils/eventActions';

type EventTopBoxesProps = {
  eventId: string | null;
  loading: boolean;
  cover: ReactNode;
  date: ReactNode;
  /** City tile, or the promo box when the night has promo codes. */
  cityOrPromo: ReactNode;
  venue: ReactNode;
  /** Null hides the Get directions box (past, ended, cancelled, paused, or no address). */
  directionsUrl: string | null;
  /** False hides the Add to calendar box. */
  canAddToCalendar: boolean;
  onAddToCalendar: () => void;
  /** Computer drawing: venue, date and directions move into this side panel. */
  panel?: HTMLElement | null;
};


// Explicit px sizes: the site's html font is about 13.5px on phones, so rem sizes render small.
const BOX_CLASS =
  'flex h-[88px] min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-2 rounded-[18px] border border-[#2b3f3a] bg-[#1a2e2a] px-[2px] text-center text-[9px] font-bold uppercase [line-height:normal] tracking-[0.08em] text-[#a59474]';
// The spec tiles are 18px-radius, #1a2e2a, 1px #2b3f3a, no shadow; the shared BentoTile shell keeps its
// old look elsewhere, so the top slots restyle only their own shell.
const TILE_SHELL =
  '[&>div>:last-child]:!rounded-[18px] [&>div>:last-child]:!border-[#2b3f3a] [&>div>:last-child]:!bg-[#1a2e2a] [&>div>:last-child]:!shadow-none';
const EMOJI_CLASS = 'text-[22px] leading-none';

/** The share icon on the breadcrumb row, top right (mockup button.share: 20px icon, 44px tap target).
 *  BentoPage passes it as GlobalLayout's headerActions, so it sits on that row whatever the title's length. */
export const EventShareButton = ({ eventId, title, subtitle, night }: { eventId: string | null; title: string; subtitle: string | null; night: string | null }) => (
  <button
    type="button"
    aria-label="Share"
    onClick={() => void shareEvent({ eventId, title, subtitle, night, source: 'bento_quick_row' })}
    className="-my-[11px] -mr-[6px] grid h-[44px] w-[44px] place-items-center text-[#e8d5ab]"
  >
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" />
    </svg>
  </button>
);

/** Top of the event page: flyer and venue side by side, then City, Date, Calendar, Directions in one row.
 *  Past or cancelled: no Calendar or Directions, so City and Date stretch across. */
export const EventTopBoxes = ({
  eventId,
  loading,
  cover,
  date,
  cityOrPromo,
  venue,
  directionsUrl,
  canAddToCalendar,
  onAddToCalendar,
  panel = null,
}: EventTopBoxesProps) => {
  const side = (node: ReactNode) => (panel ? createPortal(node, panel) : node);
  return (
  <div data-testid="event-top-boxes">
    <div className={`grid gap-2 ${venue && !panel ? 'grid-cols-2' : 'grid-cols-1'}`}>
      <div className="h-[232px] min-w-0 overflow-hidden rounded-[18px] bg-[#0f1b19] [&_img]:!object-contain" data-testid="top-flyer">
        {loading ? <div className="h-full w-full animate-pulse rounded-[18px] bg-white/20" /> : cover}
      </div>
      {/* No venue name and no address: the whole venue box hides (null from the page), never an empty shell. */}
      {side(venue && (
        <div className={`h-[232px] min-w-0 [&>div]:h-full ${TILE_SHELL} [&>div>:last-child>div]:!px-[8px] [&>div>:last-child>div]:!py-[9px]`} data-testid="top-venue">{venue}</div>
      ))}
    </div>
    {side(<div className="mt-2 mb-[8px] flex min-h-[88px] gap-[6px]" data-testid="top-action-boxes">
      {/* The promo tile drops its heading here and shrinks its code to fit the small box. */}
      <div className={`min-w-0 flex-1 basis-0 [&>div]:h-full [&>div>:not(:last-child)]:!hidden [&_button]:!px-[4px] [&_button_span]:!text-[11px] ${TILE_SHELL}`}>{cityOrPromo}</div>
      <div className={`min-w-0 flex-1 basis-0 [&>div]:h-full ${TILE_SHELL}`}>{date}</div>
      {!loading && canAddToCalendar && (
        <button type="button" onClick={onAddToCalendar} className={BOX_CLASS}>
          <span className={EMOJI_CLASS} aria-hidden="true">&#128198;</span>
          Add to calendar
        </button>
      )}
      {!loading && directionsUrl && (
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            recordEventLinkClick({ eventId, linkType: 'other', targetUrl: directionsUrl, source: 'bento_quick_row:directions' })
          }
          className={BOX_CLASS}
        >
          <span className={EMOJI_CLASS} aria-hidden="true">&#128204;</span>
          Get directions
        </a>
      )}
    </div>)}
  </div>
  );
};
