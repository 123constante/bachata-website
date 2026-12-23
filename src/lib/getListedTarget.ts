import { ADD_EVENTS_PATH } from '@/lib/accountRouting';
import { WHATSAPP_GET_LISTED_URL } from '@/lib/contactLinks';
import { flags } from '@/lib/featureFlags';

/**
 * Where "Get listed" / "Join" sends an organiser. Sign-in, the organiser area and onboarding go
 * live together, so with organiserSelfServe OFF nothing may link to /auth or /account/new: the
 * WhatsApp listing link the other CTAs already use is the working route.
 * With the organiser front door on (flags.organiserDoor) every one of them opens the door instead.
 */
export function getListedTarget(selfServe: boolean): { external: boolean; href: string } {
  if (flags.organiserDoor) return { external: false, href: ADD_EVENTS_PATH };
  return selfServe
    ? { external: false, href: '/account/new' }
    : { external: true, href: WHATSAPP_GET_LISTED_URL };
}
