// The email box on a card door (class invite, teacher claim, ambassador link, door invite): the page keeps its own
// information and this goes where its create / sign-in buttons are. Only shown with flags.signinDoors on.
// The page passes the return address its buttons send today, and keeps this mounted from onChecking(true) until
// onChecking(false): between the two there is a session, and the box is still leaving through /auth/callback.
import { Suspense } from 'react';
import type { SignInDoorProps } from '@/components/auth/SignInDoor';
import { lazyWithRetry } from '@/lib/lazyWithRetry';

const SignInDoor = lazyWithRetry(() => import('@/components/auth/SignInDoor'));

/** What /auth?mode=signup stores for a new account when no other role is named. */
const DANCER: SignInDoorProps['signUpRole'] = { role: 'dancer', roles: ['dancer'] };

type Props = Pick<SignInDoorProps, 'surface' | 'door' | 'signUpRole'> & Required<Pick<SignInDoorProps, 'mode' | 'onChecking'>> & { returnTo: string };

export function CardSignInDoor({ signUpRole = DANCER, ...door }: Props) {
  return (
    <Suspense fallback={<div className="h-[260px] rounded-[20px] bg-[#f3ecdc]" aria-busy="true" />}>
      <SignInDoor place="inline" title="Enter your email" signUpRole={signUpRole} {...door} />
    </Suspense>
  );
}
