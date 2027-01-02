// What an invite, a class invite and a claim link share: the email step and every way such a link can end. Props only.
import type { ComponentProps, ReactNode } from 'react';
import { CardSignInDoor } from '@/components/auth/CardSignInDoor';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { flags } from '@/lib/featureFlags';
import { useIsSetupScreen } from '@/lib/focusMode';
import { USED_SIGNED_OUT } from '@/modules/organiser/shared/singleUseLink';
import { MessageUs } from './JoinScreens';
import { JoinGo, JoinQuiet, JoinWait, TeachJoinShell, Tick, useGoBack } from './TeachJoinShell';

const help = <MessageUs href={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} />;
const CALENDAR = <JoinGo to="/">Go to Bachata Calendar</JoinGo>;

/** testId = the page it belongs to. */
export const InvitePage = ({ testId, children }: { testId?: string; children: ReactNode }) => <main className={`tj-page ${useIsSetupScreen() ? 'tj-under-one' : 'tj-under'}`} data-testid={testId}>{children}</main>;

/** After the tap. busy = their code is being checked: no way back now. */
export const InviteEmail = ({ authHref, busy, onBack, ...door }: Omit<ComponentProps<typeof CardSignInDoor>, 'mode'> & { authHref: (mode: 'signup' | 'signin') => string; busy: boolean; onBack: () => void }) => (flags.signinDoors ? (
  <TeachJoinShell bar="Your email" onBack={busy ? undefined : onBack}><CardSignInDoor mode="signup" {...door} /></TeachJoinShell>
) : (
  <TeachJoinShell
    bar="Your email" onBack={onBack} big="Are you new here?" line="We send you a code. No password."
    foot={<><JoinGo to={authHref('signup')}>Create account</JoinGo><JoinQuiet to={authHref('signin')}>I already have an account</JoinQuiet></>}
  />
));

export const InviteWait = () => <TeachJoinShell><JoinWait /></TeachJoinShell>;
export const InviteBroke = ({ onAgain }: { onAgain: () => void }) => (
  <TeachJoinShell onBack={useGoBack()} big="Something went wrong" line="Check your signal and try again." foot={<><JoinGo onClick={onAgain}>Try again</JoinGo>{help}</>} />
);
/** line = who can send a new one. help = a way to reach us, when the sender is us. */
export const LinkDead = ({ line, help: more }: { line: string; help?: ReactNode }) => <TeachJoinShell bar="Link not working" big={<>This link doesn&rsquo;t work any more</>} line={line} foot={<>{CALENDAR}{more}</>} />;
export const LinkUsed = ({ signIn }: { signIn: string }) => (
  <TeachJoinShell bar="Link used" big={USED_SIGNED_OUT.title} line={USED_SIGNED_OUT.body} foot={<><JoinGo to={signIn}>{USED_SIGNED_OUT.button}</JoinGo>{help}</>} />
);
export const AlreadyClaimed = () => <TeachJoinShell bar="Claimed" big="Already claimed" line="This profile already has an owner." foot={<>{CALENDAR}{help}</>} />;
export const HasProfile = () => <TeachJoinShell bar="Already linked" big="Your account already has a profile." line="Ask the person who sent the link." foot={<>{CALENDAR}{help}</>} />;
export const TooManyTries = () => <TeachJoinShell bar="Too many tries" big="Too many tries." line="Try again in an hour." foot={<JoinGo to="/">Done</JoinGo>} />;
/** It worked: one way on. */
export const InviteDone = ({ bar, big, line }: { bar?: string; big: ReactNode; line: ReactNode }) => <TeachJoinShell bar={bar} icon={<Tick />} big={big} line={line} foot={<JoinGo to="/account/t">Continue</JoinGo>} />;
