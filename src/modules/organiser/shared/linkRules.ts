// ONE rule per link field the organiser screens take (ticket link, video
// links, the profile's Instagram, website and Facebook). The sheet that edits a
// link shows the problem inline and disables its Done with it; the Save that
// sends the link checks the SAME function, so a link the sheet accepts is never
// refused at Save and the other way round. Pure (no client import).
//
// The rules mirror the server, read with pg_get_functiondef (SELECT only) on
// 2026-10-08:
//  - _owner_public_url_ok_p5: blank, or after btrim an absolute http(s) URL with
//    no whitespace or control character, at most 2048 characters.
//  - _owner_instagram_url_ok_p5: that rule AND an instagram.com host with a path;
//    organiser_profile_update_p5_v1 also takes a bare handle ^@?[A-Za-z0-9._]{1,30}$.
//  - facebook in socials: a page name ^@?[A-Za-z0-9._-]{1,50}$ or a public URL.
//  - the group chat link (apply_aggregate_write_p5 owner arm, series.set_group_chat;
//    read 2026-10-27): the public rule AND, on btrim, case-insensitive
//    ^https://[a-z0-9-]+(\.[a-z0-9-]+)+(:[0-9]{1,5})?([/?#]|$) -- a dotted host,
//    no userinfo, no trailing dot, no IP literal (PR #1082 r3 #4).
// The profile save normalises the value first (withNormalizedProtocol), so the
// check runs on what is actually sent.

import { withNormalizedProtocol } from '@/lib/organiserProfileUpdate';

export type LinkKind = 'ticket' | 'video' | 'instagram' | 'website' | 'facebook' | 'chat';

const MAX_URL = 2048;
// eslint-disable-next-line no-control-regex
const PUBLIC_URL = /^https?:\/\/[^\s\u0000-\u001f\u007f]+$/i;
const INSTAGRAM_URL = /^https?:\/\/(www[.])?instagram[.]com\/\S*$/i;
const INSTAGRAM_HANDLE = /^@?[A-Za-z0-9._]{1,30}$/;
const FACEBOOK_NAME = /^@?[A-Za-z0-9._-]{1,50}$/;
const CHAT_URL = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:[0-9]{1,5})?([/?#]|$)/i;

/** The server's public-link rule (_owner_public_url_ok_p5); blank passes. */
const publicUrlOk = (value: string) => {
  const v = value.trim();
  return v === '' || (v.length <= MAX_URL && PUBLIC_URL.test(v));
};

/**
 * True when the public page can build a link from this value: the same test as
 * safeExternalHref in src/lib/url.ts (the ticket button's reader), copied here on
 * purpose. Importing that module made rollup hoist it into a new shared chunk and
 * put one more first-load request on /event/:id (bundle-budget chunk ratchet).
 * linkRules.renders.matrix.test.ts pins the two together over a whole table.
 * The server rule is looser: it accepts https://example.com:99999.
 */
export const linkRenders = (value: string) => {
  const v = value.trim();
  if (!v) return false;
  try {
    const { protocol } = new URL(/^(https?:|[a-z][a-z0-9+.-]*:\/\/)/i.test(v) ? v : `https://${v}`);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

export const LINK_PROBLEM: Record<LinkKind, string> = {
  ticket: 'Enter the ticket link as a full address starting with https://',
  video: 'Enter the video as a full address starting with https://',
  instagram: 'Enter your Instagram handle, like @ritmoleeds, or a link to your instagram.com page.',
  website: 'Enter your website as an address, like ritmo.example or https://ritmo.example',
  facebook: 'Enter your Facebook page name or a full https:// link.',
  chat: 'Enter the whole group chat link, like https://chat.whatsapp.com/ and the code after it.',
};

/** What is wrong with one link, in plain words; null when it can be saved. A blank link is fine (it clears). */
export function linkProblem(kind: LinkKind, value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  let ok: boolean;
  switch (kind) {
    case 'ticket':
    case 'video':
      ok = publicUrlOk(v) && linkRenders(v);
      break;
    case 'instagram': {
      const sent = withNormalizedProtocol(v, 'instagram.com');
      ok = INSTAGRAM_HANDLE.test(sent) || (publicUrlOk(sent) && INSTAGRAM_URL.test(sent));
      break;
    }
    case 'website':
      ok = publicUrlOk(withNormalizedProtocol(v));
      break;
    case 'chat':
      ok = publicUrlOk(v) && CHAT_URL.test(v);
      break;
    case 'facebook': {
      const sent = withNormalizedProtocol(v, 'facebook.com');
      ok = FACEBOOK_NAME.test(sent) || publicUrlOk(sent) && /^https?:\/\//i.test(sent);
      break;
    }
  }
  return ok ? null : LINK_PROBLEM[kind];
}

/**
 * What a link field holds once its sheet is closed WITHOUT Done (the X, a tap
 * outside, Escape). Done is off while the link is invalid, so this is the only way
 * out with a bad entry: the typed text is thrown away and the value the field had
 * when the sheet opened comes back (the saved value, unless an earlier valid edit
 * is pending), so no invalid draft sticks, nothing turns dirty and Save stays off.
 * A link the rule accepts (blank included) stays as typed, as before. ONE mapping
 * for every link sheet: the event's ticket and video, the profile's Instagram,
 * website and Facebook.
 */
export function linkOnClose(kind: LinkKind, typed: string, atOpen: string): string {
  return linkProblem(kind, typed) ? atOpen : typed;
}
