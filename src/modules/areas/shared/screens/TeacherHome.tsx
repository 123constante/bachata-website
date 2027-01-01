// Teacher home (/account/t) and DJ home (/account/dj), "three doors": shows only what it is given.
// One thing at a time: one main thing and one orange button, then up to three doors.
// Order: finish (hidden), wait, tell, add what is needed, share.
import type { ReactNode } from 'react';
import type { DetailRow } from '@/lib/areaPaths';
import { CalendarDays, Link2 } from 'lucide-react';
import { Face, Go, Quiet, Ring, Skeleton, StateCard, BLOCKED } from '../look/parts';
import { WORDS, gigWhen, type Gig, type Role as TeachRole } from '../look/words';

export type HomeState = 'ready' | 'loading' | 'error' | 'signedOut' | 'noProfile' | 'notAdded' | 'saidNo';
/** The one orange button: finish = page hidden; tell = share the next event; needed = a go-live detail is missing; page = share my page; wait = the line-ups are on their way, so not chosen yet. */
export type HomeMain = 'finish' | 'tell' | 'needed' | 'page' | 'wait';

/** Why the page is hidden: the photo or city is missing, the role was chosen but its details are not saved yet, or both. */
export type HiddenWhy = 'photo' | 'role' | 'both';
/** What a DJ page misses first. null = both are saved (or not a DJ); undefined = the details are not read, so nothing is said. */
export type DjNeed = 'dj-name' | 'music' | null | undefined;

/** What the states that stand in for a whole screen need. */
export interface AreaGateProps {
  role: TeachRole;
  state: HomeState;
  onRetry: () => void;
  onSignIn: () => void;
  onFinishDancer: () => void;
  onMessage: () => void;
  onAdd: () => void;
  onSkip: () => void;
  skipping: boolean;
}

export interface TeacherHomeProps extends AreaGateProps {
  name: string;
  photo?: string;
  /** null = the page details did not load. */
  pageLive: boolean | null;
  /** Read only while the page is hidden. */
  hiddenWhy: HiddenWhy;
  measure: { filled: number; total: number };
  /** true = the details did not load. */
  detailsFailed?: boolean;
  /** DJ only: what the page misses first. */
  djNeed?: DjNeed;
  gigs: Gig[];
  gigsState: 'ready' | 'loading' | 'error';
  /** How many dates in all (the My classes door). */
  dates: number;
  main: HomeMain;
  onTell: () => void;
  onDetails: () => void;
  /** One row of Edit details, on its own screen. */
  onRow: (row: DetailRow) => void;
  onShare: () => void;
  onClasses: () => void;
  onOpenGig: (g: Gig) => void;
}

/** A DJ page is switched on by saving a DJ detail (save_my_role_v1), never by the photo or the city. */
export const DJ_NEED = {
  'dj-name': { what: 'your DJ name', button: 'Add my DJ name' },
  music: { what: 'the music you play', button: 'Add my music' },
} as const;

const areaWord = (role: TeachRole) => (role === 'dj' ? 'DJ' : 'teacher');
const listTitle = (role: TeachRole) => (role === 'dj' ? 'My events' : 'My classes');

/** The screen that stands in for any teacher or DJ area screen that cannot show yet; null when it can. */
export function areaGate(p: AreaGateProps): JSX.Element | null {
  const wrap = (body: ReactNode, cream?: boolean) => (
    <div data-testid="teacher-home" className={cream ? 'th3-cream' : undefined}><div className="th-col th3-body">{body}</div></div>
  );
  if (p.state === 'signedOut') return wrap(<StateCard {...BLOCKED.signedOut} onAction={p.onSignIn} testid="blocked" />);
  if (p.state === 'noProfile') {
    return wrap(
      <div className="th3-fill" data-testid="blocked">
        <div><h1 className="th3-big th3-left">{BLOCKED.noProfile.title}</h1><p className="th3-line th3-under">{BLOCKED.noProfile.line}</p></div>
        <div className="th3-foot">
          <Go onClick={p.onFinishDancer}>{BLOCKED.noProfile.action}</Go>
          <Quiet center onClick={p.onMessage}>Message us</Quiet>
        </div>
      </div>, true,
    );
  }
  if (p.state === 'loading') {
    return wrap(
      <div role="status" aria-label={`Loading your ${areaWord(p.role)} area`} className="th3-stack">
        <p className="th3-line th3-mid">Loading your {areaWord(p.role)} area</p>
        <div className="th-card th3-rows" aria-hidden="true"><div /><div /><div /></div>
      </div>,
    );
  }
  if (p.state === 'error') {
    return wrap(
      <div className="th3-stack" data-testid="error">
        <div><h1 className="th3-big th3-left">This page did not load</h1><p className="th3-line th3-under">Check your connection, then try again.</p></div>
        <Go onClick={p.onRetry}>Try again</Go>
      </div>,
    );
  }
  if (p.state === 'notAdded') {
    return wrap(
      <div className="th3-fill" data-testid="not-added">
        <div className="th3-one">
          <span className="th3-ring th3-ring-add" aria-hidden="true">+</span>
          <h1 className="th3-big">You have no {areaWord(p.role)} area yet</h1>
          <p className="th3-line">{p.role === 'dj' ? 'The DJ area is a separate space for people who play music at events.' : 'The teacher area is a separate space for people who teach. Your dancer area stays as it is.'}</p>
        </div>
        <div className="th3-foot">
          <Go onClick={p.onAdd} disabled={p.skipping} testid="add-area">Add my {areaWord(p.role)} area</Go>
          <Quiet center onClick={p.onSkip} disabled={p.skipping} testid="skip-area">{p.skipping ? <>Saving&hellip;</> : 'Skip for now'}</Quiet>
        </div>
      </div>,
    );
  }
  if (p.state === 'saidNo') {
    return wrap(
      <div className="th3-fill" data-testid="not-added">
        <div><h1 className="th3-big th3-left">You said no</h1><p className="th3-line th3-under">Not added</p></div>
        <div className="th3-foot"><Go onClick={p.onAdd} testid="add-area">Add my {areaWord(p.role)} area</Go></div>
      </div>,
    );
  }
  return null;
}

/** A centred "add this" or "send your page" block: ring, big words, one line. */
const Hero = ({ ring, title, line }: { ring: ReactNode; title: string; line: string }) => (
  <div className="th3-one"><span className="th3-ring" aria-hidden="true">{ring}</span><h1 className="th3-big">{title}</h1><p className="th3-line">{line}</p></div>
);

export function TeacherHome(p: TeacherHomeProps) {
  const gate = areaGate(p);
  if (gate) return gate;

  const w = WORDS[p.role];
  const dj = p.role === 'dj';
  const next = p.gigs[0];
  const later = p.gigs.find((g) => g.hasPage);
  const noDetails = p.pageLive === null || !!p.detailsFailed;
  // A DJ whose details did not load: no advice, only Try again.
  const finish = p.main === 'finish' && !(dj && p.djNeed === undefined);
  const need = p.djNeed ? DJ_NEED[p.djNeed] : null;
  // A teacher with no photo or city: All my details. Only the role unsaved: saving the city again shows the page.
  // A DJ: the detail that is missing. Nothing missing: the role itself is off, which only we can see.
  const needsPhoto = finish && !dj && p.hiddenWhy !== 'role';
  const tellQuiet = later ? <Quiet center onClick={p.onTell} testid="tell-quiet">{w.tell}</Quiet> : null;

  let body: ReactNode;
  let shareDoor = true;
  let classesDoor = p.gigsState === 'ready';
  let profileDoor = !noDetails;
  let doors = true;

  if (finish) {
    body = (
      <>
        <div data-testid="hidden-line">
          <h1 className="th3-big th3-left">Your page is hidden.</h1>
          <p className="th3-line th3-under">{needsPhoto ? `Add your photo and city, so ${w.people} can find you.` : need ? `Add ${need.what}, so ${w.people} can find you.` : dj ? 'Change one DJ detail and save it. Still hidden? Message us.' : `Check your city and save it again, so ${w.people} can find you.`}</p>
        </div>
        <Go onClick={p.djNeed ? () => p.onRow(p.djNeed!) : needsPhoto || dj ? p.onDetails : () => p.onRow('city')} testid="main">{need ? need.button : needsPhoto ? 'All my details' : 'Finish your page'}</Go>
        {dj && !need ? <Quiet center onClick={p.onMessage}>Message us</Quiet> : null}
        {tellQuiet}
      </>
    );
    shareDoor = false;
    profileDoor = false;
    classesDoor = classesDoor && p.gigs.length > 0;
    doors = needsPhoto;
  } else if (noDetails) {
    body = (
      <>
        <h1 className="th3-big th3-left" data-testid="details-error">Your page details did not load.</h1>
        <Go onClick={p.onRetry} testid="main">Try again</Go>
      </>
    );
    classesDoor = classesDoor && p.gigs.length > 0;
  } else if (p.gigsState === 'loading') {
    body = (
      <div role="status" aria-label="Loading your line-ups" className="th3-stack">
        <div className="th-skel" style={{ height: 130 }} />
        <div className="th-skel" style={{ height: 56, borderRadius: 999 }} data-testid="main-loading" />
      </div>
    );
  } else if (p.gigsState === 'error') {
    body = (
      <>
        <div className="th3-one" data-testid="lineup-error"><p className="th3-when" aria-hidden="true">&ndash;</p><p className="th3-line">Your line-ups did not load.</p></div>
        <Go onClick={p.onRetry} testid="main">Try again</Go>
      </>
    );
  } else if (next) {
    const label = dj ? 'Your next event' : 'Your next class';
    body = (
      <>
        <div className="th3-hero" data-testid="hero">
          <p className="th3-eye">{label}</p>
          <h1 className="th3-when">{gigWhen(next)}</h1>
          {next.hasPage
            ? <button type="button" className="th3-evt" onClick={() => p.onOpenGig(next)} data-testid="next-event">{next.event} &rsaquo;</button>
            : <><p className="th3-evt">{next.event}</p><p className="th3-line">No page to share for this one yet.</p></>}
        </div>
        {next.hasPage
          ? <Go onClick={p.onTell} testid="main">{w.tell}</Go>
          : later
            ? <><Go onClick={p.onTell} testid="main">Share {gigWhen(later)}: {later.event}</Go><Quiet center onClick={p.onShare} testid="share-quiet">Share my page</Quiet></>
            : <Go onClick={p.onShare} testid="main">Share my page</Go>}
      </>
    );
    // The button on this screen already shares the page.
    if (!next.hasPage) shareDoor = false;
  } else if (p.main === 'needed') {
    const title = !dj ? 'Add the styles you teach' : p.djNeed === 'music' ? 'Add the music you play' : 'Add your DJ name and music';
    body = (
      <>
        <Hero ring={dj ? <>&#127911;</> : <>&#128131;</>} title={title} line={dj ? 'So organisers can book you.' : 'So students know what you teach.'} />
        <Go onClick={() => p.onRow(p.djNeed ?? (dj ? 'dj-name' : 'styles'))} testid="main">{need ? need.button : dj ? 'Add my DJ name' : 'Add my styles'}</Go>
      </>
    );
  } else {
    body = (
      <>
        <Hero ring={<Face photo={p.photo} name={p.name} className="th3-face" />} title="Send your page to organisers" line="No line-ups yet. When an organiser adds you to a line-up, it shows here." />
        {p.pageLive ? <p className="th-tag th3-tag" data-tone="ok">Your page is live</p> : null}
        <Go onClick={p.onShare} testid="main">Share my page</Go>
      </>
    );
    shareDoor = false;
  }

  const left = Math.max(0, p.measure.total - p.measure.filled);
  const list: ReactNode[] = [];
  if (classesDoor) {
    list.push(p.gigs.length ? (
      <button key="classes" type="button" className="th3-door" onClick={p.onClasses} data-testid="door-classes">
        <span className="th3-top"><span className="th3-num" data-testid="count">{p.dates}</span></span>
        <b>{listTitle(p.role)}</b><small>{p.dates === 1 ? 'date coming up' : 'dates coming up'}</small>
      </button>
    ) : (
      <div key="classes" className="th3-door th3-off" data-testid="door-classes">
        <span className="th3-top"><span className="th3-ico" aria-hidden="true"><CalendarDays size={22} /></span></span>
        <b>{listTitle(p.role)}</b><small>None yet</small>
      </div>
    ));
  }
  if (shareDoor) {
    list.push(
      <button key="share" type="button" className="th3-door" onClick={p.onShare} data-testid="door-share">
        <span className="th3-top"><span className="th3-ico" aria-hidden="true"><Link2 size={22} /></span></span>
        <b>Share my page</b>{noDetails ? null : <small className={p.pageLive ? 'th3-ok' : 'th3-warn'}>{p.pageLive ? 'Live' : 'Hidden'}</small>}
      </button>,
    );
  }
  if (profileDoor) {
    list.push(
      <button key="profile" type="button" className="th3-door" onClick={p.onDetails} data-testid="edit">
        <span className="th3-top"><Ring filled={p.measure.filled} total={p.measure.total} size={48}><Face photo={p.photo} name={p.name} className="th3-face-s" /></Ring></span>
        <b>My profile</b><small className={left ? 'th3-warn' : 'th3-ok'} data-testid="measure">{left ? `${left} left` : 'All done'}</small>
      </button>,
    );
  }

  return (
    <div data-testid="teacher-home">
      <div className="th-col th3-body">
        {body}
        {doors && list.length ? <div className="th3-doors" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>{list}</div> : null}
      </div>
    </div>
  );
}
