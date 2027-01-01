// Made-up data for the join and claim cases. Nothing is sent anywhere.
import { useState } from 'react';
import { HomePopup, EmailCode, FindYourself, IsThisYou, TeachList, TeachName, ToldUs, UndoClaim, type Found } from '@/modules/teacher-way-in/views/Journey';
import { PrivateYesNo } from '@/modules/teacher-way-in/views/PrivateLessons';
import { PosterCity, PosterPhoto } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { ALSO_CALLED, styleGroups } from '@/modules/areas/shared/teachingStyles';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import '@/modules/teacher-way-in/teachWayIn.css';
import { ClassDetails, JoinMessage } from './screens/JoinEnd';
import face from './face.jpg';

export const JOIN_CASES: [string, string][] = [
  ['j-popup', 'Join: popup on home'], ['j-find', 'Join: find yourself'], ['j-results', 'Join: names found'], ['j-noresult', 'Join: name not found'],
  ['j-nonet', 'Join: no signal'], ['j-confirm', 'Join: is this you?'], ['j-taken', 'Join: someone has the page'], ['j-tell', 'Join: tell us'],
  ['j-sent', 'Join: message sent'], ['j-email', 'Join: email'], ['j-code', 'Join: code'], ['j-badcode', 'Join: wrong code'], ['j-myname', 'Join: your name'],
  ['j-city', 'Join: city'], ['j-styles', 'Join: styles'], ['j-noteach', 'Join: does not teach'], ['j-face', 'Join: face photo'],
  ['j-private', 'Join: private lessons'], ['j-done', 'Join: you are in'], ['j-off', 'Join: switched off'], ['j-gate', 'Join: one question first'],
  ['c-invite', 'Invite: signed in'], ['c-inviteout', 'Invite: signed out'], ['c-yours', 'Invite: it is yours'], ['c-told', 'Invite: thanks'],
  ['c-class', 'Class: hello'], ['c-levels', 'Class: levels'], ['c-onclass', 'Class: on the class'], ['c-admin', 'Admin link: is this you?'],
  ['c-dead', 'Link: not working'], ['c-used', 'Link: already used'], ['c-claimed', 'Link: already claimed'], ['c-has', 'Link: account has a profile'],
  ['c-many', 'Link: too many tries'], ['c-broke', 'Link: something went wrong'], ['c-refused', 'Link: could not do it'], ['c-nodancer', 'Dancer profile first'],
  ['c-undo', 'Admin: undo claim'], ['c-undone', 'Admin: undone'],
];

const MARIA: Found = { id: '1', name: 'Maria Example', city: 'London', photo: face };
const ROWS: Found[] = [MARIA, { id: '2', name: 'Maria Sample with a very long surname', city: 'Bristol' }];
const noop = () => {};

const toggle = (all: string[], v: string) => (all.includes(v) ? all.filter((x) => x !== v) : [...all, v]);

export function Join({ at, go }: { at: string; go: (k: string) => void }) {
  const [text, setText] = useState(at === 'j-results' ? 'Maria' : at === 'j-noresult' ? 'Zed' : at === 'j-nonet' ? 'Maria' : at === 'j-myname' ? 'Maria' : '');
  const [picked, setPicked] = useState<string[]>([]);
  const [surname, setSurname] = useState('');
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const home = () => go('classes');
  const msg = { label: 'Message us', onClick: noop };
  const ok = (to: string, label = 'Continue') => ({ label, onClick: () => go(to) });
  const me = { name: 'Maria', photo: face };
  const end = (title: string, line: React.ReactNode, button: string, to: string) => <JoinMessage title={title} line={line} go={ok(to, button)} />;
  const poster = (children: React.ReactNode) => <div className="dancer-app" data-look="poster"><PosterFrame onBack={() => go('j-myname')}>{children}</PosterFrame></div>;

  switch (at) {
    case 'j-popup': return <div style={{ position: 'relative', minHeight: 700, background: '#0e0c12' }}><p style={{ color: '#f1f4fa', textAlign: 'center', padding: 40 }}>Your home page shows here, behind the popup.</p><HomePopup onJoin={() => go('j-email')} onTeach={() => go('j-find')} onClose={home} /></div>;
    case 'j-find': case 'j-results': case 'j-noresult': case 'j-nonet':
      return <FindYourself query={text} onQuery={setText} rows={at === 'j-results' ? ROWS : []} state={at === 'j-nonet' ? 'failed' : 'ok'} onPick={() => go('j-confirm')} onNotListed={() => go('j-email')} onRetry={() => go('j-results')} onBack={() => go('j-popup')} />;
    case 'j-confirm': case 'j-taken':
      return <IsThisYou teacher={MARIA} taken={at === 'j-taken'} onYes={() => go('j-email')} onNo={() => go('j-results')} onTell={() => go('j-tell')} />;
    case 'j-tell': case 'j-sent':
      return <ToldUs sent={at === 'j-sent'} words={text} onWords={setText} onSend={() => go('j-sent')} onBack={() => go(at === 'j-sent' ? 'classes' : 'j-taken')} />;
    case 'j-email': case 'j-code': case 'j-badcode':
      return <EmailCode sent={at !== 'j-email'} email={at === 'j-email' ? text : 'maria@example.com'} onEmail={setText} code={text} onCode={setText} error={at === 'j-badcode' ? 'That code did not work. Check it and try again.' : undefined} onSend={() => go('j-code')} onCheck={() => go('j-myname')} onBack={() => go(at === 'j-email' ? 'j-confirm' : 'j-email')} />;
    case 'j-myname': return <TeachName value={text} onChange={setText} onNext={() => go('j-city')} onBack={() => go('j-code')} />;
    case 'j-city': return poster(<PosterCity profile={{ based_city_id: null, city_name: null } as never} onSubmit={() => go('j-styles')} />);
    case 'j-styles': return <TeachList title="What do you teach?" line="Tick everything you teach." options={[]} groups={styleGroups(picked)} also={ALSO_CALLED} picked={picked} onToggle={(v) => setPicked((p) => toggle(p, v))} onNext={() => go('j-face')} onSkip={() => go('j-face')} onBack={() => go('j-city')} />;
    case 'j-noteach': return end('No problem', 'We have not made a teacher area. Your dancer area stays as it is.', 'Go to my dancer area', 'classes');
    case 'j-face': return poster(<PosterPhoto photoUrl={null} send={async () => {}} onSignIn={noop} onStage={noop} onContinue={() => go('j-private')} />);
    case 'j-private': return <PrivateYesNo answer={answer} onAnswer={setAnswer} onNext={() => go('j-done')} onSkip={() => go('j-done')} onBack={() => go('j-face')} />;
    case 'j-done': return <JoinMessage title={'You\u2019re in'} line="Your page is live." face={me} go={ok('classes')} />;
    case 'j-off': return <JoinMessage title="Not saved" line="Your teacher page is switched off, so this was not saved. Message us and we will help." go={msg} quiet={{ label: 'Done', onClick: home }} />;
    case 'j-gate': return end('One question first', 'Answer one question, then your teacher area opens. You come straight back.', 'Answer it', 'j-styles');
    case 'c-invite': case 'c-inviteout':
      return <JoinMessage title="Hi Maria" line={<>You&rsquo;re teaching at Example Social on Fri 8 Jan. This is your teacher profile on Bachata Calendar.</>} face={me}
        go={ok('c-yours', at === 'c-invite' ? 'Claim my profile' : 'Create an account to claim it')} quiet={{ label: 'I already have an account', onClick: () => go('c-yours') }}
        note={at === 'c-invite' ? 'Use the email the organiser has for you, so we can match you.' : 'Use the email or Instagram the organiser has for you, so we can match you.'} />;
    case 'c-yours': return <JoinMessage title={'It\u2019s yours'} line="Your teacher profile is now on your account." face={me} go={ok('classes')} />;
    case 'c-told': return end('Thanks', <>We&rsquo;ll check it&rsquo;s you and link it within a day.</>, 'Done', 'classes');
    case 'c-class':
      return <JoinMessage title="Hi Maria" line={<>You&rsquo;re teaching Example Class at Example Social on Wed 13 Jan and the weeks after.</>} face={me}
        go={ok('c-levels', 'Show me on the class')} quiet={{ label: 'I already have an account', onClick: () => go('c-levels') }} />;
    case 'c-levels': return <ClassDetails className="Example Class, Wednesdays." names={{ first: text || 'Maria', surname, onFirst: setText, onSurname: setSurname }} levels={picked} onLevel={(v) => setPicked((p) => toggle(p, v))} busy={false} error={null} onSave={() => go('c-onclass')} onBack={() => go('c-class')} />;
    case 'c-onclass': return <JoinMessage title={'You\u2019re on the class'} line="Example Class at Example Social, from Wed 13 Jan." face={me} go={ok('classes')} />;
    case 'c-admin':
      return <JoinMessage title="Is this you?" line="Add your email. We send you a code. This link works once." face={{ ...me, detail: <><b style={{ display: 'block', fontSize: 22 }}>Maria Example</b><span>Teacher &middot; DJ &middot; Dancer &middot; London</span></> }}
        go={ok('j-email', 'This is me')} quiet={{ label: 'I already have an account \u00b7 Sign in', onClick: () => go('j-email') }} />;
    case 'c-dead': return end('This link doesn\u2019t work any more', 'Ask the organiser to send you a new one.', 'Go to Bachata Calendar', 'classes');
    case 'c-used': return end('This link was already used', 'Already set this up? Sign in. If that was not you, ask for a new one.', 'Sign in', 'j-email');
    case 'c-claimed': return end('Already claimed', 'This profile already has an owner.', 'Go to Bachata Calendar', 'classes');
    case 'c-has': return <JoinMessage title="Your account already has a profile" line="Ask the person who sent the link." go={ok('classes', 'Go to Bachata Calendar')} quiet={msg} />;
    case 'c-many': return end('Too many tries', 'Try again in an hour.', 'Done', 'classes');
    case 'c-broke': return <JoinMessage title="Something went wrong" line="Check your signal and try again." go={ok('c-invite', 'Try again')} quiet={msg} />;
    case 'c-refused': return <JoinMessage title="We could not do that" line="This page is already linked to another account." go={msg} quiet={{ label: 'Back to the calendar', onClick: home }} />;
    case 'c-nodancer': return <JoinMessage title="Your dancer profile comes first" line="Your teacher and DJ details sit on your dancer profile. Finish it, then come back to add them." go={ok('classes', 'Finish your dancer profile')} quiet={msg} />;
    case 'c-undo': case 'c-undone': return <UndoClaim teacher={MARIA} email="maria@example.com" state={at === 'c-undo' ? 'ask' : 'done'} onUndo={() => go('c-undone')} />;
    default: return null;
  }
}
