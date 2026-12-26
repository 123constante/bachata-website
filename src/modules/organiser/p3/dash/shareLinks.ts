/**
 * Share helpers for the organiser dashboard. Pure builders (testable) plus one runner.
 * Links are the real public routes: /organisers/:id and /event/:ref (publicEventRef, never a series id).
 */
import { normalise } from '../../../../lib/refCode';
import { shareLink } from '../../../person-page/frame/share';

export const pageLinkOf = (origin: string, pageId: string): string => `${origin}/organisers/${encodeURIComponent(pageId)}`;

/** null when the row has no safe public ref: the night's Share is then disabled with a reason. */
export const nightLinkOf = (origin: string, publicEventRef: string): string | null =>
  publicEventRef ? `${origin}/event/${encodeURIComponent(publicEventRef)}` : null;

export const captionOf = (name: string, when: string, link: string): string => `${name}, ${when}.\nDetails and who's going: ${link}`;

export const whatsappHref = (text: string): string => `https://wa.me/?text=${encodeURIComponent(text)}`;

export type ShareOutcome = 'shared' | 'copied' | 'closed' | 'whatsapp';

/** Native share sheet, then clipboard, then WhatsApp deep link (same order as the event page). */
export async function shareText(title: string, text: string, url: string): Promise<ShareOutcome> {
  const outcome = await shareLink(title, url, text);
  if (outcome !== 'failed') return outcome;
  window.open(whatsappHref(`${text}\n${url}`), '_blank', 'noopener,noreferrer');
  return 'whatsapp';
}

/** Adds ?ref=<code> (replacing any ref, keeping other query). Plain url unless the code is valid and not disabled. */
export function withRefCode(url: string, code: string | null | undefined, disabled: boolean | undefined): string {
  const ok = disabled ? null : normalise(code);
  if (!ok) return url;
  const hash = url.indexOf('#');
  const base = hash >= 0 ? url.slice(0, hash) : url;
  const frag = hash >= 0 ? url.slice(hash) : '';
  const q = base.indexOf('?');
  const sp = new URLSearchParams(q >= 0 ? base.slice(q + 1) : '');
  sp.set('ref', ok);
  return `${q >= 0 ? base.slice(0, q) : base}?${sp.toString()}${frag}`;
}
