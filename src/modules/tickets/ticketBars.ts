import { availability, type PublicTicketType } from './ticketCheckoutModel';

/** Quiet bottom bar for a night nobody can buy for (mockups-7 section 1). Pure. */
export interface QuietBar { title: string; sub: string; button: string }

export function quietBar(list: readonly PublicTicketType[], now: Date, opts?: { door?: boolean; soldOutDoor?: boolean }): QuietBar | null {
  const kinds = list.map((t) => availability(t, now).kind);
  if (kinds.includes('buyable')) return null;
  if (kinds.length === 0) {
    return { title: 'Tickets unavailable', sub: 'Check back later or contact the organiser.', button: 'Unavailable' };
  }
  // A per-night type with no night on screen: the next step is a night, not a wait.
  if (kinds.includes('needs_night')) {
    return { title: 'Choose a night', sub: 'Pick a date to buy tickets for that night.', button: 'Choose a night' };
  }
  if (kinds.includes('not_yet')) {
    return { title: 'Tickets not on sale yet', sub: 'Check the ticket rows for the opening time.', button: 'Not yet' };
  }
  if (kinds.every((k) => k === 'sold_out')) {
    // Pay at the door is ticked: sold out ONLINE only (flag waysInV2 decides at the call site).
    if (opts?.soldOutDoor ?? opts?.door) return { title: 'Sold out online', sub: 'Pay at the door.', button: 'Sold out online' };
    return { title: 'Sold out', sub: 'Every ticket for this night has gone.', button: 'Sold out' };
  }
  // Closed by date. Never the bare word "Closed": dancers read it as "event off" (owner 2026-12-18).
  // Door follows the night's own door setting; no button, the event page keeps Directions.
  if (opts?.door) return { title: 'Tickets available at the door', sub: 'Online tickets have closed', button: '' };
  return { title: 'Online sales closed', sub: 'Ticket sales for this night have ended.', button: '' };
}

/** Sticky-bar word for a closed night (the bar has one line). Same door rule as quietBar. */
export function closedWord(door: boolean): string {
  return door ? 'Tickets available at the door' : 'Online sales closed';
}

/** Summary line under the total on the amber bar, e.g. "2 × Early bird". */
export function barSummary(qty: number, name: string, free: boolean): string {
  return free && qty === 1 ? '1 ticket' : `${qty} × ${name}`;
}
