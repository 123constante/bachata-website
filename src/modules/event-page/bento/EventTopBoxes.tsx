import type { ReactNode } from 'react';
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
};


// Explicit px sizes: the site's html font is about 13.5px on phones, so rem sizes render small.
const BOX_CLASS =
  'flex h-[88px] min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-2 rounded-[18px] border border-[#2b3f3a] bg-[#1a2e2a] px-[6px] text-center text-[9px] font-bold uppercase [line-height:normal] tracking-[0.08em] text-[#a59474]';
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

/** Top of the event page as separate boxes: flyer left, date + city then venue on the right,
 *  then the Get directions and Add to calendar boxes. */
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
}: EventTopBoxesProps) => (
  <div data-testid="event-top-boxes">
    <div className="grid grid-cols-2 gap-2">

      <div className="h-[362px] min-w-0 overflow-hidden rounded-[18px]" data-testid="top-flyer">
        {loading ? <div className="h-full w-full animate-pulse rounded-[18px] bg-white/20" /> : cover}
      </div>
      <div className="flex h-[362px] min-w-0 flex-col gap-2">
        <div className="grid h-[88px] flex-none grid-cols-2 gap-2">
          <div className={`min-w-0 [&>div]:h-full ${TILE_SHELL}`}>{date}</div>
          <div className={`min-w-0 [&>div]:h-full ${TILE_SHELL}`}>{cityOrPromo}</div>
        </div>
        {/* No venue name and no address: the whole venue box hides (null from the page), never an empty shell. */}
        {venue && (
          <div className={`min-h-0 min-w-0 flex-1 [&>div]:h-full ${TILE_SHELL} [&>div>:last-child>div]:!px-[8px] [&>div>:last-child>div]:!py-[9px]`} data-testid="top-venue">{venue}</div>
        )}
      </div>
    </div>
    {!loading && (directionsUrl || canAddToCalendar) && (
      <div className="mt-2 flex gap-2" data-testid="top-action-boxes">
        {directionsUrl && (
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
        {canAddToCalendar && (
          <button type="button" onClick={onAddToCalendar} className={BOX_CLASS}>
            <span className={EMOJI_CLASS} aria-hidden="true">&#128198;</span>
            Add to calendar
          </button>
        )}
      </div>
    )}
  </div>
);
