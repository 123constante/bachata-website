import { toast } from 'sonner';
import { eventHref } from '@/lib/seo/eventHref';
import type { LineupSeries } from './LineupList';

interface ShareInput { eventName: string; date: string; url: string }

/** The PUBLIC event link (never the dashboard URL). Absolute, so a pasted link works anywhere. */
function eventShareUrl(slug: string, seriesId: string): string {
  const href = eventHref({ slug, event_id: seriesId });
  return /^https?:/.test(href) ? href : `${window.location.origin}${href}`;
}

/** "Fri 6 Dec" from a YYYY-MM-DD key; UTC so the day never shifts. */
function shareDateLabel(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d).replace(',', '');
}

function titleAndDate(eventName: string, date: string): string {
  return [eventName, shareDateLabel(date)].join('\n');
}

export function shareMessage({ eventName, date, url }: ShareInput): string {
  return [titleAndDate(eventName, date), url].join('\n');
}

/** Phone share sheet; no share sheet = WhatsApp link. Cancelling the sheet does nothing. */
async function shareLineupEvent(input: ShareInput): Promise<void> {
  const message = shareMessage(input);
  const text = titleAndDate(input.eventName, input.date);
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: input.eventName, text, url: input.url });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(message);
        toast.success('Link copied');
      } catch {
        toast.error("Couldn't copy, try again");
      }
    }
    return;
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
}

/** First series (soonest first, as given) that has a public slug. */
export function nextShareable(series: LineupSeries[]): LineupSeries | null {
  return series.find((s) => !!s.slug) ?? null;
}

export function shareSeries(g: LineupSeries): void {
  if (!g.slug) return;
  void shareLineupEvent({ eventName: g.eventName, date: g.next.date, url: eventShareUrl(g.slug, g.seriesId) });
}

const BIG = 'h-[52px] w-full rounded-[14px] border-0 bg-[#f0703a] text-[#1a1208] text-[17px] font-extrabold';
export const QUIET_LINK = 'flex items-center min-h-[44px] text-[15px] text-[#6b7280] underline';

/** The big number card. `series` = groupLineup(rows). Zero shareable events: Edit details is the one big button. */
export function TeacherShareCard({ series, onEdit, editDisabled = false }: { series: LineupSeries[]; onEdit(): void; editDisabled?: boolean }) {
  const n = series.length;
  const next = nextShareable(series);
  return (
    <div className="rounded-[16px] border border-[#e5e7eb] bg-white p-[20px]" data-testid="teacher-share-card">
      <div className="flex items-baseline gap-[12px]">
        <span className="text-[72px] font-extrabold leading-none tracking-[-2px] tabular-nums text-[#14161a]" data-testid="share-count">{n}</span>
        <span className="text-[17px] font-semibold text-[#6b7280]">{n === 1 ? 'event coming up' : 'events coming up'}</span>
      </div>
      <p className="mb-[16px] mt-[10px] text-[15px] text-[#6b7280]" data-testid="share-next">
        {next
          ? `Next: ${next.eventName}, ${shareDateLabel(next.next.date)}`
          : n > 0
            ? 'These events have no page to share yet.'
            : 'No line-ups yet. When an organiser adds you, they show here.'}
      </p>
      {next ? (
        <button type="button" className={BIG} data-testid="tell-students" onClick={() => shareSeries(next)}>Tell my students</button>
      ) : (
        <button type="button" className={BIG} disabled={editDisabled} data-testid="edit-details" onClick={onEdit}>Edit details</button>
      )}
    </div>
  );
}
