/** Said beside every button that sends a link only one person can use (team, class and teacher invites). */
export const ONE_PERSON_LINK = 'This link works for one person.';

/** A used link opened signed out: it may be their own, and nobody is told whose it is. */
export const USED_SIGNED_OUT = {
  title: 'This link was already used',
  body: 'Already set this up? Sign in. If that was not you, ask for a new one.',
  button: 'Sign in',
} as const;

/**
 * What a single-use link shows, by its status and who is looking.
 *   sign_in     used, signed out: offer sign-in with the way back to this link
 *   check_owner used, signed in: the server says whether it was theirs
 */
export function linkState(status: string, signedIn: boolean): 'open' | 'sign_in' | 'check_owner' | 'dead' {
  if (status === 'open') return 'open';
  if (status === 'used' || status === 'claimed') return signedIn ? 'check_owner' : 'sign_in';
  return 'dead';
}
