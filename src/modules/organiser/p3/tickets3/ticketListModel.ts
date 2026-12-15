import { ticketStatusWord, type TicketWord } from '../../tickets/ticketStatus';
import { formatPence, type TicketType, type TypeSales } from '../../tickets/ticketModel';
import type { ManagedType } from '../../tickets/priceSteps';
import { earlyBirdOf } from '../tickets/earlyBird';
import type { NightSold } from '../../tickets/ticketsApi';
import { fullDate } from '../../shared/dateWords';
import { upcomingOf } from '../v2/editorModel';
import { londonTodayKey } from '@/lib/londonDate';

/** One card on the new tickets list (ticketing slice 1). Pure: no money beyond the ticket's own price. */
export interface TicketListRow {
  id: string;
  name: string;
  word: TicketWord;
  reason: string;
  /** "£8 · 12 of 50 sold · sales open 31 December, close 5 February · 5 left at this price" */
  line: string;
}

/** The bits of a workspace date the list needs (a recurring ticket is tied to one of these). */
export interface ListDate { id: string; occurrence_date: string; lifecycle_status?: string | null }

const DAY_SHORT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' });
const shortDayOf = (iso: string): string | null => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? DAY_SHORT.format(new Date(t)).replace(',', '') : null;
};

const DAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'long' });
export const dayOf = (iso: string): string | null => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? DAY.format(new Date(t)) : null;
};

/** "sales open 31 December, close 5 February" / "sales open 31 December" / "sales close 5 February" / null. */
export function saleWindowText(openAt: string | null | undefined, closeAt: string | null | undefined): string | null {
  const o = openAt ? dayOf(openAt) : null;
  const c = closeAt ? dayOf(closeAt) : null;
  if (o && c) return `sales open ${o}, close ${c}`;
  if (o) return `sales open ${o}`;
  if (c) return `sales close ${c}`;
  return null;
}

/**
 * An ended event reads every ticket as Ended, whatever the ticket itself says.
 * `sales` undefined = the sales summary failed: the "N of M sold" part is left out, never shown as 0.
 * `opts.dates`: the event's dates. A ticket tied to a cancelled date, or any ticket when every date is cancelled, reads Ended.
 */
export function ticketListRows(
  types: readonly TicketType[],
  sales: readonly Pick<TypeSales, 'id' | 'ticketsSold'>[] | undefined,
  managed?: readonly ManagedType[],
  opts: { eventEnded?: boolean; earlyFlag?: boolean; shortClosed?: boolean; dates?: readonly ListDate[] } = {},
): TicketListRow[] {
  const sold = new Map((sales ?? []).map((s) => [s.id, s.ticketsSold]));
  const dates = opts.dates ?? [];
  const allCancelled = dates.length > 0 && dates.every((d) => d.lifecycle_status === 'cancelled');
  return types.map((t) => {
    const date = t.occurrenceId ? dates.find((d) => d.id === t.occurrenceId) : undefined;
    const dateCancelled = t.occurrenceId ? date?.lifecycle_status === 'cancelled' : allCancelled;
    const ended = !!opts.eventEnded || dateCancelled;
    const w = ticketStatusWord(ended ? 'closed' : t.status);
    const m = managed?.find((x) => x.id === t.id);
    const eb = earlyBirdOf(m, opts.earlyFlag);
    const live = eb && t.pricePence > 0 && t.status === 'on_sale' && !ended;
    const pence = live && m?.earlyPricePence != null ? m.earlyPricePence : t.pricePence;
    const parts = [pence === 0 ? 'Free' : formatPence(pence)];
    if (t.occurrenceId && date) {
      const d = dayOf(`${date.occurrence_date}T12:00:00Z`);
      if (d) parts.push(`for ${d}`);
    }
    if (sales === undefined) parts.push(`${t.capacity} ticket${t.capacity === 1 ? '' : 's'}`);
    else parts.push(`${sold.get(t.id) ?? 0} of ${t.capacity} ${t.pricePence === 0 ? 'reserved' : 'sold'}`);
    if (w.label === 'Ended') {
      const closed = t.salesCloseAt ? (opts.shortClosed ? shortDayOf(t.salesCloseAt) : dayOf(t.salesCloseAt)) : null;
      if (closed) parts.push(`sales closed ${closed}`);
    } else {
      const win = saleWindowText(t.salesOpenAt, t.salesCloseAt);
      if (win) parts.push(win);
    }
    if (live) parts.push(`${m?.earlyLeft} left at this price`);
    return { id: t.id, name: t.name, word: w.label, reason: w.reason, line: parts.join(' · ') };
  });
}

export interface PerDateRow { id: string; label: string; word: TicketWord; line: string }

/**
 * Stock per date for ONE series-wide ticket (occurrence_id null): the same capacity applies to every night.
 * `nights` undefined = the summary failed or is loading: no counts, and never Sold out. A night missing from `nights` = 0 sold.
 * Read-only: nothing here writes anything.
 */
export function perDateRows(
  type: Pick<TicketType, 'occurrenceId' | 'status' | 'capacity' | 'pricePence' | 'salesCloseAt'>,
  nights: readonly NightSold[] | undefined,
  dates: readonly ListDate[],
  today: string = londonTodayKey(),
  opts: { now?: number } = {},
): { rows: PerDateRow[]; past: number; capped: boolean } {
  if (type.occurrenceId) return { rows: [], past: 0, capped: false };
  const now = opts.now ?? Date.now();
  const sold = new Map((nights ?? []).map((n) => [n.occurrenceId, n.ticketsSold]));
  const closed = type.status === 'closed' || (!!type.salesCloseAt && Date.parse(type.salesCloseAt) < now);
  const notOn = type.status === 'draft' || type.status === 'paused';
  const unknownStatus = !['draft', 'paused', 'on_sale', 'sold_out', 'closed'].includes(type.status);
  const verb = type.pricePence === 0 ? 'reserved' : 'sold';
  const rows = upcomingOf(dates, today).map((d): PerDateRow => {
    const label = fullDate(d.occurrence_date, today);
    if (d.lifecycle_status === 'cancelled') return { id: d.id, label, word: 'Ended', line: 'This date is cancelled' };
    const n = sold.get(d.id) ?? 0;
    const known = nights !== undefined;
    let word: TicketWord;
    if (closed || unknownStatus) word = 'Ended';
    else if (notOn) word = 'Not on sale';
    else if (known && n >= type.capacity) word = 'Sold out';
    else word = 'On sale';
    let line = 'Sales count not available right now.';
    if (known) line = n >= type.capacity ? `${n} of ${type.capacity} ${verb}` : `${n} of ${type.capacity} ${verb} \u00b7 ${type.capacity - n} left`;
    return { id: d.id, label, word, line };
  });
  return { rows, past: dates.length - rows.length, capped: dates.length >= 100 };
}
