// course-everyone-screens. These only show things: answers and flags come in, taps go out through `send`.
// Real parts: ObShell's frame classes and ObSheet, the organiser ui kit, the organiser app's tab bar classes. The host (CoursePage.tsx,
// or the mockup in prototype/course-everyone) owns the answers, the lists and the screen order.
import { useState, type ReactNode } from 'react';
import { Camera, ChevronLeft, ChevronRight, Check, Plus } from 'lucide-react';
import { ObSheet } from '@/modules/organiser/p3/onboarding/ObShell';
import { Card, EmptyState, ErrorState, LoadingShapes, NoSignalBanner, SlowSignal, SummaryRow } from '@/modules/organiser/ui';
import { R4_TAB_WORD, r4TabsFor } from '@/modules/organiser/p3/r4/r4Model';
import { ConsentLine } from '@/components/auth/ConsentLine';
import { classifyVenueInput } from '@/modules/organiser/shared/venueAdd';
import '@/modules/organiser/p3/r4/r4.css';
import { DAYS, LEVELS, OFTEN, PAY, type Answers, type Page, type Venue } from '@/modules/organiser/course/answers';
import { LIMITS, sessionMinutes } from '@/modules/organiser/shared/programmeModel';
import { PRICE_MAX, readCoursePrice } from '@/modules/organiser/p3/new/course/courseMake';

export interface Flags {
  signed?: boolean; pages?: 0 | 1 | 2; manager?: boolean; load?: boolean; slow?: boolean; err?: boolean; off?: boolean;
  noAccess?: boolean; refused?: '' | 'refused' | 'limit' | 'notcourse' | 'blurry'; past?: boolean; busy?: boolean; many?: boolean;
  empty?: boolean; resent?: boolean; expired?: boolean; taken?: boolean; surname?: boolean; from?: '' | 'flyer' | 'link'; adding?: boolean; cut?: boolean;
  noCopy?: boolean;
  /** The work under way puts the course live (busy alone may only be looking up the pages). */
  going?: boolean;
}
/** One course not published yet. `id` '' = the one on this phone. */
export interface Draft { id: string; name: string; past?: boolean; keep?: boolean }
export interface P {
  a: Answers; f: Flags; chain: boolean; sheet: string; send: (act: string, value?: unknown) => void;
  /** The date of the class whose sheet is open; the words of the note sheet. */
  one: string; note: string;
  /** A course has gone live; these screens are showing it, not the one being made. */
  published: boolean; live: boolean;
  /** The London day: no class can be picked before it. */
  today: string;
  lists: { venues: Venue[]; people: string[]; pages: Page[]; drafts: Draft[]; link: string };
  /** A venue on the list that may be the one being typed: asked about before a new one is used. */
  near?: Venue | null;
  /** The person's own pictures, when there are any. */
  photoUrl?: string; flyerUrl?: string;
  /** Something is kept on this phone, named or not. */
  kept?: boolean;
  /** What to say when this phone could not keep the answers or the photo; the picture that would not open. */
  notKept?: string; problem?: string;
  /** What the last try to publish or save said, on the screen it belongs to; `again` = it can be tried from there. */
  said?: string; again?: string;
  /** The live course's own picture, the page photo, and what "I teach it" is called on this phone. */
  pagePhotoUrl?: string; meName?: string; pageName?: string;
  /** Only "I teach it" can be set here: another teacher is added in Edit. */
  soloTeach?: boolean;
  /** The real email code step; without it the drawn one shows. */
  proof?: ReactNode;
  /** The terms line above that step's email button, from whoever sends the code and records the yes. */
  consent?: ReactNode;
  /** Mockup only: a tap on the reading picture finishes the read. */
  tapToFind?: boolean;
}

const LONG_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** "19:30" reads as "7:30pm". */
const clock = (x: string) => {
  const [h, m] = x.split(':');
  return m ? `${+h % 12 || 12}:${m}${+h < 12 ? 'am' : 'pm'}` : x;
};
// An end before the start is left out: the line under it already says so.
const span = (s: string, e: string) => (s ? (e && !badTimes(s, e) ? `${clock(s)} to ${clock(e)}` : clock(s)) : '');
/** One class day reads "Tuesdays 7:30pm to 8:30pm"; more days give each day its start. */
const WHEN = (a: Answers) => {
  if (a.often === 'Dates I pick') return span(a.t1s, a.t1e);
  const all = [...a.days.map((d) => ({ d, s: a.t1s, e: a.t1e })), ...(a.own ? a.days2.map((d) => ({ d, s: a.t2s, e: a.t2e })) : [])];
  if (all.length === 1) return `${LONG_DAYS[all[0].d]}s ${span(all[0].s, all[0].e)}`.trim();
  return all.map((x) => `${DAYS[x.d]} ${x.s ? clock(x.s) : ''}`.trim()).join(' \u00b7 ');
};
const day = (iso: string) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '');
const DAY_MS = 864e5;
const isoOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** The weeks of the course: the chosen days (and the second time's days) from the first class date on. A skipped week stays listed and its classes move to the end. */
const weeks = (a: Answers) => {
  const gap = a.often === 'Every 2 weeks' ? 2 : a.often === 'Every 4 weeks' ? 4 : 1;
  const cls = (date: string, week: number, second: boolean) => {
    const c = a.odd[date];
    return { date, week, at: c?.date ?? date, s: c?.s ?? (second ? a.t2s : a.t1s), e: c?.e ?? (second ? a.t2e : a.t1e), usual: { date, s: second ? a.t2s : a.t1s, e: second ? a.t2e : a.t1e }, changed: !!c };
  };
  const out: { week: number; from: string; skip: boolean; items: ReturnType<typeof cls>[] }[] = [];
  if (a.often === 'Dates I pick') return a.picked.length ? [{ week: 0, from: a.picked[0], skip: false, items: a.picked.map((d) => cls(d, 0, false)) }] : out;
  const second = a.own ? a.days2 : [];
  const days = [...new Set([...a.days, ...second])].sort((x, y) => x - y);
  if (!a.start || !a.n || !days.length) return out;
  const first = Date.parse(`${a.start}T12:00:00Z`);
  const dow = (new Date(first).getUTCDay() + 6) % 7;
  const monday = first - dow * DAY_MS + (days.some((d) => d >= dow) ? 0 : 7 * DAY_MS);
  let count = 0;
  for (let w = 0; count < a.n && w < 60; w += 1) {
    const skip = a.skips.includes(w);
    const items: ReturnType<typeof cls>[] = [];
    let from = '';
    for (const d of days) {
      const ms = monday + (w * gap * 7 + d) * DAY_MS;
      if (ms < first || count >= a.n) continue;
      from ||= isoOf(ms);
      if (skip) continue;
      count += 1;
      items.push(cls(isoOf(ms), w, second.includes(d)));
    }
    out.push({ week: w, from, skip, items });
  }
  return out;
};
export const classes = (a: Answers) => weeks(a).flatMap((w) => w.items);
const COST = (a: Answers) => (a.free ? 'Free' : a.amt ? `\u00a3${readCoursePrice(a.amt)} for the whole course${a.one && a.amt1 ? `, \u00a3${readCoursePrice(a.amt1)} one class` : ''}` : '');
const MANYLINE = (a: Answers) => (a.often === 'Dates I pick' ? a.picked.map(day).join(', ') : a.n ? `${a.n} classes, ${a.often.toLowerCase()}${a.start ? `, from ${day(classes(a)[0]?.at ?? a.start)}` : ''}` : '');

// The sketch's checks. One list: the question screens and the check page both ask it, so they cannot disagree.
const letters = (s: string, n: number) => (s.match(/\p{L}/gu) ?? []).length >= n;
const money = (s: string) => +readCoursePrice(s) >= 1 && +readCoursePrice(s) <= PRICE_MAX;
export const web = (s: string) => /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(s.trim());
const picks = (a: Answers) => a.often === 'Dates I pick';
/** Same start and end, or an end before the start that is not a class running past midnight (the organiser app's rule). */
const badTimes = (s: string, e: string) => !!s && !!e && (s === e || (e < s && sessionMinutes(s, e) > LIMITS.sessionMaxMinutes));
const ENDS_BEFORE = 'Ends before it starts. Check the end time.';
const endsBefore = (a: Answers) => badTimes(a.t1s, a.t1e) || (a.own && !picks(a) && badTimes(a.t2s, a.t2e));
export const WHY = {
  name: (a: Answers) => (letters(a.name, 3) ? '' : 'Type a name, at least 3 letters.'),
  first: (a: Answers) => (!picks(a) && !a.days.length ? 'Tap at least one day.' : !a.t1s ? 'Add the start time.' : !a.t1e ? 'Add the end time.'
    : a.own && !picks(a) && !a.days2.length ? 'Tap a day for the second time, or remove it.' : a.own && !picks(a) && (!a.t2s || !a.t2e) ? 'Add both times in the second box.' : endsBefore(a) ? ENDS_BEFORE : ''),
  many: (a: Answers) => (picks(a) ? (a.picked.length < 2 ? 'Add at least 2 dates.' : '') : !a.n ? 'Say how many classes.' : !a.start ? 'Pick the first class date.' : !classes(a).length ? 'Pick the class days first.' : ''),
  venue: (a: Answers) => (a.venue ? '' : 'Choose a venue.'),
  price: (a: Answers) => (a.free ? '' : !a.amt ? 'Type the amount, or tap Free.' : !money(a.amt) ? 'Numbers only, from 1 to 999.' : a.one && !(money(a.amt1) && +readCoursePrice(a.amt1) <= +readCoursePrice(a.amt)) ? 'One class must be a number, no more than the whole course.' : ''),
  pay: (a: Answers) => (a.free || a.pay.length ? '' : 'Pick at least one way.'),
  link: (a: Answers) => (a.free || web(a.link) ? '' : 'Type a web address, like example.com/book.'),
  photo: (a: Answers) => (a.photo ? '' : 'Add a photo.'),
};

/** The lines of the check page. `need`: the orange "Add" words. */
export const LINES = [
  { k: 'name', label: 'Name', need: 'Add the name', val: (a: Answers) => a.name },
  { k: 'first', label: 'Days and times', need: 'Add days and times', val: WHEN },
  { k: 'many', label: 'Classes', need: 'Add how many classes', val: MANYLINE },
  { k: 'venue', label: 'Venue', need: 'Add the venue', val: (a: Answers) => a.venue },
  { k: 'price', label: 'Whole course', need: 'Add what it costs', val: COST },
  { k: 'pay', label: 'How dancers pay', need: 'Say how they pay', val: (a: Answers) => a.pay.join(', ') },
  { k: 'link', label: 'Booking link', need: 'Add your booking link', val: (a: Answers) => a.link },
  { k: 'photo', label: 'Photo', need: 'Add a photo', val: (a: Answers) => (a.photo ? 'Added' : '') },
] as const;
type Line = (typeof LINES)[number];
/** The line's words when its answer is good, else empty. */
const filled = (l: Line, a: Answers) => (WHY[l.k](a) ? '' : l.val(a));
const linesFor = (a: Answers) => LINES.filter((l) => !(a.free && (l.k === 'pay' || l.k === 'link')) && !(l.k === 'link' && !a.pay.includes('Booking link') && (a.pay.length || !a.link)));
export const gaps = (a: Answers) => linesFor(a).filter((l) => WHY[l.k](a));
/** The answers behind each line: what unticking it takes away. */
export const KEYS: Record<Line['k'], (keyof Answers)[]> = {
  name: ['name'], first: ['days', 'days2', 'own', 't1s', 't1e', 't2s', 't2e', 'often'], many: ['n', 'start', 'picked', 'often', 'odd', 'skips'], venue: ['venue', 'venueId'],
  price: ['amt', 'free', 'one', 'amt1'], pay: ['pay'], link: ['link'], photo: ['photo'],
};

// ---- small shared pieces (each one a real class or kit part) ----
const Btn = ({ act, v, line, off, busy, send, children }: { act: string; v?: unknown; line?: boolean; off?: boolean; busy?: boolean; send: P['send']; children: ReactNode }) => (
  <button type="button" className={`p3-ob-btn${line ? ' ce-line' : ''}`} data-act={act} aria-disabled={off || busy || undefined} onClick={off || busy ? undefined : () => send(act, v)}>{children}</button>
);
const Lnk = ({ act, v, send, children }: { act: string; v?: unknown; send: P['send']; children: ReactNode }) => (
  <button type="button" className="p3-ob-lnk" data-act={act} onClick={() => send(act, v)}>{children}</button>
);
const T = ({ children }: { children: ReactNode }) => <h1 className="p3-ob-t" tabIndex={-1}>{children}</h1>;
const M = ({ children }: { children: ReactNode }) => <p className="p3-ob-m">{children}</p>;
const Err = ({ children }: { children: ReactNode }) => <p className="p3-ob-err" role="alert">{children}</p>;
const H = ({ children }: { children: ReactNode }) => <h3 className="ce-h">{children}</h3>;
/** An empty date or time box is blank on iPhone, so it says what to do. */
const Hint = ({ empty, words, children }: { empty: boolean; words: string; children: ReactNode }) => (
  <span className="ce-pick" data-empty={empty || undefined}>{children}{empty && <span aria-hidden="true">{words}</span>}</span>
);
function Box({ k, label, ph, p, type = 'text', mode }: { k: keyof Answers; label: string; ph?: string; p: P; type?: string; mode?: 'numeric' | 'decimal' | 'url' | 'email' }) {
  return <input className="p3-ob-inp" type={type} inputMode={mode} aria-label={label} placeholder={ph ?? label} maxLength={k === 'link' || k === 'url' ? 200 : 80} value={String(p.a[k])} onChange={(e) => p.send(`set:${k}`, e.target.value)} onBlur={k === 'amt' || k === 'amt1' ? (e) => { const t = readCoursePrice(e.target.value); if (t !== e.target.value) p.send(`set:${k}`, t); } : undefined} />;
}
const Chips = ({ list, on, act, send }: { list: string[]; on: string[]; act: string; send: P['send'] }) => (
  <div className="ce-chips">{list.map((x) => <button key={x} type="button" aria-pressed={on.includes(x)} onClick={() => send(act, x)}>{x}</button>)}</div>
);
const Row = ({ label, sub, value, act, v, on, send }: { label: ReactNode; sub?: ReactNode; value?: ReactNode; act?: string; v?: unknown; on?: boolean; send: P['send'] }) => (
  <Card className={on ? 'ce-sel' : undefined}><SummaryRow label={label} sublabel={sub} value={value} onPress={act ? () => send(act, v) : undefined} /></Card>
);

/** The picture of a flyer: the person's own while it is read, else a made-up one. */
const Flyer = ({ scan, url }: { scan?: boolean; url?: string }) => (url
  ? <span className={`ce-fly own${scan ? ' scan' : ''}`} style={{ backgroundImage: `url("${url}")` }} role="img" aria-label="Your flyer" /> :
  <span className={`ce-fly${scan ? ' scan' : ''}`} aria-label="Example flyer"><small>Example flyer</small><b>Bachata for Beginners</b><span>6 Tuesdays &middot; 7:30pm<br />Example Dance Studio<br />&pound;60</span></span>
);

/** Card tickets for courses are paused (P946), so the live screen offers no Stripe box. */
const COURSE_CARD_SELLING: boolean = false;

function CourseCard({ a, full, url, page }: { a: Answers; full?: boolean; url?: string; page?: string }) {
  return (
    <Card variant="padded" className="ce-card">
      <div className="ce-photo got" style={url ? { backgroundImage: `url("${url}")` } : undefined}>{url ? '' : a.photo ? 'Your photo' : 'No photo yet'}</div>
      <b className="ce-big">{a.name || 'No name yet'}</b>
      <span>{WHEN(a)}</span>
      <span>{MANYLINE(a)}</span>
      <span>{a.venue}</span>
      {a.level && <span>{a.level}</span>}
      {a.teachers.length > 0 && <span>With {a.teachers.join(' and ')}</span>}
      <b className="ce-cost">{COST(a)}</b>
      {full && !a.free && a.pay.length > 0 && <span>{a.pay.join() === 'Pay at the door' ? '' : 'Pay: '}{a.pay.join(', ')}{a.link && a.pay.includes('Booking link') ? ` \u00b7 ${a.link}` : ''}</span>}
      {page && <span>Page: {page}</span>}
    </Card>
  );
}

// ---- the frame: back, progress, content, buttons pinned ----
const PCT: Record<string, number> = { name: 15, first: 30, many: 45, venue: 55, price: 65, pay: 75, photo: 85, check: 95, email: 96, code: 97, page: 98, pic: 99, pick: 98 };
function Frame({ id, p, title, foot, children, noBack, top }: { id: string; p: P; title?: string; foot?: ReactNode; children: ReactNode; noBack?: boolean; top?: ReactNode }) {
  const left = gaps(p.a).length;
  const chain = p.chain && PCT[id] < 95;
  return (
    <div className="p3-theme p3-ob ce-frame" data-theme="light" data-screen={id}>
      {/* Desktop (METHOD TWO WIDTHS): the narrow centred column. Phones are unchanged. */}
      <style>{'@media (min-width: 900px) { .ce-frame.p3-ob { width: 100%; max-width: 560px; margin-inline: auto; } }'}</style>
      {!noBack && (
        <div className="p3-ob-top">
          <button type="button" className="p3-ob-back" aria-label="Back" onClick={() => p.send('back')}><ChevronLeft aria-hidden="true" /></button>
          <div className="p3-ob-prog">{chain && <div className="p3-ob-bar" role="progressbar" aria-label="Progress" aria-valuenow={PCT[id]}><i style={{ width: `${PCT[id]}%` }} /></div>}</div>
          {top ?? <>
            {chain && left > 0 && <span className="p3-ob-m">{left} left to add</span>}
            {PCT[id] < 95 && !p.live && <Lnk act="go" v="check" send={p.send}>See it all</Lnk>}
          </>}
        </div>
      )}
      <div className="p3-ob-main">
        {p.f.off && <NoSignalBanner />}
        {p.notKept && <Err>{p.notKept}</Err>}
        {title && <T>{title}</T>}
        {p.said && <Err>{p.said}</Err>}
        {p.again && <Lnk act={p.again} send={p.send}>{p.again === 'profile' ? 'Finish your profile' : 'Try again'}</Lnk>}
        {children}
      </div>
      {foot && <div className="p3-ob-foot">{foot}</div>}
    </div>
  );
}
const Kit = ({ children }: { children: ReactNode }) => <div className="org-theme ce-kit">{children}</div>;
/** The one standard loading, slow and error state, drawn in place of a screen's content. */
function State({ p, layout = 'form' }: { p: P; layout?: 'form' | 'list' | 'hero' }) {
  if (p.f.err) return <Kit><ErrorState onRetry={() => p.send('retry')} body="Check your connection, then try again. What you typed is kept." /></Kit>;
  return <Kit><LoadingShapes layout={layout} />{p.f.slow && <SlowSignal onRetry={() => p.send('retry')} />}</Kit>;
}
const waiting = (p: P) => p.f.load || p.f.slow || p.f.err;
/** "Publish" only when this tap puts the course live; every other tap says "Next". The button and the tap both ask here. */
export const saysPublish = (p: P): boolean => !!p.f.signed && p.f.pages === 1 && !gaps(p.a).length && !!p.a.book && !p.f.past && !waiting(p);
/** Required questions: one Save / Next button, the reason it is off, Finish later only when signed in. No skip. */
function Ask({ id, p, title, why, below, children }: { id: string; p: P; title: string; why: string; below?: ReactNode; children: ReactNode }) {
  return (
    <Frame id={id} p={p} title={title} foot={<>
      <Btn act="next" send={p.send} off={!!why}>{p.chain ? 'Next' : 'Save'}</Btn>
      {why && <p className="ce-why">{why}</p>}
      {p.live ? null : p.f.signed ? <Lnk act="go" v="drafts" send={p.send}>Finish later</Lnk> : !why && !p.notKept && <p className="ce-why">Saved on this phone.</p>}
    </>}>
      {waiting(p) ? <State p={p} /> : children}
      {below}
    </Frame>
  );
}

const NEED_EMAIL = 'Type your email, like name@example.com.';
// Loose on purpose: an apostrophe or an accented letter is a real address; 'a@b' and a space are not.
const isEmailShape = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
// Every postcode and street address has a digit; a map link is taken as it is.
const VENUE_WHY = (a: Answers) => (a.vname.trim().length < 2 ? 'Type the venue name.' : a.vpost.trim().length < 3 || !(/\d/.test(a.vpost) || classifyVenueInput(a.vpost.trim()) === 'link') ? 'Add the postcode or a map link.' : '');
const PAGE_WHY = (a: Answers) => (a.pname.trim().length < 2 ? 'Type the name dancers will see.' : a.town.trim().length < 2 ? 'Type the town or city.' : '');

// ---- the screens ----
export const SCREENS: Record<string, (p: P) => JSX.Element> = {
  home: (p) => (
    <div className="p3-theme ce-home" data-screen="home">
      {p.f.slow && <Kit><SlowSignal onRetry={() => p.send('retry')} /></Kit>}
      {(p.a.name || p.a.url) && <Btn act="go" v="check" send={p.send}>Carry on with your course</Btn>}
      <div className="ce-map">The rest of the home page stays as it is today</div>
    </div>
  ),
  type: (p) => (
    <Frame id="type" p={p} title="What kind is it?">
      {p.f.signed && (p.a.name || p.kept || p.f.many) && <Row label="Not finished yet" sub={p.a.name || (p.kept ? 'No name yet' : 'Courses you have not published')} act="go" v="drafts" send={p.send} />}
      {p.f.signed === false && (p.a.name || p.kept) && <Card variant="padded"><b>{p.a.name || 'No name yet'}</b><M>Not published. Only on this phone.</M><Btn act="go" v="check" send={p.send}>Carry on</Btn><Lnk act="sheet" v="again" send={p.send}>Start again</Lnk></Card>}
      <Row label="Course" sub="Like 6 Tuesdays, booked together" act="go" v="start" on send={p.send} />
      {['One day only', 'Repeats', 'Dates I pick'].map((x) => <Row key={x} label={x} act="other" v={x} send={p.send} />)}
    </Frame>
  ),
  start: (p) => {
    const offline = p.f.off;
    return (
      <Frame id="start" p={p} title={'Got a flyer? We\u2019ll do the typing.'}>
        {waiting(p) ? <State p={p} layout="hero" /> : <>
          {p.f.noAccess && <Err>Your account cannot read a flyer or a link. You can still type it in.</Err>}
          {p.problem && <Err>{p.problem}</Err>}
          {p.f.past && <M>Old dates on a flyer are left out. You add the new ones.</M>}
          <div className="ce-hero">
            <div className="ce-stage"><Flyer /><span aria-hidden="true">&rarr;</span><div className="ce-mini"><u /><i /><i /><i /><em>Your course page</em></div></div>
            <Btn act="read" v="flyer" send={p.send} off={offline || p.f.noAccess}><Camera aria-hidden="true" size={20} />Pick your flyer photo</Btn>
            <M>We read what is printed on it. We get your booking link from the QR code.</M>
          </div>
          <div className="ce-or">or</div>
          <Box k="url" label="Paste the link to your course" p={p} mode="url" />
          <Btn act="read" v="link" line send={p.send} off={offline || p.f.noAccess || !/^(https?:\/\/)?[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(p.a.url.trim())}>Read this link</Btn>
          {offline && <p className="ce-why">No signal. Reading needs internet. You can still type it in.</p>}
          <Row label="Type it in yourself" sub="Short questions, one at a time" act="hand" send={p.send} />
          <p className="ce-why">Nothing goes live until you publish.</p>
        </>}
      </Frame>
    );
  },
  gate: (p) => (
    <Frame id="gate" p={p} title="First, your email" foot={<>
      <Btn act="go" v="gcode" send={p.send} off={p.f.off || !isEmailShape(p.a.me)}>Email me a code</Btn>
      {!isEmailShape(p.a.me) && <p className="ce-why">{NEED_EMAIL}</p>}
    </>}>
      <M>So we can read your {p.f.from || 'flyer'}. Or go back and type it in.</M>
      <Box k="me" label="Your email" p={p} type="email" />
      <M>We email you a code. No password.</M>
      {p.consent ?? <ConsentLine lead="By going on you agree to our" />}
    </Frame>
  ),
  gcode: (p) => (p.proof ? <Frame id="gcode" p={p} title="Check your email"><div className="ce-proof">{p.proof}</div></Frame> : <CodeAsk id="gcode" p={p} />),
  code: (p) => (p.proof ? <Frame id="code" p={p} title="Check your email"><div className="ce-proof">{p.proof}</div></Frame> : <CodeAsk id="code" p={p} />),
  read: (p) => {
    const link = p.f.from === 'link';
    const stop = p.f.refused || (p.f.noAccess ? 'refused' : '');
    const kept = link ? 'link' : 'photo';
    const WORDS = {
      refused: ['We could not read it', `We cannot read this one. Type it in instead. Your ${kept} is kept.`],
      limit: ['That is today\u2019s reading used up', `${p.f.pages ? '' : 'You can read 2 a day. '}Type it in now, or try again tomorrow. Your ${kept} is kept.`],
      notcourse: ['This does not look like a course', `Type it in, or try another. Your ${kept} is kept.`],
      blurry: ['The photo is too blurry', `Type it in, or take a sharper one. Your ${kept} is kept.`],
      nothing: ['We found nothing to fill in', `Type it in, or try another. Your ${kept} is kept.`],
    } as const;
    const why = stop || (p.f.err ? 'refused' : p.f.empty ? 'nothing' : '');
    if (why) {
      const [title, words] = WORDS[why];
      return (
        <Frame id="read" p={p} title={title} foot={<><Btn act="hand" send={p.send}>Type it in</Btn><Btn act="go" v="start" line send={p.send}>Try another</Btn></>}>
          {p.f.err ? <State p={p} /> : <M>{words}</M>}
        </Frame>
      );
    }
    return (
      <Frame id="read" p={p} title={link ? 'Reading the page\u2026' : 'Reading your flyer\u2026'} foot={<Btn act="back" line send={p.send}>Cancel</Btn>}>
        <button type="button" className="ce-build" data-act="found" disabled={p.f.off || !p.tapToFind} onClick={() => p.send('found')}>
          {link ? <span className="ce-web">{p.a.url}</span> : <Flyer scan url={p.flyerUrl} />}
          <span className="ce-page"><em>Your course page</em>{['Name', 'Dates', 'Time', 'Venue'].map((x) => <span key={x}><small>{x}</small><i /></span>)}</span>
        </button>
        {p.f.load && <Kit><LoadingShapes layout="form" /></Kit>}
        {p.f.slow && <Kit><SlowSignal onRetry={() => p.send('retry')} /></Kit>}
        {p.f.past && <M>The dates on it are over. We leave them out.</M>}
        <p className="ce-why">{p.f.off ? 'No signal. Try again when you are online.' : link ? 'This can take half a minute.' : 'This takes a few seconds.'}</p>
      </Frame>
    );
  },
  check: (p) => {
    const g = gaps(p.a);
    // Pages not read yet: nothing is said about them.
    const next = p.f.signed ? (p.f.pages === undefined ? '' : p.f.pages === 1 ? 'It goes live under your page.' : p.f.pages === 2 ? 'Next: which page it goes under.' : 'Next: your page name and photo.') : 'Next: email, code, page name, your photo.';
    const noBook = !p.a.book;
    const left = g.length + (noBook ? 1 : 0);
    const publishes = saysPublish(p);
    return (
      <Frame id="check" p={p} title={left || p.f.past ? 'Your course so far' : 'Your course is ready'} foot={<>
        <Btn act="publish" send={p.send} off={p.f.off || p.f.noAccess} busy={p.f.busy}>{p.f.busy && p.f.going ? <>Publishing&hellip;</> : publishes && !p.f.busy ? 'Publish' : 'Next'}</Btn>
        <p className="ce-why" role="status">{p.f.off ? 'No signal. You need internet to carry on. Your course is kept.' : p.f.noAccess ? 'This page is blocked, so nothing can be published on it. Your course is kept.' : p.f.busy ? 'One tap is enough.' : p.f.past ? 'Not live yet. The first class has passed. Next takes you to the date.' : left ? `Not live yet. ${left} ${left === 1 ? 'thing' : 'things'} left. Next takes you to the first.` : publishes ? next : `Not live yet. ${next}`.trim()}</p>
      </>}>
        {waiting(p) ? <State p={p} layout="list" /> : <>
          {p.f.from && <M>From your {p.f.from}. Untick a line to leave it out.</M>}
          {p.f.past && <Err>The first class date is over. Pick a new one.</Err>}
          {p.f.from && p.f.cut && p.a.name.length >= 80 && <Err>The name was cut to 80 letters. Check it.</Err>}
          <Card>
            {linesFor(p.a).map((l) => {
              // A good booking link reads on the "How dancers pay" line, not on a row of its own.
              const booked = p.a.pay.includes('Booking link') && !WHY.link(p.a);
              if (l.k === 'link' && booked) return null;
              const own = p.f.past && l.k === 'many' ? '' : filled(l, p.a);
              const val = own && l.k === 'pay' && booked ? `${own} \u00b7 ${p.a.link}` : own;
              const edit = () => p.send('edit', l.k === 'link' ? 'pay' : l.k);
              const out = p.a.out[l.k];
              const part = l.k === 'first' && !!p.a.t1s && !p.a.t1e && (p.a.days.length > 0 || p.a.often === 'Dates I pick');
              if (out && !val) return (
                <div key={l.k} className="ce-f out" data-line={l.k}>
                  <button type="button" className="ce-tg" data-act="tg" aria-label={`Put ${l.label} back`} onClick={() => p.send('tg', l.k)}><span className="ce-off" /></button>
                  <span className="tx"><small>{l.label} &middot; left out</small><b>{out.text}</b></span>
                </div>
              );
              if (!val) return (
                <button key={l.k} type="button" className="ce-f gap" data-line={l.k} onClick={edit}>
                  <span className="ce-tg"><span className="ce-add" aria-hidden="true"><Plus size={16} /></span></span>
                  <span className="tx"><small>{l.label}{part ? ` \u00b7 ${WHEN(p.a)}` : ''}</small><b>{part ? 'Add the end time' : l.k === 'first' && endsBefore(p.a) ? 'Check the end time' : l.need}</b></span>
                  <ChevronRight aria-hidden="true" size={18} />
                </button>
              );
              return (
                <div key={l.k} className="ce-f" data-line={l.k}>
                  <button type="button" className="ce-tg" data-act="tg" aria-label={`Leave out ${l.label}`} onClick={() => p.send('tg', l.k)}><span className="ce-ok" aria-hidden="true"><Check size={16} /></span></button>
                  <button type="button" className="ce-go" onClick={edit}><span className="tx"><small>{l.label}</small><b>{val}</b></span><span className="ce-chg">Change</span></button>
                </div>
              );
            })}
          </Card>
          <Row label="Description" value={p.a.desc || 'Optional'} act="sheet" v="desc" send={p.send} />
          {p.a.book ? <Row label="Booking" value={p.a.book} act="sheet" v="book" send={p.send} /> : (
            <Card>
              <button type="button" className="ce-f gap" data-line="book" onClick={() => p.send('sheet', 'book')}>
                <span className="ce-tg"><span className="ce-add" aria-hidden="true"><Plus size={16} /></span></span>
                <span className="tx"><small>Booking</small><b>Do dancers book first?</b></span>
                <ChevronRight aria-hidden="true" size={18} />
              </button>
            </Card>
          )}
          {!p.a.free && p.a.book.startsWith('Yes') && <Row label="Joining late" value={p.a.join} act="sheet" v="join" send={p.send} />}
          {!p.a.free && !p.f.noAccess && !p.f.manager && <Row label="Raffle" value={p.a.raffle === 'On' ? 'On, one free class' : 'Off'} act="sheet" v="raffle" send={p.send} />}
          {p.f.from && <Lnk act="redo" send={p.send}>{p.f.from === 'flyer' ? 'Try another photo' : 'Try another link'}</Lnk>}
          {p.f.signed && <Lnk act="go" v="drafts" send={p.send}>Finish later</Lnk>}
        </>}
      </Frame>
    );
  },
  name: (p) => (
    <Ask id="name" p={p} title="What is your course called?" why={WHY.name(p.a)}>
      <Box k="name" label="Course name" ph="For example Bachata for Beginners" p={p} />
      <M>{p.a.name.length >= 80 ? 'That is the most: 80 letters.' : `${p.a.name.length} of 80 letters`}</M>
    </Ask>
  ),
  first: (p) => {
    const picks = p.a.often === 'Dates I pick';
    const card = (c: 1 | 2) => (
      <Card variant="padded" className="ce-card">
        <div className="ce-two">
          <label><H>Starts</H><Hint empty={!(c === 1 ? p.a.t1s : p.a.t2s)} words="Tap"><Box k={c === 1 ? 't1s' : 't2s'} label="Start time" type="time" p={p} /></Hint></label>
          <label><H>Ends</H><Hint empty={!(c === 1 ? p.a.t1e : p.a.t2e)} words="Tap"><Box k={c === 1 ? 't1e' : 't2e'} label="End time" type="time" p={p} /></Hint></label>
        </div>
        {!picks && <div className="ce-days">{DAYS.map((d, i) => <button key={d} type="button" aria-pressed={(c === 1 ? p.a.days : p.a.days2).includes(i)} onClick={() => p.send(`day${c}`, i)}>{d}</button>)}</div>}
        {!picks && <M><b>{(c === 1 ? p.a.days : p.a.days2).map((d) => DAYS[d]).join(', ') || 'No day yet'}</b> at this time</M>}
        {c === 2 && <Lnk act="same" send={p.send}>Remove this time</Lnk>}
      </Card>
    );
    return (
      <Ask id="first" p={p} title={picks ? 'What time is class?' : 'Which days, and what time?'} why={WHY.first(p.a)}>
        {p.f.past && <Err>The dates on your flyer are over. Say which days it runs now.</Err>}
        {card(1)}
        {!picks && (p.a.own ? card(2) : <button type="button" className="ce-dashed" onClick={() => p.send('own')}>+ A day at a different time</button>)}
      </Ask>
    );
  },
  many: (p) => {
    const picks = p.a.often === 'Dates I pick';
    const list = classes(p.a);
    return (
      <Ask id="many" p={p} title={picks ? 'Which dates?' : 'How many classes?'} why={p.f.past ? 'Pick a first class date that has not passed.' : WHY.many(p.a)}>
        {!picks && <>
          <div className="ce-step"><button type="button" aria-label="One class fewer" disabled={p.a.n <= 2} onClick={() => p.send('num', p.a.n - 1)}>&minus;</button><b>{p.a.n || '?'}</b><button type="button" aria-label="One class more" disabled={p.a.n >= 16} onClick={() => p.send('num', Math.max(2, p.a.n + 1))}>+</button></div>
          <Chips list={['4', '6', '8', '12']} on={[String(p.a.n)]} act="num" send={p.send} />
          <M>From 2 to 16.</M>
          <H>First class</H>
          <Hint empty={!p.a.start} words="Pick the date"><input className="p3-ob-inp" type="date" aria-label="First class" value={p.a.start} min={p.today} onChange={(e) => p.send('set:start', e.target.value)} /></Hint>
        </>}
        <H>How often?</H>
        <Chips list={OFTEN} on={[p.a.often]} act="often" send={p.send} />
        {picks && <>
          {p.a.picked.map((d) => <Row key={d} label={day(d)} value="Remove" act="drop" v={d} send={p.send} />)}
          <button type="button" className="ce-dashed" disabled={p.a.picked.length >= 16} onClick={() => p.send('sheet', 'date')}>+ Add a date</button>
        </>}
        {!picks && !p.a.days.length && !p.a.days2.length && <><M>No class days yet.</M><Lnk act="go" v="first" send={p.send}>Pick the days</Lnk></>}
        {!picks && list.length > 0 && <>
          <H>Your classes</H>
          <M>Tap a class to change only that one.</M>
          {weeks(p.a).map((w) => (
            <div key={w.week} className="ce-week">
              <div className="ce-wk"><b>Week {w.week + 1} &middot; from {day(w.from)}</b><Lnk act="skipw" v={w.week} send={p.send}>{w.skip ? 'Put back' : 'Skip this week'}</Lnk></div>
              {w.skip ? <M>No classes this week.</M> : w.items.map((c) => <Row key={c.date} label={`Class ${list.findIndex((x) => x.date === c.date) + 1} \u00b7 ${day(c.at)}`} sub={`${c.changed ? 'Changed: ' : ''}${span(c.s, c.e)}`} value="Change" act="one" v={c.date} send={p.send} />)}
            </div>
          ))}
        </>}
      </Ask>
    );
  },
  venue: (p) => {
    const all = p.lists.venues;
    const mine = (v: Venue) => (p.a.venueId ? v.id === p.a.venueId : v.name === p.a.venue);
    const add = <Row label="Not there? Add a venue" sub="Name, and postcode or map link" act="go" v="addvenue" send={p.send} />;
    const hit = all.filter((v) => `${v.name} ${v.line}`.toLowerCase().includes(p.a.q.toLowerCase()));
    return (
      <Ask id="venue" p={p} title="Where is it?" why={WHY.venue(p.a)} below={p.f.err ? add : null}>
        <Box k="q" label="Venue name or postcode" p={p} />
        {p.f.noAccess && <M>You can pick a venue now. A new one is made when you publish.</M>}
        {p.a.venue && !hit.some(mine) && <Row label={p.a.venue} sub={all.find(mine)?.line || (p.a.venueId ? undefined : p.a.vpost) || 'Yours'} on send={p.send} />}
        {hit.length === 0 && <M>No venue matches. Add it below.</M>}
        {hit.slice(0, 20).map((v) => <Row key={v.id ?? v.name} label={v.name} sub={v.line} act="pickvenue" v={v} on={mine(v)} send={p.send} />)}
        {hit.length > 20 && <M>Showing 20 of {hit.length}. Type to narrow it.</M>}
        {add}
      </Ask>
    );
  },
  addvenue: (p) => (
    <Frame id="addvenue" p={p} title="Add a venue" foot={<><Btn act={p.near ? 'sheet' : 'addmine'} v={p.near ? 'same' : undefined} send={p.send} off={!!VENUE_WHY(p.a)}>Use this venue</Btn>{VENUE_WHY(p.a) && <p className="ce-why">{VENUE_WHY(p.a)}</p>}</>}>
      <Box k="vname" label="Venue name" p={p} />
      <Box k="vpost" label="Postcode or map link" p={p} />
    </Frame>
  ),
  price: (p) => (
    <Ask id="price" p={p} title="How much is the whole course?" why={WHY.price(p.a)}>
      {p.f.noAccess && <M>Only the page owner can add a raffle. Everything else here is yours.</M>}
      <div className="ce-two">
        {p.a.free ? <div className="p3-ob-inp ce-center">No charge</div> : <Box k="amt" label="&pound; amount" ph={'\u00a3 amount'} mode="decimal" p={p} />}
        <Btn act="free" line send={p.send}>Free</Btn>
      </div>
      {!p.a.free && (p.a.one ? <><H>One class</H><Box k="amt1" label="Amount for one class" ph={'\u00a3 for one class'} mode="decimal" p={p} /><Lnk act="one1" send={p.send}>Remove the one class amount</Lnk></> : <Lnk act="one1" send={p.send}>+ Add an amount for one class</Lnk>)}
    </Ask>
  ),
  pay: (p) => (
    <Ask id="pay" p={p} title="How do dancers pay?" why={WHY.pay(p.a) || (p.a.pay.includes('Booking link') ? WHY.link(p.a) : '')}>
      <Chips list={PAY} on={p.a.pay} act="pay" send={p.send} />
      {p.a.pay.includes('Booking link') && <><H>Booking link</H><Box k="link" label="Booking link" ph="https://" mode="url" p={p} /><M>Your own link is free during launch. This may change later.</M></>}
      <M>Pick every way that works.</M>
    </Ask>
  ),
  photo: (p) => (
    <Ask id="photo" p={p} title="Add a photo" why={WHY.photo(p.a)}>
      {p.problem && <Err>{p.problem}</Err>}
      <button type="button" className={`ce-photo${p.a.photo ? ' got' : ''}`} style={p.a.photo && p.photoUrl ? { backgroundImage: `url("${p.photoUrl}")` } : undefined} aria-label={p.a.photo ? 'Your photo, tap to change it' : undefined} onClick={() => p.send('photo', true)}>{p.f.busy ? <>Uploading&hellip;</> : p.a.photo ? (p.photoUrl ? '' : 'Your photo') : '+ Add a photo'}</button>
      {p.a.photo && <Lnk act="photo" v={false} send={p.send}>Remove photo</Lnk>}
      <M>Your flyer or a class photo. Under 10 MB.</M>
    </Ask>
  ),
  level: (p) => (
    <Frame id="level" p={p} title="What level is it?" foot={<Btn act="keep" send={p.send} busy={p.f.busy}>Save</Btn>}>
      {waiting(p) ? <State p={p} /> : <>
        {p.f.noAccess && <Err>You cannot change this course. Ask the page owner.</Err>}
        <Chips list={LEVELS} on={p.a.level ? [p.a.level] : []} act="level" send={p.send} />
      </>}
    </Frame>
  ),
  teacher: (p) => {
    const all = p.lists.people;
    const me = p.meName ?? 'Maria';
    const hit = p.a.q ? all.filter((x) => x.toLowerCase().includes(p.a.q.toLowerCase())) : p.f.many || p.f.empty ? all : [];
    return (
      <Frame id="teacher" p={p} title="Who teaches?" foot={<Btn act="keep" send={p.send} busy={p.f.busy}>Save</Btn>}>
        {waiting(p) ? <State p={p} layout="list" /> : <>
          <Row label="I teach it" value={p.a.teachers.includes(me) ? <Check aria-label="Chosen" size={18} /> : undefined} act="teach" v={me} on={p.a.teachers.includes(me)} send={p.send} />
          {p.a.teachers.filter((t) => t !== me).map((t) => <Row key={t} label={t} value="Remove" act="teach" v={t} send={p.send} />)}
          {p.soloTeach ? <Row label="Another teacher" sub="Add them in Edit" act="editor" send={p.send} /> : p.f.noAccess ? <M>Search opens once your course is live.</M> : <>
            <Box k="q" label="Search for another teacher by name" p={p} />
            {hit.filter((x) => !p.a.teachers.includes(x)).slice(0, 20).map((x) => <Row key={x} label={x} act="teach" v={x} send={p.send} />)}
            {hit.length > 20 && <M>Showing 20 of {hit.length}. Type to narrow it.</M>}
            {(p.a.q || p.f.empty) && !hit.length && <M>{p.a.q ? 'Nobody by that name has a page yet. They can be added by us later.' : 'No teachers to pick yet. Tap \u201cI teach it\u201d, or add one later.'}</M>}
          </>}
        </>}
      </Frame>
    );
  },
  email: (p) => (
    <Frame id="email" p={p} title={'What\u2019s your email?'} foot={<><Btn act="go" v="code" send={p.send} off={p.f.off || p.f.noAccess || !isEmailShape(p.a.me)} busy={p.f.load}>{p.f.load ? <>Sending&hellip;</> : 'Email me a code'}</Btn>{p.f.off && <p className="ce-why">No signal. This needs internet. Your course is kept.</p>}{!isEmailShape(p.a.me) && <p className="ce-why">{NEED_EMAIL}</p>}</>}>
      {p.f.err ? <State p={p} /> : <>
        <M>We send you a code. No password. Your course is kept.</M>
        <Box k="me" label="Your email" p={p} type="email" />
        {p.f.noAccess && <Err>This email cannot publish. Use another, or message us. Your course is kept.</Err>}
        {p.f.slow && <Kit><SlowSignal onRetry={() => p.send('retry')} /></Kit>}
        {p.consent ?? <ConsentLine lead="By going on you agree to our" />}
      </>}
    </Frame>
  ),
  page: (p) => (
    <Frame id="page" p={p} title="Name your page" foot={<><Btn act="pagenext" send={p.send} busy={p.f.busy} off={p.f.off || !!PAGE_WHY(p.a)}>Next</Btn>{PAGE_WHY(p.a) && <p className="ce-why">{PAGE_WHY(p.a)}</p>}</>}>
      {p.f.surname && <Err>That name is taken. Try adding your surname.</Err>}
      <M>The name dancers see on the calendar.</M>
      <Box k="pname" label="Your name or school name" p={p} />
      <Box k="town" label="Town or city" p={p} />
    </Frame>
  ),
  match: (p) => (
    <Frame id="match" p={p} title="Is this you?" foot={<Btn act="rename" send={p.send} busy={p.f.busy}>Use another name</Btn>}>
      <M>Someone already manages a page called {p.a.pname}. Your course is kept, not live yet.</M>
      <Lnk act="join" send={p.send}>It is mine, ask to join</Lnk>
    </Frame>
  ),
  waiting: (p) => (
    <Frame id="waiting" p={p} title="We are checking" foot={<Btn act="home" send={p.send}>Go to home</Btn>}>
      <M>Your course is not live yet. We will email you. It is kept and waits for you.</M>
    </Frame>
  ),
  pic: (p) => (
    <Frame id="pic" p={p} title="Your logo or photo" foot={<><Btn act="golive" send={p.send} off={p.f.off || !p.a.pic} busy={p.f.busy}>{p.f.busy ? <>Publishing&hellip;</> : 'Publish my course'}</Btn>{!p.a.pic && <p className="ce-why">Add your photo.</p>}</>}>
      <M>Dancers see who runs the course.</M>
      <button type="button" className={`ce-photo${p.a.pic ? ' got' : ''}`} style={p.a.pic && p.pagePhotoUrl ? { backgroundImage: `url("${p.pagePhotoUrl}")` } : undefined} aria-label={p.a.pic && p.pagePhotoUrl ? 'Your photo, tap to change it' : undefined} onClick={() => p.send('pic', true)}>{p.a.pic ? (p.pagePhotoUrl ? '' : 'Your face') : '+ Add your photo'}</button>
      {p.problem && <Err>{p.problem}</Err>}
    </Frame>
  ),
  pick: (p) => (
    <Frame id="pick" p={p} title="Which page is this for?" foot={<>
      <Btn act="golive" send={p.send} off={p.f.off || !p.a.page} busy={p.f.busy}>Publish my course</Btn>
      {!p.a.page && <p className="ce-why">Choose a page.</p>}
    </>}>
      {p.lists.pages.map((x) => <Row key={x.id ?? x.name} label={x.name} sub={x.kind} act="set:page" v={x.id ?? x.name} on={p.a.page === (x.id ?? x.name)} send={p.send} />)}
    </Frame>
  ),
  live: (p) => (
    <Frame id="live" p={p} noBack>
      <Lnk act="home" send={p.send}>&lsaquo; Home</Lnk>
      {waiting(p) ? <State p={p} layout="hero" /> : <>
        <div className="ce-cheer"><span aria-hidden="true">&#127881;</span><T>Your course is live</T></div>
        <CourseCard a={p.a} full url={p.photoUrl} page={p.pageName ?? p.lists.pages.find((x) => (x.id ?? x.name) === p.a.page)?.name ?? p.a.pname} />
        <Btn act="sheet" v="share" send={p.send}>Share it</Btn>
        <div className="ce-links"><Lnk act="go" v="seepage" send={p.send}>See the page</Lnk><Lnk act="go" v="edit" send={p.send}>Edit</Lnk><Lnk act="go" v="events" send={p.send}>My events</Lnk></div>
        <H>Two quick extras</H>
        <Row label="Level" sub={p.a.level || 'Helps dancers pick'} value={p.a.level ? 'Change' : 'Add'} act="go" v="level" send={p.send} />
        <Row label="Who teaches" sub={p.a.teachers.join(' and ') || 'Show the teacher'} value={p.a.teachers.length ? 'Change' : 'Add'} act="go" v="teacher" send={p.send} />
        {COURSE_CARD_SELLING && !p.a.free && <Card variant="padded" className="ce-card"><b>Get paid by card</b><M>See who paid, scan them in, send refunds.</M><Btn act="sheet" v="stripe" line send={p.send}>Take card payments</Btn></Card>}
      </>}
    </Frame>
  ),
  drafts: (p) => {
    const list = p.lists.drafts;
    return (
      <Frame id="drafts" p={p} title="Not finished yet">
        {waiting(p) ? <State p={p} layout="list" /> : list.length === 0 ? <Kit><EmptyState title="Nothing here." body="A course you have not published waits here." action={<Btn act="go" v="type" send={p.send}>Add a course</Btn>} /></Kit> : list.map((d, i) => (
          <Card key={d.id || i} variant="padded" className="ce-card">
            <b>{d.name}</b>
            <M>Course &middot; not published{d.past ? ' \u00b7 first date has passed' : ''}</M>
            <Btn act="carry" v={d.id} send={p.send}>Carry on</Btn>
            {!d.keep && <Lnk act="throw" v={d.id} send={p.send}>Throw away</Lnk>}
          </Card>
        ))}
      </Frame>
    );
  },
  seepage: (p) => (
    <Frame id="seepage" p={p} title={p.a.name}>
      <CourseCard a={p.a} full url={p.photoUrl} />
      {classes(p.a).map((c, i) => <Row key={c.date} label={`Class ${i + 1} \u00b7 ${day(c.at)}`} sub={span(c.s, c.e)} send={p.send} />)}
      {p.a.pay.includes('Booking link') && <Btn act="booklink" send={p.send}>Book all classes</Btn>}
    </Frame>
  ),
  edit: (p) => (
    <Frame id="edit" p={p} title="Edit your course" foot={<Btn act="go" v="live" send={p.send}>Done</Btn>}>
      <Card>
        {linesFor(p.a).map((l) => <SummaryRow key={l.k} label={l.label} sublabel={filled(l, p.a) || l.need} affordance="pencil" onPress={() => p.send('edit', l.k === 'link' ? 'pay' : l.k)} />)}
        <SummaryRow label="Level" sublabel={p.a.level || 'Add'} affordance="pencil" onPress={() => p.send('go', 'level')} />
        <SummaryRow label="Who teaches" sublabel={p.a.teachers.join(' and ') || 'Add'} affordance="pencil" onPress={() => p.send('go', 'teacher')} />
      </Card>
      <M>Nothing changes until you tap Save on a screen.</M>
    </Frame>
  ),
  events: (p) => (
    <Frame id="events" p={p} noBack>
      <T>Events</T>
      <Card><SummaryRow label={p.a.name} sublabel={`${day(classes(p.a)[0]?.at ?? p.a.start)} \u00b7 ${p.a.venue}`} value="Live" onPress={() => p.send('go', 'live')} /></Card>
      <Btn act="go" v="type" send={p.send}>Add</Btn>
      <nav className="r4-tabs r4-tabs-you ce-tabs" aria-label="Main" style={{ gridTemplateColumns: `repeat(${r4TabsFor(p.f.manager ? 'manager' : 'owner').length}, minmax(0, 1fr))` }}>
        {r4TabsFor(p.f.manager ? 'manager' : 'owner').map((t) => <button key={t} type="button" className="r4-tab" aria-current={t === 'events' ? 'page' : undefined} onClick={t === 'events' ? undefined : () => p.send('tab', t)}>{R4_TAB_WORD[t]}</button>)}
      </nav>
    </Frame>
  ),
};

function CodeAsk({ id, p }: { id: string; p: P }) {
  return (
    <Frame id={id} p={p} title="Check your email" foot={<><Btn act="authed" v={id} send={p.send} off={p.f.off || p.f.noAccess || !/^\d{6}$/.test(p.a.code.replace(/\s/g, ''))} busy={p.f.load}>{p.f.load ? <>Checking&hellip;</> : 'Next'}</Btn>{p.f.off && <p className="ce-why">No signal. This needs internet. Your course is kept.</p>}</>}>
      {p.f.err && !p.f.expired ? <State p={p} /> : <>
        <M>Type the code we sent to {p.a.me}.</M>
        <Box k="code" label="6 numbers" mode="numeric" p={p} />
        {p.f.expired && <Err>That code is too old. Send a new one.</Err>}
        {p.f.noAccess && <Err>That email cannot be used here. Use another. Your course is kept.</Err>}
        {p.f.resent && <M>We sent a new code. Use the newest email. You can ask again in 60 seconds.</M>}
        {p.f.slow && <Kit><SlowSignal onRetry={() => p.send('retry')} /></Kit>}
        <Lnk act="resend" send={p.send}>Send it again</Lnk>
      </>}
    </Frame>
  );
}

function OneClass({ p }: { p: P }) {
  const list = classes(p.a);
  const c = list.find((x) => x.date === p.one) ?? list[2] ?? list[0];
  const [v, setV] = useState({ date: c?.at ?? '', s: c?.s ?? '', e: c?.e ?? '' });
  if (!c) return <M>Pick the class days first.</M>;
  const box = (k: 'date' | 's' | 'e', type: string, label: string) => <input className="p3-ob-inp" type={type} min={type === 'date' ? p.today : undefined} aria-label={label} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />;
  return (
    <>
      <M>Class {list.indexOf(c) + 1} &middot; {day(c.at)}. Only this class changes.</M>
      <H>Day</H>
      {box('date', 'date', 'This class day')}
      <div className="ce-two"><label><H>Starts</H>{box('s', 'time', 'This class starts')}</label><label><H>Ends</H>{box('e', 'time', 'This class ends')}</label></div>
      <Btn act="saveone" v={{ key: c.date, to: v, usual: c.usual }} off={!v.date || v.date < p.today || !v.s || !v.e || badTimes(v.s, v.e)} send={p.send}>Save this class</Btn>
      {badTimes(v.s, v.e) && <M>{ENDS_BEFORE}</M>}
      {c.changed && <Lnk act="unodd" v={c.date} send={p.send}>Put it back</Lnk>}
      {p.a.often !== 'Dates I pick' && <><Lnk act="skipw" v={c.week} send={p.send}>Skip this whole week</Lnk><M>Missed classes are added at the end.</M></>}
    </>
  );
}

/** Dates I pick: one more date. */
function OneMoreDate({ p }: { p: P }) {
  const [date, setDate] = useState('');
  const taken = p.a.picked.includes(date);
  return (
    <>
      <input className="p3-ob-inp" type="date" aria-label="Class date" value={date} min={p.today} onChange={(e) => setDate(e.target.value)} />
      {taken && <M>That date is already on the list.</M>}
      <Btn act="adddate" v={date} off={!date || date < p.today || taken} send={p.send}>Add this date</Btn>
    </>
  );
}

export function Sheet({ p }: { p: P }) {
  const { a, send, sheet } = p;
  const shut = () => send('shut');
  const [title, body]: [string, ReactNode] = ({
    desc: ['What should dancers know?', <><textarea className="p3-ob-inp" aria-label="Description" maxLength={600} value={a.desc} placeholder="Type here" onChange={(e) => send('set:desc', e.target.value)} /><p className="ce-why">{a.desc.length} of 600</p><Btn act="shut" send={send}>Save</Btn></>],
    book: ['Do dancers need to book first?', <Chips list={['Yes, book first', 'No, just turn up']} on={[a.book]} act="set:book" send={send} />],
    join: ['Can people join after the first class?', <><Chips list={['Yes, any time', 'Yes, for the first few classes', 'No, from the first class only']} on={[a.join]} act="set:join" send={send} />{a.join.startsWith('Yes, for') && <><H>Up to class</H><div className="ce-step"><button type="button" aria-label="Earlier class" onClick={() => send('upto', -1)}>&minus;</button><b>{a.upto}</b><button type="button" aria-label="Later class" onClick={() => send('upto', 1)}>+</button></div></>}<M>Late joiners pay the full amount.</M></>],
    raffle: ['Raffle', <><Chips list={['On', 'Off']} on={[a.raffle]} act="set:raffle" send={send} /><M>A raffle winner can come to class 1 free.</M></>],
    one: ['This class only', <OneClass p={p} />],
    date: ['Which date?', <OneMoreDate p={p} />],
    again: ['Start again?', <><M>This clears everything you typed.</M><Btn act="wipe" send={send}>Yes, clear it</Btn></>],
    same: ['Is it the same place?', <><M><b>{p.near?.name}</b>, {p.near?.line} is close to the address you typed.</M><Btn act="usesame" send={send}>Yes, use that one</Btn><Lnk act="addmine" send={send}>No, add mine</Lnk></>],
    share: ['Share your course', <>{p.f.err || p.f.noCopy ? <Err>The link did not copy. Tap and hold it below.</Err> : null}<M>{p.lists.link}</M><Btn act="whatsapp" send={send}>Send on WhatsApp</Btn><Lnk act="copy" send={send}>Copy link</Lnk></>],
    copied: ['Link copied', <M>Paste it anywhere.</M>],
    twin: ['Is this you?', <><M>We already list a teacher with your name.</M><Btn act="nottwin" send={send}>No, that is someone else</Btn><Lnk act="istwin" send={send}>Yes, that is me</Lnk></>],
    throw: ['Throw this course away?', <><M>This cannot be undone.</M><Btn act="thrown" send={send}>Yes, throw it away</Btn></>],
    stripe: ['Sell tickets in the app', <><M>Dancers pay by card. Money goes to your bank. About 5 minutes to set up.</M><Btn act="stripe" send={send}>Connect Stripe</Btn></>],
    note: ['In the live app', <M>{p.note}</M>],
  } as Record<string, [string, ReactNode]>)[sheet];
  return <ObSheet title={title} theme="light" onClose={shut} testId="ce-sheet">{body}</ObSheet>;
}
