import type { EventPageSnapshot } from './types';

/**
 * Does the plain event page have no night to announce? The server then answers with the last PAST night, which must not be
 * the headline, the share date or Google's date. Only a live repeating event (`has_coming_date` is sent for no other);
 * a link to one night (`askedNight`) still shows that night, and so does a cancelled night still to come.
 */
export const hasNoComingDate = (p: {
  hasComingDate: unknown;
  lifecycleStatus: unknown;
  askedNight: string | null | undefined;
  /** The night the server picked is over; null = it picked none. */
  pickedIsPast: boolean | null;
}): boolean => p.lifecycleStatus === 'live' && p.hasComingDate === false && !p.askedNight && p.pickedIsPast !== false;

/** The snapshot as the page may show it: with no coming date and no night asked for, no night at all. */
export function forAskedNight(snap: EventPageSnapshot | null, askedNight: string | null | undefined): EventPageSnapshot | null {
  if (!snap) return snap;
  const picked = snap.occurrenceEffective;
  const none = hasNoComingDate({
    hasComingDate: snap.hasComingDate, lifecycleStatus: snap.event.lifecycleStatus, askedNight, pickedIsPast: picked ? picked.isPast : null,
  });
  return none ? { ...snap, noDate: true, occurrenceId: null, occurrenceEffective: null, event: { ...snap.event, date: null } } : snap;
}
