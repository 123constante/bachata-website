import { Link } from 'react-router-dom';
import { optimizedImageUrl, srcWidthFor } from '@/lib/imageCdn';
import { NO_FLYER_STYLE, fallbackInitials, yearChips } from './nightsCardModel';

const SERIF = "'Cormorant Garamond', Georgia, serif";
const GOLD = '#E7BE6E';
const GOLD_TEXT = 'linear-gradient(110deg,#F4D89A,#E7BE6E 30%,#FBEFC4 50%,#D2A350 70%,#F4D89A)';
const STUB_MAX = 6;
// Torn right edge (mockup .sb).
const STUB_MASK = 'radial-gradient(circle 4px at 100% 50%,transparent 97%,#000) 0 0/100% 10.57px repeat-y';
const MORE_BTN = { minHeight: 46, padding: '1px 6px', borderRadius: 12, border: '1px solid rgba(231,190,110,0.45)', background: 'none', color: GOLD, fontSize: 13.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'system-ui, sans-serif' } as const;

export interface PastHighlightNight {
  key: string;
  href: string;
  /** Used for the no-flyer initials and the accessible label only; a stub shows no name. */
  name: string;
  posterUrl: string | null;
  /** Full weekday, e.g. "Sunday" (null when the date is missing). */
  weekday: string | null;
  /** Short date, e.g. "6 Dec" (null when the date is missing). */
  dateLabel: string | null;
  venue: string | null;
}

export interface PastHighlightsProps {
  total: number;
  /** Newest first; the component shows at most the first six. */
  latest: PastHighlightNight[];
  showSeeAll: boolean;
  listOpen: boolean;
  onToggleList: () => void;
  years: { year: string; count: number }[];
  onYear: (year: string) => void;
  /** Year whose chip is lit (the full list is open at it). */
  activeYear?: string | null;
  organiserName: string;
}

/** Past events: "N events hosted" once, six torn stubs (2 columns), year chips + See all in one row. */
export default function PastHighlights(p: PastHighlightsProps) {
  if (p.total === 0) return null;
  const chips = yearChips(p.years);
  return (
    <div data-testid="past-highlights-strip">
      <div data-testid="past-hosted-count" className="flex items-baseline justify-center" style={{ gap: 8, marginBottom: 8 }}>
        <b data-testid="past-hosted-number" style={{ fontFamily: SERIF, fontSize: 46, lineHeight: '41.4px', fontWeight: 600, background: GOLD_TEXT, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{p.total}</b>
        <span style={{ fontFamily: SERIF, fontSize: 19, lineHeight: '19px', fontWeight: 600, fontStyle: 'italic', color: '#F6F1EA' }}>{p.total === 1 ? 'event' : 'events'} hosted</span>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '8px 9px' }}>
        {p.latest.slice(0, STUB_MAX).map((n, i) => (
          <Link
            key={n.key}
            to={n.href}
            data-testid="past-stub"
            aria-label={[n.weekday, n.dateLabel, n.venue].filter(Boolean).join(', ') || n.name}
            className="flex items-center no-underline"
            style={{ gap: 8, minHeight: 74, padding: '7px 13px 7px 7px', textAlign: 'left', border: '1px solid rgba(246,241,234,0.13)', borderRight: 0, borderRadius: '10px 0 0 10px', WebkitMask: STUB_MASK, mask: STUB_MASK, background: 'rgba(246,241,234,0.05)', color: '#F6F1EA', transform: `rotate(${i % 2 === 0 ? '-0.5deg' : '0.5deg'})` }}
          >
            <span className="relative flex flex-shrink-0 items-center justify-center overflow-hidden" style={{ width: 44, height: 58, borderRadius: 6, ...(n.posterUrl ? { background: '#0E0F13', filter: 'saturate(.6) brightness(.85)' } : { ...NO_FLYER_STYLE, filter: 'saturate(.6) brightness(.85)' }) }}>
              {n.posterUrl ? (
                <img src={optimizedImageUrl(n.posterUrl, srcWidthFor(44))} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              ) : (
                <span aria-hidden="true" style={{ fontFamily: 'Georgia, serif', fontSize: 16 }}>{fallbackInitials(n.name, p.organiserName)}</span>
              )}
            </span>
            <span className="block" style={{ minWidth: 0, flex: 1 }}>
              {n.weekday && <span className="block" style={{ fontSize: 10, lineHeight: 1.2, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: GOLD }}>{n.weekday}</span>}
              {n.dateLabel && <span className="block" style={{ fontFamily: SERIF, fontSize: 18, lineHeight: 1.1, fontWeight: 700, marginTop: 1 }}>{n.dateLabel}</span>}
              {n.venue && <span dir="auto" className="block" style={{ fontSize: 11.5, lineHeight: 1.25, marginTop: 2, color: 'rgba(246,241,234,0.72)', overflowWrap: 'anywhere' }}>{n.venue}</span>}
            </span>
          </Link>
        ))}
      </div>
      {/* One row: year chips + the list toggle. An open list always keeps its close button. */}
      {(p.showSeeAll || p.listOpen) && (
        <div className="flex" style={{ gap: 8, marginTop: 12, minWidth: 0 }}>
          {chips.length > 0 && (
            <div data-testid="past-year-shortcuts" className="flex" style={{ gap: 8, minWidth: 0, flexShrink: 1, overflowX: 'auto', scrollbarWidth: 'none' }}>
              {chips.map((c) => {
                const on = p.listOpen && p.activeYear === c.year;
                return (
                  <button
                    key={c.year}
                    type="button"
                    onClick={() => p.onYear(c.year)}
                    aria-pressed={on}
                    style={{ minHeight: 46, padding: '0 15px', borderRadius: 12, background: on ? GOLD : 'rgba(246,241,234,0.07)', border: `1px solid ${on ? GOLD : 'rgba(246,241,234,0.22)'}`, color: on ? '#1A1208' : '#F6F1EA', fontFamily: 'system-ui, sans-serif', fontSize: 14, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          )}
          <button type="button" onClick={p.onToggleList} aria-expanded={p.listOpen} style={{ ...MORE_BTN, flex: '1 0 auto', margin: 0, whiteSpace: 'nowrap' }}>
            {p.listOpen ? 'Hide the full list' : 'See all events'}
          </button>
        </div>
      )}
    </div>
  );
}
