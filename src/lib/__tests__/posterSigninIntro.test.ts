import { describe, expect, it } from 'vitest';
import { posterSigninIntro } from '@/lib/posterSigninIntro';

const DEFAULT = { title: 'Enter your email', sub: 'No password. We email you an 8-digit code and a sign-in link.' };
const TICKETS = { title: 'Your tickets', sub: 'Sign in with the email you bought with.' };
const AGAIN = { title: 'Sign in again', sub: 'Your saved answers are safe.' };

describe('posterSigninIntro', () => {
  it.each([
    [null, 'signin', DEFAULT],
    [undefined, 'signin', DEFAULT],
    ['/', 'signin', DEFAULT],
    ['/app/home', 'signin', DEFAULT],
    ['/app/tickets', 'signin', TICKETS],
    ['/app/tickets?o=a1000000-0000-4000-8000-000000000001', 'signin', TICKETS],
    ['/app/tickets#x', 'signin', TICKETS],
    ['/app/ticketsx', 'signin', DEFAULT],
    ['/app/welcome', 'signin', AGAIN],
    ['/app/welcome?step=bio', 'signin', AGAIN],
    ['/app/welcomeback', 'signin', DEFAULT],
    ['/app/tickets', 'signup', DEFAULT],
    ['/app/welcome', 'signup', DEFAULT],
  ] as const)('%s (%s)', (returnTo, mode, want) => {
    expect(posterSigninIntro(returnTo, mode)).toEqual(want);
  });
});
