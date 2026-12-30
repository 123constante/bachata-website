import './stub';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@/index.css';
import '@/modules/dancer-app/theme/dancer.css';
import { DancerAppShell } from '@/modules/dancer-app/shell/DancerAppShell';
import { WinCard, type WinTicketData } from '@/modules/dancer-app/screens/home/WinTicket';
import RaffleDoorView from '@/modules/dancer-app/screens/home/RaffleDoorView';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import { FAKE_USER_ID, CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { PickScreen } from '@/modules/raffle-win/pick/PickScreen';
import { Email, FriendNumber, KeepMeIn, CantComeWithFriend, GateWithFriend, Message, WonWithFriend, FriendDates, FriendOffer, GiveDead, GiveGone, GiveSend, GiveWaiting, type DeadKind } from './screens/GiveScreens';

const WIN: WinTicketData = { id: 'w', occurrenceId: 'o', title: 'Sensual Sundays', seriesName: null, dateLine: 'Sunday 17 January', timeLine: null, posterUrl: null, facts: null, qrToken: 'mockup-token', canGiveBack: true };
const EVENTS = [{ id: '1', name: 'Bachata Thursdays', when: 'Thursday 21 January' }, { id: '2', name: 'Friday Social', when: 'Friday 22 January' }, { id: '3', name: 'Sensual Sundays', when: 'Sunday 31 January' }];
const NIGHTS = [
  { occurrenceId: 'a', title: 'Bachata Thursdays', startLocal: '2027-01-21T19:30:00', venueName: 'Bar Salsa', posterUrl: null, publicEventId: null },
  { occurrenceId: 'b', title: 'Sensual Sundays', startLocal: '2027-01-31T18:00:00', venueName: 'Tropicana', posterUrl: null, publicEventId: null },
];
const FIRST_MSG = "Hi Sam! It's Ricky from Bachata Calendar.\n\nYou entered our raffle and you won a free bachata night.\n\nYou choose BOTH:\n1. Which event\n2. Which day you go\n\nPick within 14 days. The date can be any day in the next 2 months.\n\nYour free pass covers class and party on the day you pick.\n\nChoose yours here:";
const REMIND_MSG = "Hi Sam, your free bachata night is still waiting.\n\nCan't go? Give it to a friend, so it does not go to waste. Open the link and tap \"Give it to a friend\".\n\nIf no night is picked by Friday 8 January, it goes to someone else.\n";
const OLD_MSG = "Hi Maria, your free bachata night is still waiting. Pick your night by Friday 8 January and it's yours:";
const OLD_TAIL = "Can't make it? You can give it to a friend on the same page. After Friday it goes to someone else.";
const NEWWIN = [['msg', 'Win message'], ['gate', 'First screen'], ['won', 'You won'], ['pick', 'Pick a night'], ['remind', 'Day 7 reminder'], ['late', 'Old link, day 14'], ['kept', 'Kept in'], ['email', 'Day 14 email'], ['old', 'Old winners']] as const;
const WINNER = [['card', 'Ticket card'], ['send', 'Send the link'], ['waiting', 'Waiting'], ['gone', 'Friend accepted'], ['failed', 'Link failed']] as const;
const FRIEND = [['friendMsg', 'Message to friend'], ['offer', 'Friend opens link'], ['offerOut', 'Signed out'], ['number', 'Your number'], ['dates', 'Pick a night'], ['done', 'Accepted'], ['used', 'Too late'], ['cancelled', 'Cancelled'], ['expired', 'Ended'], ['has', 'Has one already'], ['none', 'Been to them all'], ['own', 'Own link']] as const;

type Props = { days: number; setDays: (d: number) => void; kase: string; toast: string; go: (k: string) => void; setToast: (t: string) => void };

const Screen = ({ days, setDays, kase, toast, go, setToast }: Props) => {
  const home = () => go('card');
  const card = (waiting: boolean) => (
    // The live card's "I can't come" link opens the next step here.
    <div style={{ display: 'grid', gap: 12 }} onClickCapture={(e) => { if ((e.target as HTMLElement).closest('[data-testid=gt-cant-come]')) { e.preventDefault(); e.stopPropagation(); go('cant'); } }}>
      <WinCard hi="Good evening, Sam" heading="Your free night is in 19 days" wins={[waiting ? { ...WIN, canGiveBack: false } : WIN]} whenLines={[]} showSeries onDoor={() => go('door')} onShare={() => setToast('Link to Bachata Calendar copied')} />
      {waiting && <GiveWaiting onAgain={() => go('send')} onCancel={() => { go('card'); setToast('Cancelled. Your night is still yours.'); }} />}
      {toast && <div role="status" style={{ fontSize: 14, fontWeight: 600 }}>{toast}</div>}
    </div>
  );
  if (kase === 'msg') return <Message from="WhatsApp from Ricky" text={FIRST_MSG} onLink={() => { setDays(14); go('gate'); }} />;
  if (kase === 'remind') return <Message from="Automatic WhatsApp reminder, day 7" text={REMIND_MSG} onLink={() => { setDays(7); go('gate'); }} />;
  if (kase === 'old') return <Message from="One message to winners with no date yet, sent from your desk" text={OLD_MSG} tail={OLD_TAIL} onLink={() => { setDays(3); go('gate'); }} />;
  if (kase === 'late' || kase === 'kept') return <KeepMeIn kept={kase === 'kept'} onKeep={() => go('kept')} onHome={home} />;
  if (kase === 'email') return <Email subject="You can still win a free night" text={'Hi Sam,\n\nNo night was picked in 14 days, so your free night has gone to someone else. You can still win another one.'} button="Keep me in" onLink={() => go('late')} />;
  if (kase === 'friendMsg') return <Message from="WhatsApp from Sam, the winner" text="I can't go to my free bachata night. It's yours if you want it:" onLink={() => go('offerOut')} />;
  if (kase === 'number') return <FriendNumber onContinue={() => go('dates')} />;
  if (kase === 'gate') return <GateWithFriend onSignIn={() => go('won')} onGive={() => go('sendNew')} />;
  if (kase === 'won') return <WonWithFriend daysLeft={days} onChoose={() => go('pick')} onGive={() => go('sendNew')} />;
  if (kase === 'pick') return (
    <div style={{ background: '#150a1c' }}>
      <button type="button" onClick={() => go('sendNew')} style={{ minHeight: 48, width: '100%', background: 'none', border: 0, color: '#f7ecd9', fontWeight: 700, textDecoration: 'underline' }}>Can't use it? Give it to a friend</button>
      <PickScreen daysLeft={days} nights={NIGHTS} selection={null} banner={null} onSelect={() => {}} onLock={() => {}} />
    </div>
  );
  if (kase === 'sendNew') return <GiveSend onWhatsApp={() => go('waiting')} onCopy={() => go('waiting')} onBack={() => go('won')} />;
  if (kase === 'card') return card(false);
  if (kase === 'waiting') return card(true);
  if (kase === 'door') return <RaffleDoorView token="mockup-token" onBack={home} who={{ name: 'Sam', photoUrl: null, event: WIN.title }} />;
  if (kase === 'cant') return <CantComeWithFriend night={WIN.dateLine} title={WIN.title} onGive={() => go('send')} onBack={home} onKeep={home} />;
  if (kase === 'send' || kase === 'failed') return <GiveSend night={WIN.dateLine} failed={kase === 'failed'} onWhatsApp={() => go('waiting')} onCopy={() => { go('waiting'); setToast('Link copied'); }} onBack={home} />;
  if (kase === 'gone') return <GiveGone friend="Alex" night={WIN.dateLine} onHome={home} />;
  if (kase === 'offer' || kase === 'offerOut') return <FriendOffer from="Sam" signedOut={kase === 'offerOut'} onAccept={() => go('number')} onNo={home} />;
  if (kase === 'dates') return <FriendDates events={EVENTS} onPick={() => go('done')} />;
  if (kase === 'done') return <WinCard hi="Good evening, Alex" heading="You have a free night, Alex!" wins={[{ ...WIN, title: 'Bachata Thursdays', dateLine: 'Thursday 21 January' }]} whenLines={[]} showSeries onDoor={() => go('door')} onShare={() => {}} wonLine="Free entry to Bachata Thursdays. This is your ticket." />;
  return <GiveDead kind={kase as DeadKind} onHome={home} />;
};

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false } } });
client.setQueryData(myDancerEditKey(FAKE_USER_ID), makeProfile({ first_name: 'Sam', based_city_id: CITY_LONDON.id, dance_role: 'follower', avatar_url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }));

const chip = (on: boolean) => ({ flex: 'none', font: '600 13px system-ui', padding: '8px 10px', borderRadius: 12, border: '1px solid #666', background: on ? '#f2b544' : '#222', color: on ? '#000' : '#eee' });
const App = () => {
  const [kase, setKase] = useState('msg');
  const [toast, setToast] = useState('');
  const [days, setDays] = useState(14);
  const go = (k: string) => { setToast(''); setKase(k); };
  const row = (label: string, items: readonly (readonly [string, string])[], cur: string, pick: (k: string) => void, attr: string) => (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center', overflowX: 'auto', whiteSpace: 'nowrap' }}><b style={{ font: '700 12px system-ui', color: '#bbb', flex: 'none', width: 52, whiteSpace: 'normal' }}>{label}</b>{items.map(([k, t]) => <button key={k} type="button" {...{ [attr]: k }} style={chip(cur === k)} onClick={() => pick(k)}>{t}</button>)}</div>
  );
  const screen = <Screen days={days} setDays={setDays} kase={kase} toast={toast} go={go} setToast={setToast} />;
  return (
    <>
      <div style={{ display: 'grid', gap: 8, padding: 10, background: '#111' }}>
        {row('New win', NEWWIN, kase, go, 'data-case')}
        {row('Winner', WINNER, kase, go, 'data-case')}
        {row('Friend', FRIEND, kase, go, 'data-case')}
      </div>
      <div id="stage">
        <MemoryRouter initialEntries={['/app/home']}>{['card', 'waiting', 'done'].includes(kase)
          ? <Routes><Route element={<DancerAppShell />}><Route path="*" element={screen} /></Route></Routes>
          : screen}</MemoryRouter>
      </div>
    </>
  );
};
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
