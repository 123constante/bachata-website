import { Link } from 'react-router-dom';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle, DrawerClose } from '@/components/ui/drawer';
import { optimizedImageUrl, srcWidthFor } from '@/lib/imageCdn';
import { NO_FLYER_STYLE } from '@/modules/profile/nightsCardModel';

const SERIF = "'Cormorant Garamond', Georgia, serif";
const GOLD = '#E7BE6E';

export interface SeriesSheetDate {
  key: string;
  href: string;
  /** Full weekday, e.g. "Friday". */
  weekday: string;
  /** "18 December" (year added when not this year). */
  dateLabel: string;
  chipText: string | null;
  chipSoon: boolean;
}

export interface SeriesDatesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seriesName: string;
  posterUrl: string | null;
  initials: string;
  /** First date's venue name, or null for no line. */
  venue: string | null;
  dates: SeriesSheetDate[];
}

/** Dates sheet of a series ticket (lower-fable): poster, "N DATES", name, venue, then one row per date. */
export default function SeriesDatesSheet({ open, onOpenChange, seriesName, posterUrl, initials, venue, dates }: SeriesDatesSheetProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        className="mx-auto w-full max-w-[430px]"
        style={{ maxHeight: '80vh', background: '#17121c', borderTop: `2px solid ${GOLD}`, borderRadius: '18px 18px 0 0', color: '#F6F1EA' }}
      >
        <div data-testid="series-sheet" className="flex min-h-0 flex-col" style={{ padding: '8px 14px 16px' }}>
          <div className="flex items-center" style={{ gap: 10, paddingBottom: 10, borderBottom: '1.5px dashed rgba(231,190,110,0.45)' }}>
            <span
              data-testid="series-sheet-poster"
              className="relative flex flex-shrink-0 items-center justify-center overflow-hidden"
              style={{ width: 46, height: 60, borderRadius: 8, ...(posterUrl ? { background: '#0E0F13' } : NO_FLYER_STYLE) }}
            >
              {posterUrl ? (
                <img src={optimizedImageUrl(posterUrl, srcWidthFor(46))} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <span aria-hidden="true" style={{ fontFamily: 'Georgia, serif', fontSize: 17 }}>{initials}</span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <span data-testid="series-sheet-count" className="block" style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: GOLD }}>
                {dates.length} {dates.length === 1 ? 'date' : 'dates'}
              </span>
              <DrawerTitle dir="auto" className="block" style={{ fontFamily: SERIF, fontSize: 22, lineHeight: 1.1, fontWeight: 700, letterSpacing: 0, overflowWrap: 'anywhere', textAlign: 'left' }}>{seriesName}</DrawerTitle>
              <DrawerDescription dir="auto" className="block" style={{ fontSize: 12.5, marginTop: 2, color: 'rgba(246,241,234,0.72)', overflowWrap: 'anywhere' }}>{venue ?? 'Dates of this series'}</DrawerDescription>
            </div>
            <DrawerClose asChild>
              <button type="button" aria-label="Close" style={{ width: 44, height: 44, borderRadius: '50%', border: '1px solid rgba(246,241,234,0.25)', background: 'none', color: '#F6F1EA', fontSize: 18, flexShrink: 0 }}>&times;</button>
            </DrawerClose>
          </div>
          <div data-testid="series-sheet-dates" className="overflow-y-auto" style={{ maxHeight: 'calc(80vh - 110px)' }}>
            {dates.map((d) => (
              <Link
                key={d.key}
                to={d.href}
                data-testid="series-sheet-row"
                className="flex items-center no-underline"
                style={{ gap: 8, minHeight: 52, padding: '4px 2px', borderBottom: '1px solid rgba(246,241,234,0.08)', color: '#F6F1EA' }}
              >
                <span className="block" style={{ flex: 1, fontFamily: SERIF, fontSize: 17, lineHeight: 1.15, fontWeight: 700 }}>
                  <small className="block" style={{ fontFamily: 'system-ui, sans-serif', fontSize: 10.5, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: GOLD }}>{d.weekday}</small>
                  {d.dateLabel}
                </span>
                {d.chipText && (
                  <span
                    data-soon={d.chipSoon ? 'true' : 'false'}
                    className="inline-block whitespace-nowrap"
                    style={{ padding: '2px 8px', borderRadius: 100, fontSize: 11, fontWeight: 800, lineHeight: '14px', background: d.chipSoon ? GOLD : 'transparent', color: d.chipSoon ? '#0A0B0E' : GOLD, border: `1px solid ${GOLD}` }}
                  >
                    {d.chipText}
                  </span>
                )}
                <span className="whitespace-nowrap" style={{ fontSize: 12.5, fontWeight: 700, color: GOLD }}>View event &rsaquo;</span>
              </Link>
            ))}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
