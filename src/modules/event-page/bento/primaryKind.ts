export type PrimaryKind = 'buy' | 'choose-night' | 'quiet' | 'pending' | 'ticket-link' | 'directions' | 'none';

/**
 * The single home for "what is the big button" in the event page bottom bar.
 * Order matters: ours first (inSite), then the quiet states, then the probe
 * placeholder, then the organiser's link, then Directions promoted to primary.
 */
export function primaryKind(i: {
  inSite: boolean;
  quiet: boolean;
  quietLabel: string;
  pending: boolean;
  ticketUrl: string | null;
  directionsUrl: string | null;
}): PrimaryKind {
  if (i.inSite) return 'buy';
  if (i.quiet && i.quietLabel === 'Choose a night') return 'choose-night';
  if (i.quiet) return 'quiet';
  if (i.pending) return 'pending';
  if (i.ticketUrl) return 'ticket-link';
  if (i.directionsUrl) return 'directions';
  return 'none';
}
