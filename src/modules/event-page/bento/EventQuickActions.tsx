import { Navigation, CalendarPlus, Share2 } from 'lucide-react';
import { recordEventLinkClick } from '@/lib/eventLinkClicks';
import { shareEvent } from '@/modules/event-page/bento/utils/eventActions';

type EventQuickActionsProps = {
  eventId: string | null;
  directionsUrl: string | null;
  /** False when the big bar button already is Directions. */
  showDirections: boolean;
  canAddToCalendar: boolean;
  onAddToCalendar: () => void;
  shareTitle: string;
  shareSubtitle: string | null;
};

// Explicit px sizes: the site's html font is about 13.5px on phones, so rem sizes render small.
const PILL_CLASS =
  'flex h-[44px] min-w-0 flex-1 basis-0 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold';
const GHOST_STYLE: React.CSSProperties = {
  background: 'hsl(var(--bento-surface-raised))',
  color: 'hsl(var(--bento-fg))',
  border: '1px solid hsl(var(--bento-fg-muted) / 0.25)',
};

/** Small Directions / Calendar / Share row above the grid (flag eventSheetBar). */
export const EventQuickActions = ({
  eventId,
  directionsUrl,
  showDirections,
  canAddToCalendar,
  onAddToCalendar,
  shareTitle,
  shareSubtitle,
}: EventQuickActionsProps) => {
  const withDirections = showDirections && !!directionsUrl;
  const count = 1 + (withDirections ? 1 : 0) + (canAddToCalendar ? 1 : 0);
  return (
    <div
      className="flex gap-2 mb-3"
      data-testid="event-quick-actions"
      // A lone Share pill stays at half width rather than stretching across the page.
      style={count === 1 ? { maxWidth: '50%' } : undefined}
    >
      {withDirections && (
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            recordEventLinkClick({
              eventId,
              linkType: 'other',
              targetUrl: directionsUrl,
              source: 'bento_quick_row:directions',
            })
          }
          className={PILL_CLASS}
          style={GHOST_STYLE}
        >
          <Navigation className="h-[16px] w-[16px]" strokeWidth={2.2} />
          Directions
        </a>
      )}
      {canAddToCalendar && (
        <button type="button" onClick={onAddToCalendar} aria-label="Add to calendar" className={PILL_CLASS} style={GHOST_STYLE}>
          <CalendarPlus className="h-[16px] w-[16px]" strokeWidth={2.2} />
          Calendar
        </button>
      )}
      <button
        type="button"
        onClick={() => void shareEvent({ eventId, title: shareTitle, subtitle: shareSubtitle, source: 'bento_quick_row' })}
        className={PILL_CLASS}
        style={GHOST_STYLE}
      >
        <Share2 className="h-[16px] w-[16px]" strokeWidth={2.2} />
        Share
      </button>
    </div>
  );
};
