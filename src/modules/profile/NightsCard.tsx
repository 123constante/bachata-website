import { Link } from 'react-router-dom';
import { optimizedImageUrl, srcWidthFor } from '@/lib/imageCdn';
import RowLines from '@/components/course/RowLines';
import { useLondonToday } from '@/hooks/useLondonToday';
import { NO_FLYER_STYLE, ticketWeekdayLine } from '@/modules/profile/nightsCardModel';

const SERIF = "'Cormorant Garamond', Georgia, serif";
const GOLD = '#E7BE6E';
const INK = '#1a1208';
const GOLD_TEXT = 'linear-gradient(110deg,#F4D89A,#E7BE6E 30%,#FBEFC4 50%,#D2A350 70%,#F4D89A)';
// Perforation notches at the stub edge (65px), top and bottom.
const NOTCH_MASK =
  'radial-gradient(circle 7px at 65px 0,transparent 97%,#000) top/100% 51% no-repeat,radial-gradient(circle 7px at 65px 100%,transparent 97%,#000) bottom/100% 51% no-repeat';
const BACK_LAYER = {
  position: 'absolute' as const, height: 5, border: '1px solid rgba(231,190,110,0.26)', borderTop: 0,
  borderRadius: '0 0 10px 10px', background: 'rgba(246,241,234,0.04)', pointerEvents: 'none' as const,
};

export interface NightsCardProps {
  /** Single event: link target. Ignored when onClick is set. */
  href: string;
  /** Series: opens the dates sheet (ticket renders as a button, with a stacked back layer). */
  onClick?: () => void;
  name: string;
  posterUrl: string | null;
  /** Full weekday name, e.g. "Friday". */
  weekday: string;
  /** Singles only: shown after the weekday. */
  time?: string | null;
  day: string;
  month: string;
  /** Countdown chip text (<= 11 chars) or null for none. */
  chipText: string | null;
  chipSoon: boolean;
  /** Course facts of the shown date; undefined on other rows. */
  course?: unknown;
  /** Venue name only (no city), or null for no line. */
  metaLine: string | null;
  actionLabel: string;
  /** Series: number of dates, shown as the "N dates" pill. */
  dateCount?: number;
  /** Only the soonest ticket gets the filled gold stub. */
  isSoonest?: boolean;
  initials: string;
  impressionRef?: (el: Element | null) => void;
}

/** Upcoming event ticket (lower-fable): gold date stub, perforation, details, small flyer right. */
export default function NightsCard(p: NightsCardProps) {
  const todayKey = useLondonToday();
  const series = !!p.onClick;
  const soonest = !!p.isSoonest;
  const content = (
    <>
      <div
        data-testid="nights-card-stub"
        data-soonest={soonest ? 'true' : 'false'}
        className="flex flex-shrink-0 flex-col items-center justify-center"
        style={{
          width: 65, gap: 3, borderRight: `1.5px dashed ${soonest ? 'rgba(26,18,8,0.55)' : 'rgba(231,190,110,0.5)'}`,
          ...(soonest ? { background: 'linear-gradient(160deg,#F4D89A,#D2A350)', borderRadius: '13px 0 0 13px' } : {}),
        }}
      >
        <b
          style={{
            fontFamily: SERIF, fontSize: 38, fontWeight: 600, lineHeight: 0.9,
            ...(soonest ? { color: INK } : { background: GOLD_TEXT, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }),
          }}
        >
          {p.day}
        </b>
        <i style={{ fontSize: 10.5, fontWeight: 800, fontStyle: 'normal', lineHeight: 1, letterSpacing: '0.16em', textTransform: 'uppercase', color: soonest ? INK : GOLD }}>
          {p.month}
        </i>
      </div>
      <div className="flex min-w-0 flex-1 flex-col" style={{ padding: '9px 8px 8px 12px' }}>
        <div className="flex flex-wrap items-center" style={{ gap: 6 }}>
          <span data-testid="nights-card-weekday" style={{ fontSize: 11, fontWeight: 800, lineHeight: '14px', letterSpacing: '0.1em', textTransform: 'uppercase', color: GOLD }}>
            {ticketWeekdayLine(p.weekday, series ? null : p.time)}
          </span>
          {p.chipText && (
            <span
              data-testid="nights-card-chip"
              data-soon={p.chipSoon ? 'true' : 'false'}
              className="inline-block whitespace-nowrap"
              style={{
                padding: '2px 8px', borderRadius: 100, fontSize: 11, fontWeight: 800, lineHeight: '14px',
                background: p.chipSoon ? GOLD : 'transparent', color: p.chipSoon ? '#0A0B0E' : GOLD, border: `1px solid ${GOLD}`,
              }}
            >
              {p.chipText}
            </span>
          )}
        </div>
        <div dir="auto" data-testid="nights-card-name" style={{ fontFamily: SERIF, fontSize: 19, fontWeight: 700, lineHeight: 1.12, marginTop: 4, color: '#F6F1EA', overflowWrap: 'anywhere' }}>
          {p.name}
        </div>
        <RowLines course={p.course} today={todayKey} />
        {p.metaLine && (
          <div dir="auto" data-testid="nights-card-venue" style={{ fontSize: 12.5, lineHeight: 1.3, marginTop: 2, color: 'rgba(246,241,234,0.72)', overflowWrap: 'anywhere' }}>
            {p.metaLine}
          </div>
        )}
        <div data-testid="nights-card-action" className="flex items-center" style={{ marginTop: 'auto', paddingTop: 5, gap: 6, color: GOLD, fontSize: 12.5, fontWeight: 700, lineHeight: 1 }}>
          {series && p.dateCount != null && (
            <span data-testid="nights-card-dates" style={{ border: '1px solid rgba(231,190,110,0.6)', borderRadius: 6, padding: '3px 7px', background: 'rgba(231,190,110,0.12)' }}>
              {p.dateCount} dates
            </span>
          )}
          <span>{series && p.dateCount != null ? 'See dates' : p.actionLabel}</span>
          <span aria-hidden="true" style={{ marginLeft: -4, fontSize: 16, lineHeight: 1 }}>&rsaquo;</span>
        </div>
      </div>
      <div
        data-testid="nights-card-flyer"
        data-fallback={p.posterUrl ? 'false' : 'true'}
        className="relative flex flex-shrink-0 items-center justify-center overflow-hidden"
        style={{ width: 58, margin: '8px 8px 8px 0', borderRadius: 9, ...(p.posterUrl ? { background: '#0E0F13' } : NO_FLYER_STYLE) }}
      >
        {p.posterUrl ? (
          <img src={optimizedImageUrl(p.posterUrl, srcWidthFor(58))} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        ) : (
          <span aria-hidden="true" style={{ fontFamily: 'Georgia, serif', fontSize: 20 }}>
            {p.initials}
          </span>
        )}
      </div>
    </>
  );
  const cls = 'flex w-full text-left no-underline';
  const style = {
    minHeight: 92, border: '1px solid rgba(231,190,110,0.26)', borderRadius: 14, position: 'relative' as const,
    background: 'linear-gradient(180deg,rgba(246,241,234,0.075),rgba(246,241,234,0.03))',
    WebkitMask: NOTCH_MASK, mask: NOTCH_MASK,
    fontVariantNumeric: 'lining-nums',
  };
  const ticket = series ? (
    <button type="button" ref={p.impressionRef} onClick={p.onClick} className={cls} style={style}>
      {content}
    </button>
  ) : (
    <Link to={p.href} ref={p.impressionRef} className={cls} style={style}>
      {content}
    </Link>
  );
  if (!series) return ticket;
  return (
    <div data-testid="nights-card-stack" className="relative" style={{ marginBottom: 17 }}>
      {ticket}
      <span aria-hidden="true" style={{ ...BACK_LAYER, top: '100%', left: 9, right: 9 }} />
      <span aria-hidden="true" style={{ ...BACK_LAYER, top: 'calc(100% + 5px)', left: 19, right: 19, opacity: 0.7 }} />
    </div>
  );
}
