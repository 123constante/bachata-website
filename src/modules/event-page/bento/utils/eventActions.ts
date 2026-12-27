import { recordEventLinkClick } from '@/lib/eventLinkClicks';
import { toast } from '@/hooks/use-toast';
import { shareLink } from '@/modules/person-page/frame/share';
import type { EventPageModel } from '@/modules/event-page/types';

type Loc = EventPageModel['location'];

/**
 * Resolve a maps target for the venue, for the "Get directions" CTA.
 *
 * Prefers the venue's stored Google Maps link (set in admin); otherwise builds
 * a Google Maps directions URL from the address parts. Returns null when there
 * is nothing to navigate to, so the caller can hide the button entirely.
 */
export function buildDirectionsUrl(location: Loc): string | null {
  const stored = location.googleMapsLink?.trim();
  if (stored) return stored;

  const query = [location.venueName, location.address, location.postcode, location.cityName]
    .filter((s): s is string => Boolean(s && s.trim()))
    .join(', ');
  if (!query) return null;

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
}

type ShareArgs = {
  eventId: string | null;
  title: string;
  subtitle: string | null;
  /** The night on screen: the shared link opens this date, not whichever is next by then (B31). */
  night?: string | null;
  /** Telemetry source prefix, e.g. 'bento_action_bar'. */
  source: string;
};

/**
 * This page's address, opening `night` when one is given. '' = the link names no night (a paused
 * series); null / not passed = not known yet, so the address is kept as it is.
 */
export function nightUrl(night?: string | null): string {
  const link = new URL(window.location.href);
  if (night) link.searchParams.set('occurrenceId', night);
  else if (night === '') link.searchParams.delete('occurrenceId');
  return link.toString();
}

/**
 * Share the current event URL. Native share sheet first, then clipboard copy,
 * then a WhatsApp deep-link fallback.
 */
export async function shareEvent({ eventId, title, subtitle, night, source }: ShareArgs): Promise<void> {
  const url = nightUrl(night);
  const text = [title, subtitle, url].filter(Boolean).join('\n');

  const outcome = await shareLink(title, url, subtitle ?? undefined);
  // The person closed the share sheet: copy nothing, say nothing, count nothing.
  if (outcome === 'closed') return;
  if (outcome === 'shared') {
    recordEventLinkClick({ eventId, linkType: 'share', targetUrl: url, source: `${source}:web_share` });
    return;
  }
  if (outcome === 'copied') {
    toast({ title: 'Link copied to clipboard' });
    recordEventLinkClick({ eventId, linkType: 'share', targetUrl: url, source: `${source}:clipboard` });
    return;
  }

  const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  recordEventLinkClick({ eventId, linkType: 'whatsapp', targetUrl: waUrl, source: `${source}:share_fallback` });
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}
