// Poster sign-in (flags.dancerSignupPoster): the email screen's heading and line, chosen by where the
// sign-in returns to. A signed-out visit to the Tickets tab or to the sign-up steps lands on /auth with
// that returnTo (AuthGuard); the mockups (Ticket-signed-out, Signed-out) name it for that person.
import { DANCER_TICKETS, DANCER_WELCOME } from '@/modules/dancer-app/shell/routes';

export type PosterSigninIntro = { title: string; sub: string };

const DEFAULT_INTRO: PosterSigninIntro = { title: 'Enter your email', sub: 'No password. We email you an 8-digit code and a sign-in link.' };

const pathOf = (returnTo: string | null | undefined) => (returnTo ?? '').split(/[?#]/)[0];
const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`);

export function posterSigninIntro(returnTo: string | null | undefined, mode: 'signin' | 'signup'): PosterSigninIntro {
  if (mode !== 'signin') return DEFAULT_INTRO;
  const path = pathOf(returnTo);
  if (under(path, DANCER_TICKETS)) return { title: 'Your tickets', sub: 'Sign in with the email you bought with.' };
  if (under(path, DANCER_WELCOME)) return { title: 'Sign in again', sub: 'Your saved answers are safe.' };
  return DEFAULT_INTRO;
}
