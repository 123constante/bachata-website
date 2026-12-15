import { flags } from '@/lib/featureFlags';

/** Reserved subdomain labels (never events). ONE client copy; the server copy is app/lib/eventSubdomain.ts (a test asserts equal). */
export const EVENT_SUBDOMAIN_RESERVED_LABELS: readonly string[] = [
  'www', 'api', 'admin', 'app', 'mail', 'cdn', 'static', 'assets', 'status', 'blog', 'docs',
];

const EVENT_SUBDOMAIN_DOMAIN = 'bachatacalendar.co.uk';
const SUBDOMAIN_LABEL_RE = /^[a-z0-9]+$/;

/**
 * URL for an event-detail page.
 *
 * Flag `eventSubdomainLinks` ON and a clean slug (`[a-z0-9]+`, not reserved) ->
 * `https://<slug>.bachatacalendar.co.uk/`. Otherwise (and always with the flag
 * OFF) the internal `/event/<slug-or-id>` path; falls back to the event UUID so
 * this is deploy-order-safe. `occurrenceId` is appended as `?occurrenceId=` so
 * the correct occurrence opens; the bot middleware canonicalises the slug URL.
 */
export function eventHref(
  event: { slug?: string | null; event_id: string },
  occurrenceId?: string | null,
): string {
  const slug = event.slug;
  const base =
    flags.eventSubdomainLinks &&
    slug &&
    SUBDOMAIN_LABEL_RE.test(slug) &&
    !EVENT_SUBDOMAIN_RESERVED_LABELS.includes(slug)
      ? `https://${slug}.${EVENT_SUBDOMAIN_DOMAIN}/`
      : `/event/${slug || event.event_id}`;
  return occurrenceId ? `${base}?occurrenceId=${occurrenceId}` : base;
}

/**
 * The address of the event page the visitor is ON: what the route loader's
 * canonical says (app/routes/event.tsx). Loader gave a usable subdomain label ->
 * the bare `https://<label>.bachatacalendar.co.uk` (same string as the server's
 * eventSubdomainOrigin); otherwise `<origin>/<prefix>/<slug-or-id>`. Pure: no
 * window.location, so server and hydration produce the identical string.
 */
export function eventPageUrl(input: {
  origin: string;
  subdomainLabel?: string | null;
  slug?: string | null;
  id?: string | null;
  prefix?: 'event' | 'festival';
}): string {
  const label = input.subdomainLabel;
  if (label && SUBDOMAIN_LABEL_RE.test(label) && !EVENT_SUBDOMAIN_RESERVED_LABELS.includes(label)) {
    return `https://${label}.${EVENT_SUBDOMAIN_DOMAIN}`;
  }
  return `${input.origin}/${input.prefix ?? 'event'}/${input.slug ?? input.id}`;
}

/**
 * Absolute form of eventHref() for JSON-LD. With the subdomain flag ON the href
 * is already absolute (`https://<slug>.bachatacalendar.co.uk/`), so prefixing the
 * site origin would give `https://www...https://<slug>...` (seen live 2026-12-10).
 */
export function absoluteEventHref(
  origin: string,
  event: { slug?: string | null; event_id: string },
  occurrenceId?: string | null,
): string {
  const href = eventHref(event, occurrenceId);
  return /^https?:\/\//.test(href) ? href : `${origin}${href}`;
}
