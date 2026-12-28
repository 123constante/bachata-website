// MOCKUP ONLY (never in the live build). Draws the night-facts screens with the app's real parts and made-up data.
// The bar on top picks the screen and the state. Nothing is read from or sent to a server.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/index.css';
import '../photo-nudge/fonts.css';
import './proto.css';
import { EmberWorld } from '@/modules/organiser/ui';
import DancerAppShell from '@/modules/dancer-app/shell/DancerAppShell';
import { DANCER_HOME } from '@/modules/dancer-app/shell/routes';
import { PickAgainCard } from '@/modules/dancer-app/screens/home/raffleNightCards';
import { PickScreen } from '@/modules/raffle-win/pick/PickScreen';
import type { PickSelection } from '@/modules/raffle-win/pick/pickModel';
import StatusScreen from '@/modules/raffle-win/screens/StatusScreen';
import EventFixture from '@/modules/organiser/p3/r4/__fixtures__/eventFixture';
import VENUE_TAPS from '@/modules/organiser/p3/r4/__fixtures__/eventVenueTaps.json';
import { WinCard } from './views/WinTicket';
import { ChangeEmailBody, DayBeforeEmailBody, InviteCard, MailFrame, WinEmailBody, changeSubject, dayBeforeSubject, type ChangeKind, type MailNight, type MailOpts } from './views/Emails';
import { EveryWeekSheet, FlyerHiddenCard, OldFlyerSheet, VenueConfirmSheet, type HolderCount } from './views/VenueSheets';
import { CANCELLED, CHANGE, MAIL, MAIL_LONG, MAIL_MOVED, MAIL_NO_ADDRESS, MAIL_NO_MAP, MAIL_SERIES_ONLY, NIGHTS_MIXED, NIGHTS_ONE, WINNER, WIN_NO_ADDRESS, WIN_ONE, WIN_SECOND } from './data';

type Screen = 's1' | 's2' | 's3' | 's4' | 's5' | 's6' | 's7';
const SCREENS: Array<[Screen, string]> = [['s1', 'Win card'], ['s2', 'Pick a date'], ['s3', 'Win email'], ['s4', 'Change email'], ['s5', 'Day-before email'], ['s6', 'Venue confirm'], ['s7', 'Flyer and dates']];
/** Each state: its button, and one line saying what it is. */
const CASES: Record<Screen, Array<[string, string, string]>> = {
  s1: [
    ['one', 'One win', 'The date has its own venue, flyer and title. New: address, Map, See the event. Date only, no time.'],
    ['two', 'Two wins', 'One ticket each, soonest first. Today only the first win is shown.'],
    ['cancelled', 'Cancelled', 'The date was cancelled: today\u2019s card, unchanged.'],
    ['noaddr', 'No address yet', 'The venue has no street yet: name, postcode and Map still show.'],
    ['hidden', 'Flyer hidden', 'After a venue change the flyer from before is hidden until the organiser adds a new one: the title sits in its place.'],
  ],
  s2: [
    ['mixed', 'Mixed venues', 'Tap Bachata Fridays: each date shows its own flyer, title and venue. Fri 22 Jan changed venue, so its flyer is hidden.'],
    ['one', 'One date', 'One event with one date: today\u2019s card, unchanged.'],
    ['none', 'No dates', 'Nothing to pick: today\u2019s screen, unchanged.'],
  ],
  s3: [
    ['one', 'Flyer and own title', 'The date has its own title, flyer and venue. Address, Map and See the event are new. Date only: no time anywhere in this email.'],
    ['hidden', 'Flyer hidden', 'After a venue change the flyer from before is hidden: no gap is left, the words take the whole width.'],
    ['noaddr', 'No address', 'The venue has no street yet: name, postcode and Map still show.'],
    ['nomap', 'No map link', 'Nothing a map could open (no street, postcode or pin): no Map button, See the event takes the row.'],
    ['long', 'Long names', 'A very long title, series name, venue and address: everything wraps, nothing spills sideways.'],
    ['series', 'No own title', 'The date has no title of its own: the series name is the title and nothing sits under it.'],
  ],
  s4: [
    ['venue', 'Venue changed', 'Sent once to each person with a place, 10 minutes after the change. Undo before then: no email. No time shown; the flyer is hidden.'],
    ['time', 'Start time changed', 'The only raffle email that shows a time: the new start time, with the one from before struck through.'],
    ['both', 'Both changed', 'Venue and start time changed together: still one email.'],
    ['moved', 'Date moved', 'The date moved a week. Same venue; the new date is marked and the one from before is struck through.'],
    ['correction', 'Correction', 'Sent once to winners whose email named the wrong venue. Says sorry and shows the right one.'],
  ],
  s5: [
    ['one', 'Day before', 'Today\u2019s words and button, plus that date\u2019s venue with its address, Map and See the event. No time, no door code and no attachment in this email, as today.'],
    ['nogive', 'Cannot give back', 'Too late to give the night back: no \u201cI can\u2019t come\u201d, as today.'],
    ['noname', 'No first name', 'No first name on the account: \u201cHi there,\u201d, as today.'],
    ['nomap', 'No map link', 'Nothing a map could open: no Map button, See the event takes the row.'],
    ['long', 'Long names', 'A very long title, venue and address: everything wraps, nothing spills sideways.'],
  ],
  s6: [
    ['one', '4 people', 'Shown when the organiser picks a new venue for a date people hold a place on.'],
    ['guest', 'With guest list', 'Guest list names have no contact, so the organiser is told to tell them.'],
    ['large', 'Large count', 'A big event: same sheet.'],
    ['counting', 'Counting', 'The count is still being read: the change cannot be saved yet.'],
    ['failed', 'Count failed', 'The count could not be read: nothing is saved, the picked venue is kept.'],
    ['zero', 'No one: no sheet', 'Nobody has a place: no question. The venue saves straight away, as today.'],
  ],
  s7: [
    ['flyer', 'Flyer hidden', 'Shown after the venue change when the flyer was not changed with it. Not shown when the date has no flyer.'],
    ['upload', 'Upload failed', 'The new flyer did not upload: the venue change is kept, the flyer stays hidden.'],
    ['later', 'Hidden: card', 'After \u201cNot now\u201d: the date screen keeps a small card, so the organiser can answer later.'],
    ['every', '34 dates', 'A venue change for every week: dates with their own venue keep it unless the box is ticked.'],
    ['address', 'Needs address', 'A new venue cannot be saved without a street and postcode. What was typed stays.'],
  ],
};

const sleep = (ms: number) => new Promise((ok) => { setTimeout(ok, ms); });
/** Taps the app's own controls in order ("type:<selector>=<text>" types). The test page's own tap lists use the same words. */
async function drive(taps: string[], alive: () => boolean): Promise<boolean> {
  for (const t of taps) {
    const m = /^type:(.+?)=(.*)$/.exec(t);
    const sel = m ? m[1] : t;
    let el: Element | null = null;
    for (let i = 0; i < 300 && alive(); i += 1) {
      el = document.querySelector(sel);
      if (el && !(el as HTMLButtonElement).disabled) break;
      await sleep(15);
    }
    if (!el || !alive()) return false;
    if (m) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, m[2]);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } else (el as HTMLElement).click();
    await sleep(40);
  }
  return true;
}

/** The dancer app's own world, for the page a link in the card leads to. */
const Elsewhere = () => (
  <EmberWorld data-profile="dancer" className="dancer-app" data-chrome="full" data-look="poster">
    <div className="da-content" style={{ padding: 12 }}>
      <p className="nf-rest">&ldquo;I can&rsquo;t come&rdquo; opens here, as today. It is not part of this drawing.</p>
      <p style={{ textAlign: 'center', marginTop: 16 }}><Link to={DANCER_HOME} style={{ textDecoration: 'underline', fontWeight: 700 }}>Back to Home</Link></p>
    </div>
  </EmberWorld>
);

function Home({ at, say }: { at: string; say: (t: string) => void }) {
  const door = () => say('The door code opens big and bright, as today.');
  const share = () => say('The phone\u2019s share sheet opens, as today.');
  let card: ReactNode;
  if (at === 'cancelled') card = <PickAgainCard why="cancelled" night={CANCELLED.night} chooseBy={CANCELLED.chooseBy} hi={WINNER.hi} onChoose={() => say('The pick list opens (see Pick a date).')} />;
  else if (at === 'two') card = <WinCard hi={WINNER.hi} heading="You have 2 free nights" wins={[WIN_ONE, WIN_SECOND]} whenLines={['In 19 days', 'In 33 days']} showSeries onDoor={door} onShare={share} />;
  else {
    const win = at === 'noaddr' ? WIN_NO_ADDRESS : at === 'hidden' ? { ...WIN_ONE, posterUrl: null } : WIN_ONE;
    card = <WinCard hi={WINNER.hi} heading="Your free night is in 19 days" wins={[win]} whenLines={[]} showSeries onDoor={door} onShare={share} />;
  }
  return <>{card}<p className="nf-rest">The rest of Home sits here, as today</p></>;
}

function Pick({ at, say }: { at: string; say: (t: string) => void }) {
  const [selection, setSelection] = useState<PickSelection>(null);
  if (at === 'none') return <div className="nf-pick"><StatusScreen kind="none" daysLeft={12} onAction={() => say('The list is read again, as today.')} /></div>;
  return (
    <div className="nf-pick">
      <PickScreen daysLeft={null} nights={at === 'one' ? NIGHTS_ONE : NIGHTS_MIXED} selection={selection} banner={null} onSelect={setSelection}
        onLock={(n) => say(`Locked: ${n.title}, ${n.venueName}. The next steps are as today.`)} />
    </div>
  );
}

const WIN_NIGHTS: Record<string, MailNight> = { one: MAIL, hidden: { ...MAIL, posterUrl: null }, noaddr: MAIL_NO_ADDRESS, nomap: MAIL_NO_MAP, long: MAIL_LONG, series: MAIL_SERIES_ONLY };

function Mail({ screen, at, opts, dark }: { screen: 's3' | 's4' | 's5'; at: string; opts: MailOpts; dark: boolean }) {
  if (screen === 's5') {
    // The day-before row carries a title, a venue and a date: no flyer and no series name, so none are drawn.
    const from = at === 'long' ? MAIL_LONG : at === 'nomap' ? MAIL_NO_MAP : MAIL;
    const night: MailNight = { ...from, posterUrl: null, seriesName: null };
    return (
      <MailFrame subject={dayBeforeSubject(night)} from={MAIL.from} fromAddress={MAIL.fromAddress} attachment={null} dark={dark}>
        <DayBeforeEmailBody night={night} longDate={from.longDate} firstName={at === 'noname' ? null : MAIL.firstName} canGiveBack={at !== 'nogive'} opts={opts} />
      </MailFrame>
    );
  }
  if (screen === 's3') {
    const night = WIN_NIGHTS[at] ?? MAIL;
    return (
      <>
        <MailFrame subject={`You are in: ${night.title}`} from={MAIL.from} fromAddress={MAIL.fromAddress} attachment="bachata-night.ics" dark={dark}><WinEmailBody night={night} opts={opts} /></MailFrame>
        <InviteCard night={night} updated={false} />
      </>
    );
  }
  const kind = at as ChangeKind;
  const later = { timeLine: MAIL.newTime, endLine: MAIL.newEnd };
  // A venue change hides the flyer, so those emails show no flyer. A correction changes nothing on the date, so its flyer stays.
  const night: MailNight = kind === 'venue' ? { ...MAIL, posterUrl: null } : kind === 'both' ? { ...MAIL, posterUrl: null, ...later }
    : kind === 'time' ? { ...MAIL, ...later } : kind === 'moved' ? MAIL_MOVED : MAIL;
  const old = kind === 'moved' ? { ...FACTS_OLD_SAME, dateLine: MAIL_MOVED.oldDate } : MAIL.old;
  return (
    <>
      <MailFrame subject={changeSubject(kind, night)} from={MAIL.from} fromAddress={MAIL.fromAddress} attachment="bachata-night.ics" dark={dark}><ChangeEmailBody kind={kind} night={night} old={old} opts={opts} /></MailFrame>
      <InviteCard night={night} updated />
    </>
  );
}
const FACTS_OLD_SAME = { venue: MAIL.facts.venue, address: MAIL.facts.address, postcode: MAIL.facts.postcode, timeLine: MAIL.timeLine };
type Profile = 'some' | 'partner' | 'done';
/** What is left on the winner's profile: its button, and what the emails do about it. */
const PROFILES: Array<[Profile, string, string]> = [
  ['some', 'Answers left', 'Profile has answers left: the invite shows, below the main actions.'],
  ['partner', 'Only partner question left', 'Only the dance partner question is left: the win email shows no invite, so one small question does not sit under the door code. The change and day-before emails still show it.'],
  ['done', 'Profile finished', 'Profile finished: no invite in any email.'],
];

/** The organiser's real event page (the app's own test page, made-up event) with the new sheet over it. */
function Editor({ screen, at, say, onReady, go }: { screen: 's6' | 's7'; at: string; say: (t: string) => void; onReady: () => void; go: (s: Screen, c: string) => void }) {
  const [open, setOpen] = useState(true);
  const [count, setCount] = useState<HolderCount>(at === 'counting' ? { kind: 'counting' } : at === 'failed' ? { kind: 'failed' }
    : { kind: 'known', holders: at === 'large' ? CHANGE.large : CHANGE.holders, guestList: at === 'large' ? CHANGE.largeGuest : at === 'guest' ? CHANGE.guestList : 0 });
  const [moveThem, setMoveThem] = useState(false);
  // The "flyer is hidden" card on the date screen: there from the start in its own state, and after "Not now".
  const [cardOn, setCardOn] = useState(at === 'later');
  const [drawn, setDrawn] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const anchor = cardOn && drawn ? document.querySelector('.nf-box .evs-date') : null;
    if (!anchor) return undefined;
    const el = document.createElement('div');
    anchor.after(el);
    setHost(el);
    return () => { setHost(null); el.remove(); };
  }, [cardOn, drawn]);
  // Which frame of the app's own test page sits behind: the date before the save, the saved date, the Every tab, or the add-a-venue form.
  const fixtureCase = at === 'address' ? 'ev-v-venue-form' : at === 'every' ? 'ev-v-venue-findby-every' : at === 'zero' || screen === 's7' ? 'ev-v-venue-existing-saved' : 'ev-v-venue-findby';
  const driven = fixtureCase === 'ev-v-venue-form' || fixtureCase === 'ev-v-venue-existing-saved';
  useEffect(() => {
    let alive = true;
    const taps = VENUE_TAPS as Record<string, string[]>;
    void (async () => {
      if (at === 'address') {
        // The app's own add-a-venue form, with the street and postcode emptied; then the new reason line, in the form's own words style.
        const ok = await drive([...taps['ev-v-venue-form'], 'type:#va-street=', 'type:#va-post='], () => alive);
        const save = ok ? document.querySelector<HTMLButtonElement>('[data-testid="venue-add-save"]') : null;
        if (save && alive) {
          const why = document.createElement('p');
          why.className = 'vam-red';
          why.setAttribute('data-testid', 'venue-add-reason');
          why.textContent = 'Add the street and postcode to save.';
          save.before(why);
          save.disabled = true;
        }
      } else if (driven) await drive(taps[fixtureCase], () => alive);
      if (alive) { setDrawn(true); await sleep(60); }
      if (alive) onReady();
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per drawn state (the parent re-keys this on every pick)
  }, []);
  const keep = () => { setOpen(false); say('The sheet closes. Nothing is saved; the date stays at The Vaults Bar.'); };
  let sheet: ReactNode = null;
  if (open && screen === 's6' && at !== 'zero') {
    sheet = <VenueConfirmSheet dateWords={CHANGE.dateWords} from={CHANGE.from} to={CHANGE.to} toAddress={CHANGE.toAddress} count={count}
      onChange={() => go('s7', 'flyer')} onKeep={keep}
      onRetry={() => { setCount({ kind: 'counting' }); window.setTimeout(() => setCount({ kind: 'known', holders: CHANGE.holders, guestList: 0 }), 1200); }} />;
  } else if (open && screen === 's7' && (at === 'flyer' || at === 'upload')) {
    sheet = <OldFlyerSheet flyerUrl={CHANGE.flyerUrl} from={CHANGE.from} uploadFailed={at === 'upload'}
      onAdd={() => { setOpen(false); say('The flyer picker opens, as today.'); }}
      onRight={() => { setOpen(false); say('The sheet closes. Dancers see this flyer again.'); }}
      onKeep={() => { setOpen(false); setCardOn(true); say('The sheet closes. The venue change is saved; the flyer stays hidden. The card on this screen lets them answer later.'); }} />;
  } else if (open && screen === 's7' && at === 'every') {
    sheet = <EveryWeekSheet to={CHANGE.to} toAddress={CHANGE.toAddress} ownVenueDates={CHANGE.ownVenueDates} moveThem={moveThem} holders={9} holdersAll={23}
      onToggle={() => setMoveThem((v) => !v)} onChange={() => { setOpen(false); say(moveThem ? 'Saved for every date. 23 people get one email each.' : 'Saved. 34 dates keep their own venue. 9 people get one email each.'); }}
      onKeep={() => { setOpen(false); say('The sheet closes. Nothing is saved.'); }} />;
  }
  return (
    <div className="nf-box">
      <MemoryRouter initialEntries={[`/x?case=${fixtureCase}`]}><EventFixture /></MemoryRouter>
      {sheet}
      {host && createPortal(<FlyerHiddenCard flyerUrl={CHANGE.flyerUrl}
        onRight={() => { setCardOn(false); say('The card goes. Dancers see this flyer again.'); }}
        onAdd={() => say('The flyer picker opens, as today.')} />, host)}
    </div>
  );
}

function App() {
  const [screen, setScreen] = useState<Screen>('s3');
  const [at, setAt] = useState('one');
  const [run, setRun] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [ready, setReady] = useState(true);
  const [profile, setProfile] = useState<Profile>('some');
  const [imagesOff, setImagesOff] = useState(false);
  const [dark, setDark] = useState(false);
  const mail = screen === 's3' || screen === 's4' || screen === 's5';
  const invite = profile === 'some' || (profile === 'partner' && screen !== 's3');
  const bar = useRef<HTMLDivElement>(null);
  const editor = screen === 's6' || screen === 's7';
  const draw = (s: Screen, c: string) => { window.scrollTo(0, 0); setScreen(s); setAt(c); setNote(null); setReady(!(s === 's6' || s === 's7')); setRun((n) => n + 1); };
  useLayoutEffect(() => { document.documentElement.style.setProperty('--bar-h', `${bar.current?.offsetHeight ?? 130}px`); });
  const about = CASES[screen].find(([k]) => k === at)?.[2] ?? '';
  return (
    <>
      <div id="bar" ref={bar}>
        {SCREENS.map(([k, l]) => <button key={k} type="button" data-s={k} aria-pressed={screen === k} onClick={() => draw(k, CASES[k][0][0])}>{l}</button>)}
        <i />
        {CASES[screen].map(([k, l]) => <button key={k} type="button" data-c={k} aria-pressed={at === k} onClick={() => draw(screen, k)}>{l}</button>)}
        {mail && (
          <>
            <i />
            {PROFILES.map(([k, l]) => <button key={k} type="button" data-profile={k} aria-pressed={profile === k} onClick={() => setProfile(k)}>{l}</button>)}
            <i />
            <button type="button" data-opt="img" aria-pressed={imagesOff} onClick={() => setImagesOff((v) => !v)}>Pictures off</button>
            <button type="button" data-opt="dark" aria-pressed={dark} onClick={() => setDark((v) => !v)}>Dark mode (rough)</button>
          </>
        )}
        <p data-ready={ready ? '1' : '0'} data-testid="bar-note">{note ?? (mail ? `${about} ${PROFILES.find(([k]) => k === profile)?.[2] ?? ''}` : about)}</p>
      </div>
      <div id="stage" key={run}>
        {editor ? <Editor screen={screen} at={at} say={setNote} onReady={() => setReady(true)} go={draw} /> : (
          <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <MemoryRouter initialEntries={[DANCER_HOME]}>
              <Routes>
                {screen === 's1' && <Route element={<DancerAppShell />}><Route path={DANCER_HOME} element={<Home at={at} say={setNote} />} /></Route>}
                {screen === 's2' && <Route path={DANCER_HOME} element={<Pick at={at} say={setNote} />} />}
                {mail && <Route path={DANCER_HOME} element={<Mail screen={screen} at={at} opts={{ invite, imagesOff }} dark={dark} />} />}
                <Route path="*" element={<Elsewhere />} />
              </Routes>
            </MemoryRouter>
          </QueryClientProvider>
        )}
      </div>
    </>
  );
}

// Nothing leaves the page: every request the app's parts make is answered with an empty list.
window.fetch = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });

createRoot(document.getElementById('root')!).render(<App />);
