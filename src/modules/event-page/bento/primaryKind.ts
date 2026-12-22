export type PrimaryKind = 'buy' | 'choose-night' | 'quiet' | 'pending' | 'ticket-link' | 'pay' | 'directions' | 'none';

/**
 * The single home for "what is the big button" in the event page bottom bar.
 * Order matters: ours first (inSite), then the quiet states, then the probe
 * placeholder, then the organiser's link, then the how-to-pay words (no tap), then
 * Directions promoted to primary.
 */
export function primaryKind(i: {
  inSite: boolean;
  quiet: boolean;
  quietLabel: string;
  pending: boolean;
  ticketUrl: string | null;
  /** How-to-pay bar words; the caller passes null unless the pay bar is allowed. */
  payWords?: string | null;
  directionsUrl: string | null;
}): PrimaryKind {
  if (i.inSite) return 'buy';
  if (i.quiet && i.quietLabel === 'Choose a night') return 'choose-night';
  if (i.quiet) return 'quiet';
  if (i.pending) return 'pending';
  if (i.ticketUrl) return 'ticket-link';
  if (i.payWords) return 'pay';
  if (i.directionsUrl) return 'directions';
  return 'none';
}

/** Night switch: the bar resets to 'pending'; keep the last resolved kind so the quick-row Directions pill does not flicker. */
export function keepResolvedKind(prev: PrimaryKind | null, next: PrimaryKind): PrimaryKind {
  return next === 'pending' && prev !== null ? prev : next;
}
