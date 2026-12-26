import { toast } from 'sonner';
import { SITE_ORIGIN } from '@/lib/seo';
import { rolePagePath, type PersonRole } from '../personRoles';

/**
 * The link Share hands out (people arc S5): the canonical URL of the world on screen, the same
 * `<origin>/<role page>/<slug>` the page's own canonical is, so a pasted link previews THAT role
 * and never carries a ?fbclid / #tab / preview host. No slug yet (still resolving): the page's
 * own path, query and hash dropped.
 */
export function shareUrlFor(current: PersonRole, slug: string | null | undefined, here: { pathname: string } | null): string {
  if (slug) return `${SITE_ORIGIN}${rolePagePath(current, slug)}`;
  return here ? `${SITE_ORIGIN}${here.pathname}` : SITE_ORIGIN;
}

/** What a share attempt came to: the sheet took it, the link was copied, the person closed the sheet, or nothing worked. */
export type ShareOutcome = 'shared' | 'copied' | 'closed' | 'failed';

/** navigator.share where there is one, else copy the link; reports the outcome and shows nothing itself. */
export async function shareLink(title: string, url: string, text?: string): Promise<ShareOutcome> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share(text ? { title, text, url } : { title, url });
      return 'shared';
    } catch (err) {
      // The person closed the sheet: nothing to say. Any other failure falls through to copying the link.
      // hunt_w3_b30_fixed: every caller that falls back must stop here, so none copies after a cancel.
      if ((err as { name?: string } | null)?.name === 'AbortError') return 'closed';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** The toast flavour: share, then say "Link copied" or the failure. The URL is worked out on tap only (SSR-safe). */
export async function sharePage(title: string, current: PersonRole, slug: string | null | undefined): Promise<void> {
  const url = shareUrlFor(current, slug, typeof window !== 'undefined' ? window.location : null);
  const outcome = await shareLink(title, url);
  if (outcome === 'copied') toast.success('Link copied');
  else if (outcome === 'failed') toast.error("Couldn't copy the link. Try again.");
}
