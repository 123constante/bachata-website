import { toast } from 'sonner';
import { eventHref } from '@/lib/seo/eventHref';
import type { Role } from './fieldRegistry';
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

/** When the open share sheet was asked for; 0 = none is open. */
let sheetSince = 0;
/** A sheet the phone never reports closed must not block sharing for good. */
const SHEET_WAIT_MS = 2000;

/** Phone share sheet; no share sheet = WhatsApp link. Cancelling the sheet does nothing; a second tap opens no second one. */
async function openShare({ title, text, url }: { title: string; text: string; url: string }, onCopyFailed?: () => void): Promise<void> {
  const message = [text, url].join('\n');
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    if (Date.now() - sheetSince < SHEET_WAIT_MS) return;
    sheetSince = Date.now();
    try {
      await navigator.share({ title, text, url });
    } catch (err) {
      // InvalidStateError = the phone already has a sheet open.
      if (['AbortError', 'InvalidStateError'].includes((err as { name?: string })?.name ?? '')) return;
      try {
        await navigator.clipboard.writeText(message);
        toast.success('Link copied');
      } catch {
        if (onCopyFailed) onCopyFailed();
        else toast.error("Couldn't copy, try again");
      }
    } finally {
      sheetSince = 0;
    }
    return;
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
}

const shareLineupEvent = (input: ShareInput): Promise<void> =>
  openShare({ title: input.eventName, text: titleAndDate(input.eventName, input.date), url: input.url });

/** The person's public teacher or DJ page: "Ana, bachata teacher" and the link. */
export function shareRolePage({ role, name, url }: { role: Role; name: string | null; url: string }, onCopyFailed?: () => void): void {
  const what = role === 'dj' ? 'bachata DJ' : 'bachata teacher';
  const text = name ? `${name}, ${what}` : `My ${what} page`;
  void openShare({ title: name ?? text, text, url }, onCopyFailed);
}

/** First series (soonest first, as given) that has a public slug. */
export function nextShareable(series: LineupSeries[]): LineupSeries | null {
  return series.find((s) => !!s.slug) ?? null;
}

export function shareSeries(g: LineupSeries): void {
  if (!g.slug) return;
  void shareLineupEvent({ eventName: g.eventName, date: g.next.date, url: eventShareUrl(g.slug, g.seriesId) });
}
