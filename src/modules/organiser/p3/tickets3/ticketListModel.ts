import { ticketStatusWord, type TicketWord } from '../../tickets/ticketStatus';
import { formatPence, type TicketType, type TypeSales } from '../../tickets/ticketModel';
import type { ManagedType } from '../../tickets/priceSteps';
import { earlyBirdOf } from '../tickets/earlyBird';

/** One card on the new tickets list (ticketing slice 1). Pure: no money beyond the ticket's own price. */
export interface TicketListRow {
  id: string;
  name: string;
  word: TicketWord;
  reason: string;
  /** "£30 · 12 of 50 sold · sales open 31 Dec, close 5 Feb · 5 left at this price" */
  line: string;
}

const DAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' });
const dayOf = (iso: string): string | null => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? DAY.format(new Date(t)) : null;
};

/** "sales open 31 Dec, close 5 Feb" / "sales open 31 Dec" / "sales close 5 Feb" / null. */
export function saleWindowText(openAt: string | null | undefined, closeAt: string | null | undefined): string | null {
  const o = openAt ? dayOf(openAt) : null;
  const c = closeAt ? dayOf(closeAt) : null;
  if (o && c) return `sales open ${o}, close ${c}`;
  if (o) return `sales open ${o}`;
  if (c) return `sales close ${c}`;
  return null;
}

/** An ended event reads every ticket as Ended, whatever the ticket itself says. */
export function ticketListRows(
  types: readonly TicketType[],
  sales: readonly Pick<TypeSales, 'id' | 'ticketsSold'>[] | undefined,
  managed?: readonly ManagedType[],
  opts: { eventEnded?: boolean; earlyFlag?: boolean } = {},
): TicketListRow[] {
  const sold = new Map((sales ?? []).map((s) => [s.id, s.ticketsSold]));
  return types.map((t) => {
    const w = ticketStatusWord(opts.eventEnded ? 'closed' : t.status);
    const parts = [
      t.pricePence === 0 ? 'Free' : formatPence(t.pricePence),
      `${sold.get(t.id) ?? 0} of ${t.capacity} sold`,
    ];
    const win = saleWindowText(t.salesOpenAt, t.salesCloseAt);
    if (win) parts.push(win);
    const eb = earlyBirdOf(managed?.find((m) => m.id === t.id), opts.earlyFlag);
    if (eb && t.status === 'on_sale' && !opts.eventEnded) {
      const left = managed?.find((m) => m.id === t.id)?.earlyLeft;
      parts.push(`${left} left at this price`);
    }
    return { id: t.id, name: t.name, word: w.label, reason: w.reason, line: parts.join(' · ') };
  });
}
