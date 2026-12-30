import logo from '../../../../public/email-logo.png?inline';
// Give a free night to a friend. These only show things; the data is handed in.
import { useContext, useEffect, type ReactNode } from 'react';
import { Frame, GiveExtra, Note } from '../give/giveExtra';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import '@/components/raffles/raffleTimeline.css';
import '@/modules/dancer-app/screens/home/raffleNightCards.css';
import { Link } from 'react-router-dom';
import { Ticket } from '@/modules/raffle-win/screens/GateScreen';
import { DaysLeftPill } from '@/modules/raffle-win/screens/StatusScreen';
import { daysLeftLabel } from '@/modules/raffle-win/model';
import { ProfileStep } from '@/modules/raffle-win/profile/ProfileStep';

const Page = ({ title, lead, band, children }: { title: string; lead: string; band?: string; children?: ReactNode }) => {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    <Frame>
      <div className="in"><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}</div>
      {band && <div role="alert" className="band">{band}</div>}
      <Note />
      {children}
    </Frame>
  );
};
const Go = (p: { onClick: () => void; children: ReactNode }) => <button type="button" className="go arr" disabled={!p.onClick} onClick={p.onClick}>{p.children}</button>;
const Quiet = (p: { onClick: () => void; children: ReactNode }) => p.onClick !== null && <button type="button" className="quiet arr" disabled={!p.onClick} onClick={p.onClick}>{p.children}</button>;

/** Winner: send the link. */
export const GiveSend = (p: { night?: string; failed?: boolean; onWhatsApp: () => void; onCopy: () => void; onBack: () => void }) => (
  <Page title="Give it to a friend" lead={`Send your friend a link. The first person to accept gets your free night. Until then, ${p.night ?? 'it'} is still yours.`} band={p.failed ? 'We could not make the link. Your ticket still works. Try again.' : undefined}>
    <Go onClick={p.onWhatsApp}>Send on WhatsApp</Go>
    <Quiet onClick={p.onCopy}>Copy the link</Quiet>
    <Quiet onClick={p.onBack}>Keep my night</Quiet>
  </Page>
);

/** "I can't come" with the friend choice inside it (look 1). */
export const CantComeWithFriend = (p: { night: string; title: string; onGive: () => void; onBack: () => void; onKeep: () => void }) => (
  <Page title={`Can't make ${p.night}?`} lead={`Your free night for ${p.title} does not have to go to waste.`}>
    <Go onClick={p.onGive}>Give it to a friend</Go>
    <Quiet onClick={p.onBack}>Pick another event for me</Quiet>
    <Quiet onClick={p.onKeep}>Keep my event</Quiet>
  </Page>
);

/** Winner: the link is out and nobody has accepted it. Sits above the ticket. */
export const GiveWaiting = (p: { onAgain: () => void; onCancel: () => void }) => (
  <section className="rtl-d" style={{ minHeight: 0 }}>
    <div className="band" style={{ animation: 'none' }}>
      Waiting for your friend. Your ticket works until they accept.
      <button type="button" onClick={p.onAgain}>Send the link again</button>
      <button type="button" onClick={p.onCancel}>Cancel and keep my night</button>
      <Note />
    </div>
  </section>
);

export const GiveGone = (p: { friend: string; night: string; onHome: () => void }) => (
  <Page title={`${p.friend} has your free night`} lead={p.night ? `Your ticket for ${p.night} has stopped working.` : ''}><Go onClick={p.onHome}>Go to my dashboard</Go></Page>
);

/** Friend: opens the link. */
export const FriendOffer = (p: { from: string; signedOut?: boolean; onAccept: () => void; onNo: () => void }) => (
  <Page title={`${p.from} gave you a free night`} lead="Free entry to one bachata event. You pick the date.">
    {p.signedOut && <ol className="lead" style={{ paddingLeft: 36, listStyle: 'decimal' }}><li>Sign in, so the door knows you</li><li>Add your WhatsApp number</li><li>Pick a night, get your code</li></ol>}
    <Go onClick={p.onAccept}>Get my free night</Go>
    <Quiet onClick={p.onNo}>No thanks</Quiet>
  </Page>
);

/** @public The drawing's: the app uses its own pick list. */
export const FriendDates = (p: { events: { id: string; name: string; when: string }[]; onPick: (id: string) => void }) => (
  <Page title="Pick your night" lead="Free entry to one of these. You will add a photo so the door knows you.">
    {p.events.map((e) => <button type="button" key={e.id} className="quiet arr" onClick={() => p.onPick(e.id)}><span>{e.name}<br /><small>{e.when}</small></span></button>)}
  </Page>
);

const DEAD = {
  used: ['Someone else got it first', 'Only the first friend to accept gets the free night.'],
  cancelled: ['This link was cancelled', 'Your friend kept their free night.'],
  expired: ['This link has ended', 'The night it was for has passed.'],
  has: ['You already have a free night', 'You can hold one at a time, so this one stays with your friend.'],
  none: ['No free nights for you here', 'You have been to these events before. Your friend keeps their free night.'],
  own: ['This is your own link', 'Send it to a friend. Your ticket still works.'],
} as const;
export type DeadKind = keyof typeof DEAD;
export const GiveDead = (p: { kind: DeadKind; onHome: () => void }) => (
  <Page title={DEAD[p.kind][0]} lead={DEAD[p.kind][1]}><Go onClick={p.onHome}>Go to the home page</Go></Page>
);

const DARK = 'flex min-h-[100dvh] flex-col justify-center gap-4 bg-[#150a1c] px-5 py-6 text-[#f7ecd9]';
const MAIN = 'flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#ec3458] text-[17px] font-bold text-white';
const SECOND = 'flex min-h-[52px] w-full items-center justify-center rounded-[18px] border-2 border-[#f7ecd9]/60 text-[16px] font-bold';

const Steps = (p: { list: string[] }) => (
  <ol className="m-0 flex list-none flex-col gap-2 p-0 text-[16px]">
    {p.list.map((t, i) => <li key={t}><b>{i + 1}.</b> {t}</li>)}
  </ol>
);

/** Winner's first screen, signed out: the steps, then claim or give away. */
export const GateWithFriend = (p: { signInHref: string; onSignIn: () => void; onGive: () => void }) => (
  <main className={DARK}>
    <Ticket heading kicker={false} title="You won a free night" stub={<span>Sealed. Sign in to open it.</span>} />
    <Steps list={['Sign in, so the door knows you', 'Pick your night', 'Show your code at the door']} />
    <Link to={p.signInHref} onClick={p.onSignIn} className={MAIN}>Claim my free night</Link>
    <p className="m-0 text-center text-[15px]">Can&rsquo;t go? A friend can have it.</p>
    <button type="button" onClick={p.onGive} className={SECOND}>Give it to a friend</button>
  </main>
);

/** Claim link, "You won!": give away before picking a date. */
export const WonWithFriend = (p: { daysLeft: number; onChoose: () => void; onGive: () => void }) => (
  <main className={DARK}>
    <h1 className="text-[46px] leading-[1.02] font-extrabold">You won!</h1>
    {p.daysLeft !== null && <DaysLeftPill {...daysLeftLabel(p.daysLeft, true)} />}
    <Ticket title="Free entry to a bachata night. Pick which one." kicker={false} />
    <button type="button" onClick={p.onChoose} className={MAIN}>Choose my night</button>
    <button type="button" onClick={p.onGive} className={SECOND}>Can&rsquo;t go? Give it to a friend</button>
    <p className="text-[12px] text-[#f7ecd9]/60">Your photo is how the venue recognises you at the door. Your photo and first name are also shown on the site.</p>
  </main>
);

/** @public WhatsApp text, as the winner reads it. The drawing's: the app does not show it. */
export const Message = (p: { from: string; text: string; tail?: string; onLink: () => void }) => (
  <main style={{ minHeight: '100dvh', background: '#0b141a', color: '#e9edef', padding: '16px 12px', fontFamily: 'system-ui' }}>
    <p style={{ paddingBottom: 12, fontSize: 13, color: '#8696a0' }}>{p.from}</p>
    <div style={{ maxWidth: '88%', whiteSpace: 'pre-line', borderRadius: '0 12px 12px 12px', background: '#202c33', padding: 12, fontSize: 15, lineHeight: 1.4 }}>
      {p.text}
      <button type="button" onClick={p.onLink} style={{ display: 'block', minHeight: 44, color: '#53bdeb', textDecoration: 'underline', background: 'none', border: 0, padding: 0, font: 'inherit' }}>bachatacalendar.co.uk/raffle/win/…</button>
      {p.tail}
    </div>
  </main>
);

/** Friend: WhatsApp number, asked once, before picking a night. No tick box (owner 2026-12-29). */
export const FriendNumber = (p: { onContinue: () => void }) => {
  const { phone = '', setPhone, badPhone, busy, onBack } = useContext(GiveExtra);
  return (
    <ProfileStep chrome={{ index: 0, total: 1, intro: null, night: null, onBack, onBackToPick: onBack }} heading="Your WhatsApp number" canContinue={phone.trim() !== '' && !busy} onContinue={p.onContinue}>
      <p className="m-0 text-[13.5px] leading-[1.3] text-[rgba(247,236,217,.68)]">We only message you about your free night. Other dancers never see it.</p>
      <input type="tel" autoComplete="tel" placeholder="07700 900123" aria-label="Phone number" value={phone} aria-invalid={badPhone} onChange={(e) => setPhone?.(e.target.value)} className="h-[60px] w-full flex-none rounded-[18px] border-[1.5px] border-[rgba(247,236,217,.16)] bg-[rgba(247,236,217,.08)] px-[18px] text-[22px] font-bold text-[#f7ecd9] outline-none focus:border-[#ff5470]" />
      <Note />
    </ProfileStep>
  );
};

/** Day 14: the old link offers to stay in the draw. */
export const KeepMeIn = (p: { kept?: boolean; onKeep: () => void; onHome: () => void }) => (p.kept
  ? <Page title="You are back in the draw" lead="We will message you if you win again."><Go onClick={p.onHome}>Go to the home page</Go></Page>
  : <Page title="This free night has gone to someone else" lead="No night was picked in 14 days, so we have paused you from the draw. Want to stay in?"><Go onClick={p.onKeep}>Keep me in</Go></Page>);

/** @public Day 14 email in the one Bachata Calendar email look: dark like the site, big logo, cream card. */
export const Email = (p: { subject: string; text: string; button: string; onLink: () => void }) => (
  <main style={{ minHeight: '100dvh', background: '#151311', color: '#f7ecd9', padding: 12, fontFamily: 'system-ui' }}>
    <p style={{ fontSize: 13, opacity: 0.6, paddingBottom: 8 }}>Email from Bachata Calendar</p>
    <div style={{ overflow: 'hidden', padding: '6px 0 10px' }}><img src={logo} alt="Bachata Calendar" style={{ display: 'block', width: '166%', maxWidth: 'none', marginLeft: '3.5%' }} /></div>
    <div style={{ background: '#f7ecd9', color: '#1a1713', borderRadius: 16, padding: '22px 20px' }}>
      <h1 style={{ fontSize: 24, lineHeight: 1.2, fontWeight: 800, paddingBottom: 14 }}>{p.subject}</h1>
      <p style={{ whiteSpace: 'pre-line', fontSize: 15, lineHeight: 1.55 }}>{p.text}</p>
      <button type="button" onClick={p.onLink} style={{ display: 'block', width: '100%', marginTop: 20, minHeight: 52, borderRadius: 12, border: 0, background: '#ec3458', color: '#fff', fontSize: 16, fontWeight: 700 }}>{p.button}</button>
      <div style={{ marginTop: 24, paddingTop: 16, borderTop: '2px dashed #cbbd9f', lineHeight: 1.4 }}>
        <p style={{ fontSize: 22, fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>Let's dance,</p>
        <p style={{ fontSize: 17, fontWeight: 800 }}>Ricky</p>
        <p style={{ color: '#6b6357', fontSize: 13 }}>Bachata Calendar · bachatacalendar.co.uk</p>
      </div>
    </div>
    <p style={{ fontSize: 12, opacity: 0.6, textAlign: 'center', padding: '14px 12px' }}>You get this because you entered a Bachata Calendar raffle.</p>
  </main>
);
