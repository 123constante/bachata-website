// S3, S4 and S5: the raffle win email, the change email and the day-before email in the Poster look the owner picked,
// plus the calendar invite, as the person receives them. They only show things. Each is drawn the way the real template must be built: tables for structure, inline styles,
// one column, Arial only (no web font), a real colour behind every piece of text, and words that still read with pictures off.
// Colours and logo are the site's own email brand (admin repo, supabase/functions/_shared/photoNudge.ts and public/email-logo.png).
// The built template also repeats each background as a bgcolor attribute, for old Outlook.
import { lazy, Suspense, type CSSProperties, type ReactNode } from 'react';
import { doorUrl } from '@/modules/raffle-win/model';
import { addressLine, type NightFactsData } from './NightFacts';
import LOGO from '../../../public/email-logo.png';
import './mail.css';

const TicketQrCode = lazy(() => import('@/modules/tickets/TicketQrCode'));

export type MailFacts = Omit<NightFactsData, 'mapUrl'> & { mapUrl: string | null };
export type MailNight = {
  title: string; seriesName: string | null; dateLine: string; timeLine: string; endLine: string;
  posterUrl: string | null; facts: MailFacts; qrToken: string;
};
export type ChangeKind = 'venue' | 'time' | 'both' | 'moved' | 'correction';
export type OldFacts = { venue: string; address: string | null; postcode: string | null; timeLine: string; dateLine?: string };
/** `invite`: the winner's profile has answers left that this email asks for. `imagesOff`: how it reads before the mail app loads pictures. */
export type MailOpts = { invite: boolean; imagesOff: boolean };

const INK = '#151311', CREAM = '#f2eadb', RED = '#e23a24', PAPER = '#fffaf0', GOLD = '#ffe08a';
const SOFT = '#3d372f', MUTED = '#6b6257', LINE = '#cdbfa6';
const FONT = 'Arial,Helvetica,sans-serif';
const SITE = 'https://bachatacalendar.co.uk';
const DASHBOARD = `${SITE}/dashboard`;
/** Signed in: the next unanswered question. Signed out: the sign-in, then straight back to this same address. */
const INVITE_URL = `${SITE}/app/welcome?resume=1`;
const WRAP = { wordBreak: 'break-word', overflowWrap: 'anywhere' } as const;
const TABLE = { role: 'presentation', cellPadding: 0, cellSpacing: 0, border: 0 } as const;
const FULL = { width: '100%', tableLayout: 'fixed', borderCollapse: 'separate', borderSpacing: 0 } as const;
const P: CSSProperties = { margin: 0, fontFamily: FONT, fontSize: 15, lineHeight: '22px', ...WRAP };

/** How a phone mail app shows one message: subject, sender, body, attachment. Chrome only. Links here do not leave the drawing. */
export function MailFrame({ subject, from, fromAddress, attachment, dark, children }: { subject: string; from: string; fromAddress: string; attachment: string | null; dark?: boolean; children: ReactNode }) {
  return (
    <div className={dark ? 'nfm nfm-dark' : 'nfm'} data-testid="mail" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) e.preventDefault(); }}>
      <div className="nfm-head">
        <p className="nfm-subj" data-testid="mail-subject">{subject}</p>
        <div className="nfm-from"><span className="nfm-av" aria-hidden="true">B</span><span><b>{from}</b><small>{fromAddress}</small></span></div>
      </div>
      <div className="nfm-body">{children}</div>
      {attachment && <div className="nfm-att" data-testid="mail-attachment"><span aria-hidden="true">ICS</span><span><b>{attachment}</b><small>Calendar invite</small></span></div>}
    </div>
  );
}

// ---- What each email says ----

type Model = {
  testid: 'win-email' | 'change-email' | 'day-before-email';
  /** The headline in the red block, the greeting (day-before only, as today) and the line under it. */
  short: string; hello: string | null; lead: string;
  night: MailNight;
  /** What changed: marked "New", with the value from before struck through under it. */
  newDate: boolean; newVenue: boolean; showTime: boolean;
  oldDate: string | null; oldTime: string | null; oldVenue: string | null; oldVenueLabel: string;
  /** The word on a changed value: NEW, or RIGHT in the correction (that venue is not new, the email was wrong). */
  markWord: string;
  qr: boolean; codeLine: string | null; button: string; calendarLabel: string | null; calendarRest: string;
  /** The line above the "I can't come" button; null when the email has no such button. */
  cantLine: string | null; fine: string | null;
};

const LEAD = 'Your free night is locked. Everything you need is in this email.';
const FINE = 'This code does not expire. It stops working if you give the night back. Your organiser can cancel it.';
const SAME_CODE = 'Your code is the same. Show it at the door.';
const WHY = 'You get this email because you have a free night from the Bachata Calendar raffle.';
const INVITE = { h: 'Finish your dancer profile', p: 'A few answers are left. What you filled in is saved.', btn: 'Finish my profile' };
const DASHBOARD_BUTTON = 'Open in my dashboard';
const CANT_NOW = 'Can\u2019t come now? You pick another event, still free.';
// The day-before email's own words, as it says them today (raffleNightEmail.ts).
const TICKET_BUTTON = 'Show my ticket';
const PLANS = 'Plans changed? You can pick another night.';

const CHANGE_WORDS: Record<ChangeKind, { subject: string; short: string; lead: string }> = {
  venue: { subject: 'New venue', short: 'New venue', lead: 'Your free night is safe. Same date, new venue.' },
  time: { subject: 'New start time', short: 'New start time', lead: 'Your free night is safe. Same date, same venue, new start time.' },
  both: { subject: 'New venue and start time', short: 'New venue and time', lead: 'Your free night is safe. Same date, new venue and new start time.' },
  moved: { subject: 'New date', short: 'New date', lead: 'Your free night is safe. Same venue, new date.' },
  correction: { subject: 'Correction', short: 'Correction', lead: 'We told you the wrong venue. Sorry. This is the right one. Your free night is safe.' },
};
export const changeSubject = (kind: ChangeKind, night: MailNight): string => (
  kind === 'moved' ? `New date: ${night.title}, now ${night.dateLine}`
    : kind === 'correction' ? `Correction: the venue for ${night.title}, ${night.dateLine}`
      : `${CHANGE_WORDS[kind].subject}: ${night.title}, ${night.dateLine}`);

const winModel = (night: MailNight): Model => ({
  testid: 'win-email', short: 'You are in', hello: null, lead: LEAD, night,
  newDate: false, newVenue: false, showTime: false, oldDate: null, oldTime: null, oldVenue: null, oldVenueLabel: 'Before', markWord: 'NEW',
  qr: true, codeLine: null, button: DASHBOARD_BUTTON, calendarLabel: 'Add to calendar', calendarRest: ': open the attached bachata-night.ics file.', cantLine: null, fine: FINE,
});

const changeModel = (kind: ChangeKind, night: MailNight, old: OldFacts): Model => {
  const w = CHANGE_WORDS[kind];
  const place = kind === 'venue' || kind === 'both' || kind === 'correction';
  const time = kind === 'time' || kind === 'both';
  return {
    testid: 'change-email', short: w.short, hello: null, lead: w.lead, night,
    newDate: kind === 'moved', newVenue: place, showTime: time,
    oldDate: kind === 'moved' ? old.dateLine ?? null : null, oldTime: time ? old.timeLine : null,
    oldVenue: place ? [old.venue, addressLine(old)].filter(Boolean).join(', ') : null, oldVenueLabel: kind === 'correction' ? 'We told you' : 'Before', markWord: kind === 'correction' ? 'RIGHT' : 'NEW',
    qr: false, codeLine: SAME_CODE, button: DASHBOARD_BUTTON, calendarLabel: 'Update your calendar', calendarRest: ': open the attached bachata-night.ics file. It replaces the old entry.', cantLine: CANT_NOW, fine: null,
  };
};

/** Today's words: "Hi <name>," then "Your free night is tomorrow, <date> at <venue>." No door code and no attachment in this email, as today. */
const dayBeforeModel = (night: MailNight, longDate: string, firstName: string | null, canGiveBack: boolean): Model => ({
  testid: 'day-before-email', short: 'Tomorrow', hello: firstName ? `Hi ${firstName},` : 'Hi there,',
  lead: `Your free night is tomorrow, ${longDate} at ${night.facts.venue}.`, night,
  newDate: false, newVenue: false, showTime: false, oldDate: null, oldTime: null, oldVenue: null, oldVenueLabel: 'Before', markWord: 'NEW',
  qr: false, codeLine: null, button: TICKET_BUTTON, calendarLabel: null, calendarRest: '', cantLine: canGiveBack ? PLANS : null, fine: null,
});

// ---- Parts shared by the looks ----

type Skin = { bg: string; fg: string; border: string; borderBottom?: string; radius: number };

/** A picture, or what the mail app shows in its place before pictures load: the alt words on the picture's own colours. */
function Img({ off, src, alt, width, offHeight, style, testid }: { off: boolean; src: string; alt: string; width: number | string; offHeight: number; style?: CSSProperties; testid?: string }) {
  if (off) {
    return <span data-img="off" data-testid={testid} style={{ display: 'block', boxSizing: 'border-box', width, maxWidth: '100%', height: offHeight, overflow: 'hidden', fontFamily: FONT, fontSize: 14, lineHeight: `${offHeight}px`, border: alt ? undefined : `1px solid ${LINE}`, ...style, ...(alt ? { paddingLeft: 16 } : null) }}>{alt}</span>;
  }
  return <img data-testid={testid} src={src} alt={alt} width={typeof width === 'number' ? width : undefined} style={{ display: 'block', border: 0, width, maxWidth: '100%', height: 'auto', ...style }} />;
}

const Logo = ({ off, width, offHeight, radius = 0 }: { off: boolean; width: number | string; offHeight: number; radius?: number }) => (
  <Img off={off} src={LOGO} alt="Bachata Calendar" width={width} offHeight={offHeight} testid="mail-logo"
    style={{ background: INK, color: '#f3e5c0', fontWeight: 'bold', fontSize: 18, borderRadius: radius }} />
);

/** The door code. Always on white, so it scans in dark mode too. */
function Qr({ token, off, size }: { token: string; off: boolean; size: number }) {
  if (off) return <span data-img="off" style={{ display: 'block', boxSizing: 'border-box', width: size, maxWidth: '100%', height: size, border: `1px solid ${LINE}`, padding: 10, fontFamily: FONT, fontSize: 14, lineHeight: '20px', color: INK, background: '#ffffff', textAlign: 'left' }}>Door QR code</span>;
  return <span data-img="qr" data-testid="mail-qr" style={{ display: 'block', width: size, maxWidth: '100%', lineHeight: 0, background: '#ffffff' }}><Suspense fallback={null}><TicketQrCode token={doorUrl(SITE, token)} /></Suspense></span>;
}

/** One button: a table cell carries the colour, the link fills it. 46px of link plus the border: a full tap target. */
function Btn({ href, label, skin, testid }: { href: string; label: ReactNode; skin: Skin; testid?: string }) {
  return (
    <table {...TABLE} style={FULL}>
      <tbody><tr>
        <td align="center" style={{ background: skin.bg, border: skin.border, borderBottom: skin.borderBottom ?? skin.border, borderRadius: skin.radius }}>
          <a href={href} data-testid={testid} style={{ display: 'block', padding: '13px 6px', fontFamily: FONT, fontSize: 16, lineHeight: '20px', fontWeight: 'bold', color: skin.fg, textDecoration: 'none', borderRadius: skin.radius, ...WRAP }}>{label}</a>
        </td>
      </tr></tbody>
    </table>
  );
}

/** Map and See the event side by side. No map link: See the event takes the whole row. */
function NightLinks({ night, skin }: { night: MailNight; skin: Skin }) {
  const event = <Btn href={night.facts.eventUrl} label="See the event" skin={skin} testid="mail-event" />;
  if (!night.facts.mapUrl) return event;
  return (
    <table {...TABLE} style={FULL}>
      <tbody><tr>
        <td style={{ width: '42%', paddingRight: 5, verticalAlign: 'top' }}><Btn href={night.facts.mapUrl} label="Map" skin={skin} testid="mail-map" /></td>
        <td style={{ width: '58%', paddingLeft: 5, verticalAlign: 'top' }}>{event}</td>
      </tr></tbody>
    </table>
  );
}

const NewTag = ({ word }: { word: string }) => <span style={{ display: 'inline-block', verticalAlign: 'middle', margin: '0 6px 2px 0', padding: '2px 6px', borderRadius: 4, background: INK, color: '#ffffff', fontFamily: FONT, fontSize: 11, lineHeight: '14px', fontWeight: 'bold', letterSpacing: '0.5px' }}>{word}</span>;
/** A changed value: a word (NEW) and a highlight, so it does not rest on colour alone. */
const Mark = ({ on, word = 'NEW', children }: { on: boolean; word?: string; children: ReactNode }) => (on ? <><NewTag word={word} /><span style={{ background: GOLD, color: INK, padding: '1px 4px', borderRadius: 4 }}>{children}</span></> : <>{children}</>);
const Was = ({ label, text, k }: { label: string; text: string; k: string }) => (
  <div data-testid={`mail-was-${k}`} style={{ margin: '4px 0 0', fontFamily: FONT, fontSize: 13, lineHeight: '18px', fontWeight: 'normal', color: MUTED, ...WRAP }}>{label}: <s>{text}</s></div>
);

type FactStyle = { date: CSSProperties; venue: CSSProperties; entry: CSSProperties; gap: number };

/** The date, the start time (only in an email about a start time), the venue with its address, and the prize. */
function Facts({ m, s }: { m: Model; s: FactStyle }) {
  const { night } = m;
  const line = addressLine(night.facts);
  const rows: Array<[string, ReactNode]> = [
    ['Date', <><div data-testid="mail-when" style={{ ...P, ...s.date }}><Mark on={m.newDate}>{night.dateLine}</Mark></div>{m.oldDate && <Was k="date" label="Before" text={m.oldDate} />}</>],
    ...(m.showTime ? [['Starts', <><div data-testid="mail-time" style={{ ...P, fontWeight: 'bold' }}>Starts <Mark on>{night.timeLine}</Mark></div>{m.oldTime && <Was k="time" label="Before" text={m.oldTime} />}</>] as [string, ReactNode]] : []),
    ['Venue', <>
      <div data-testid="mail-venue" style={{ ...P, ...s.venue }}><Mark on={m.newVenue} word={m.markWord}>{night.facts.venue}</Mark></div>
      {line && <div data-testid="mail-address" style={{ ...P, fontSize: 14, lineHeight: '20px', color: SOFT }}>{line}</div>}
      {m.oldVenue && <Was k="venue" label={m.oldVenueLabel} text={m.oldVenue} />}
    </>],
    ['Entry', <div data-testid="mail-prize" style={{ ...P, ...s.entry }}>Free entry</div>],
  ];
  return <>{rows.map(([k, node]) => <div key={k} style={{ margin: `${s.gap}px 0 0` }}>{node}</div>)}</>;
}

/** Flyer beside the title. Flyer hidden or none: no gap is left, the words take the whole width. */
function TitleRow({ m, o, flyer, title }: { m: Model; o: MailOpts; flyer: number; title: CSSProperties }) {
  const { night } = m;
  const words = (
    <td style={{ verticalAlign: 'top' }}>
      <div data-testid="mail-title" style={{ ...P, ...title }}>{night.title}</div>
      {night.seriesName && <div data-testid="mail-series" style={{ ...P, fontSize: 13, lineHeight: '18px', color: MUTED, marginTop: 2 }}>{night.seriesName}</div>}
    </td>
  );
  const pic = night.posterUrl ? (
    <td style={{ width: flyer + 12, verticalAlign: 'top', paddingRight: 12 }}>
      <Img off={o.imagesOff} src={night.posterUrl} alt="" width={flyer} offHeight={Math.round(flyer * 1.25)} testid="mail-flyer" style={{ borderRadius: 8 }} />
    </td>
  ) : null;
  return <table {...TABLE} style={FULL}><tbody><tr>{pic}{words}</tr></tbody></table>;
}

const CalendarLine = ({ m, color }: { m: Model; color: string }) => <p style={{ ...P, color }}><b>{m.calendarLabel}</b>{m.calendarRest}</p>;
const QrHelp = () => <div style={{ ...P, fontSize: 13, lineHeight: '18px', color: MUTED, marginTop: 4 }}>Can&rsquo;t see the code? It is in your dashboard too.</div>;
const CANT_BTN = <>I can&rsquo;t come</>;
const CANT_URL = `${SITE}/dashboard/cant-come`;

function Foot({ m }: { m: Model }) {
  return (
    <>
      {m.fine && <p style={{ ...P, fontSize: 13, lineHeight: '19px', color: MUTED, margin: '0 0 10px' }}>{m.fine}</p>}
      <p style={{ ...P, fontSize: 12, lineHeight: '18px', color: MUTED, margin: '0 0 10px' }}>{WHY}</p>
      <p style={{ ...P, fontSize: 13, lineHeight: '18px', color: MUTED }}><b>Bachata Calendar</b> &middot; <a href={SITE} style={{ color: MUTED, textDecoration: 'underline' }}>bachatacalendar.co.uk</a></p>
    </>
  );
}

// ---- The Poster look: the reminder email's poster. Ink bar, red headline block, cream page, chunky buttons. ----

const A_MAIN: Skin = { bg: RED, fg: PAPER, border: `2px solid ${INK}`, borderBottom: `6px solid ${INK}`, radius: 14 };
const A_GHOST: Skin = { bg: PAPER, fg: INK, border: `2px solid ${INK}`, borderBottom: `5px solid ${INK}`, radius: 14 };
const A_FACTS: FactStyle = {
  gap: 10,
  date: { fontSize: 22, lineHeight: '28px', fontWeight: 'bold' },
  venue: { fontSize: 16, fontWeight: 'bold' },
  entry: { display: 'inline-block', padding: '3px 10px', borderRadius: 99, background: INK, color: PAPER, fontSize: 12, lineHeight: '18px', fontWeight: 'bold', letterSpacing: '0.8px', textTransform: 'uppercase' },
};
const A_CARD: CSSProperties = { ...FULL, background: PAPER, border: `2px solid ${INK}`, borderRadius: 14 };

function Poster({ m, o }: { m: Model; o: MailOpts }) {
  const pad = (top: number): CSSProperties => ({ background: CREAM, padding: `${top}px 16px 0` });
  return (
    <table {...TABLE} data-testid={m.testid} style={{ ...FULL, background: CREAM }}>
      <tbody><tr><td align="center">
        <table {...TABLE} style={{ ...FULL, maxWidth: 480, fontFamily: FONT, color: INK, textAlign: 'left' }}>
          <tbody>
            <tr><td style={{ background: INK, fontSize: 0, lineHeight: 0 }}><Logo off={o.imagesOff} width="100%" offHeight={48} /></td></tr>
            <tr><td style={{ background: RED, padding: '18px 16px 16px' }}>
              <h1 style={{ margin: 0, fontFamily: FONT, fontSize: 38, lineHeight: '38px', fontWeight: 'bold', letterSpacing: '-0.5px', textTransform: 'uppercase', color: PAPER, ...WRAP }}>{m.short}</h1>
            </td></tr>
            <tr><td style={pad(14)}>
              {m.hello && <p data-testid="mail-hello" style={{ ...P, fontSize: 16, color: SOFT, margin: '0 0 8px' }}>{m.hello}</p>}
              <p data-testid="mail-lead" style={{ ...P, fontSize: 16, color: SOFT }}>{m.lead}</p>
            </td></tr>
            <tr><td style={pad(14)}>
              <table {...TABLE} style={A_CARD}><tbody><tr><td style={{ padding: 14 }}>
                <TitleRow m={m} o={o} flyer={76} title={{ fontSize: 20, lineHeight: '24px', fontWeight: 'bold' }} />
                <Facts m={m} s={A_FACTS} />
                <div style={{ margin: '14px 0 0' }}><NightLinks night={m.night} skin={A_GHOST} /></div>
              </td></tr></tbody></table>
            </td></tr>
            {m.qr && (
              <tr><td style={pad(14)}>
                <table {...TABLE} style={{ ...A_CARD, background: '#ffffff' }}><tbody><tr><td align="center" style={{ padding: '16px 14px', textAlign: 'center' }}>
                  <table {...TABLE} style={{ margin: '0 auto' }}><tbody><tr><td><Qr token={m.night.qrToken} off={o.imagesOff} size={200} /></td></tr></tbody></table>
                  <div style={{ ...P, fontSize: 17, fontWeight: 'bold', marginTop: 10 }}>Show this at the door.</div>
                  <QrHelp />
                </td></tr></tbody></table>
              </td></tr>
            )}
            {m.codeLine && <tr><td style={pad(14)}><p style={{ ...P, fontWeight: 'bold' }}>{m.codeLine}</p></td></tr>}
            <tr><td style={pad(14)}><Btn href={DASHBOARD} label={m.button} skin={A_MAIN} testid="mail-dashboard" /></td></tr>
            {m.calendarLabel && <tr><td style={pad(14)}><CalendarLine m={m} color={SOFT} /></td></tr>}
            {m.cantLine && (
              <tr><td style={pad(18)}>
                <p data-testid="mail-cant-line" style={{ ...P, color: SOFT, margin: '0 0 8px' }}>{m.cantLine}</p>
                <Btn href={CANT_URL} label={CANT_BTN} skin={A_GHOST} testid="mail-cant" />
              </td></tr>
            )}
            {o.invite && (
              <tr><td style={pad(18)}>
                <table {...TABLE} data-testid="mail-invite" style={{ ...FULL, background: INK, borderRadius: 14 }}><tbody><tr><td style={{ padding: 16 }}>
                  <div style={{ ...P, fontSize: 20, lineHeight: '24px', fontWeight: 'bold', color: PAPER }}>{INVITE.h}</div>
                  <div style={{ ...P, color: '#e9dfcc', margin: '6px 0 14px' }}>{INVITE.p}</div>
                  <Btn href={INVITE_URL} label={INVITE.btn} skin={{ bg: PAPER, fg: INK, border: `2px solid ${PAPER}`, radius: 14 }} testid="mail-invite-btn" />
                </td></tr></tbody></table>
              </td></tr>
            )}
            <tr><td style={{ background: CREAM, padding: '22px 16px 24px' }}><Foot m={m} /></td></tr>
          </tbody>
        </table>
      </td></tr></tbody>
    </table>
  );
}

/** S3: "You are in". The date's own facts, Map and See the event, the door code. Date only: no time anywhere. */
export function WinEmailBody({ night, opts }: { night: MailNight; opts: MailOpts }) {
  return <Poster m={winModel(night)} o={opts} />;
}

/** S4: one email when the venue, the start time or the date of a held date changes, and the one-off correction. `night` holds the new facts. */
export function ChangeEmailBody({ kind, night, old, opts }: { kind: ChangeKind; night: MailNight; old: OldFacts; opts: MailOpts }) {
  return <Poster m={changeModel(kind, night, old)} o={opts} />;
}

/** S5: the day-before email. Today's words, plus that date's venue with its address, Map and See the event. */
export function DayBeforeEmailBody({ night, longDate, firstName, canGiveBack, opts }: { night: MailNight; longDate: string; firstName: string | null; canGiveBack: boolean; opts: MailOpts }) {
  return <Poster m={dayBeforeModel(night, longDate, firstName, canGiveBack)} o={opts} />;
}
export const dayBeforeSubject = (night: MailNight): string => `Tomorrow: your free night at ${night.title}`;

/** The invite once it is in the person's calendar: an all-day entry (as today), where (name, address, postcode) and the dated event link. */
export function InviteCard({ night, updated }: { night: MailNight; updated: boolean }) {
  const where = [night.facts.venue, addressLine(night.facts)].filter(Boolean).join(', ');
  return (
    <div className="nfi" data-testid="invite">
      <p className="nfi-cap">{updated ? 'In their calendar after the change (the old entry is replaced, not doubled)' : 'In their calendar'}</p>
      <div className="nfi-card">
        <b className="nfi-title">{night.title}</b>
        <dl>
          <dt>When</dt><dd data-testid="invite-when">{night.dateLine}, all day</dd>
          <dt>Where</dt><dd data-testid="invite-where">{where}</dd>
          <dt>Link</dt><dd data-testid="invite-link">{night.facts.eventUrl.replace('https://', '')}</dd>
          <dt>Notes</dt><dd>Free entry. Show the code in your email at the door.</dd>
        </dl>
      </div>
    </div>
  );
}
