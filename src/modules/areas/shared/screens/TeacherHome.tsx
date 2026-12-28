// Teacher home (/account/t) and DJ home (/account/dj): shows only what it is given.
// One job: tell people where you are on next. One orange button, picked by `main`.
import { ArrowUpRight, ChevronRight, GraduationCap, Headphones, Plus, Share2 } from 'lucide-react';
import { Face, Go, Quiet, Ring, Skeleton, StateCard, Tag, BLOCKED } from '../look/parts';
import { WORDS, gigWhen, moreDates, type Gig, type Role as TeachRole } from '../look/words';

export type HomeState = 'ready' | 'loading' | 'error' | 'signedOut' | 'noProfile' | 'notAdded' | 'saidNo';
/** The one orange button: finish = page hidden; tell = share the next event; needed = a go-live detail is missing; page = share my page; wait = the line-ups are on their way, so not chosen yet. */
export type HomeMain = 'finish' | 'tell' | 'needed' | 'page' | 'wait';

/** Why the page is hidden: the photo or city is missing, the role was chosen but its details are not saved yet, or both. */
export type HiddenWhy = 'photo' | 'role' | 'both';

export interface TeacherHomeProps {
  role: TeachRole;
  state: HomeState;
  name: string;
  photo?: string;
  /** null = the page details did not load. */
  pageLive: boolean | null;
  /** Read only while the page is hidden. */
  hiddenWhy: HiddenWhy;
  measure: { filled: number; total: number; line: string; next: string | null };
  /** true = the details did not load (the rest of the screen still shows). */
  detailsFailed?: boolean;
  gigs: Gig[];
  gigsState: 'ready' | 'loading' | 'error';
  /** How many dates in all (the big number). */
  dates: number;
  showAll: boolean;
  main: HomeMain;
  onMain: () => void;
  onTell: () => void;
  onEdit: () => void;
  onSeePage: () => void;
  onShareGig: (g: Gig) => void;
  onOpenGig: (g: Gig) => void;
  onShowAll: () => void;
  onRetry: () => void;
  onSignIn: () => void;
  onFinishDancer: () => void;
  onAdd: () => void;
}

const FIRST = 10;

export function TeacherHome(p: TeacherHomeProps) {
  const w = WORDS[p.role];
  // No back link, area label or title here: the bar above already says which area this is.
  const wrap = (body: JSX.Element) => <div data-testid="teacher-home"><div className="th-col th-body">{body}</div></div>;

  if (p.state === 'signedOut') return wrap(<StateCard {...BLOCKED.signedOut} onAction={p.onSignIn} testid="blocked" />);
  if (p.state === 'noProfile') return wrap(<StateCard {...BLOCKED.noProfile} onAction={p.onFinishDancer} testid="blocked" />);
  if (p.state === 'loading') return wrap(<Skeleton rows={4} label={`Loading your ${p.role === 'dj' ? 'DJ' : 'Teacher'} details`} />);
  if (p.state === 'error') return wrap(<StateCard title="Your areas did not load" line="Check your connection, then try again." action="Try again" onAction={p.onRetry} testid="error" />);
  if (p.state === 'notAdded' || p.state === 'saidNo') {
    const Icon = p.role === 'dj' ? Headphones : GraduationCap;
    return wrap(
      <div className="th-card" data-testid="not-added">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <span className="th-area-ico"><Icon size={22} aria-hidden="true" /></span>
          <Tag>{p.state === 'saidNo' ? 'You said no' : 'Not added'}</Tag>
        </div>
        <p className="th-hero-title">{p.role === 'dj' ? 'You have no DJ area yet' : 'You have no teacher area yet'}</p>
        <p className="th-hero-line">{p.role === 'dj' ? 'The DJ area is a separate space for people who play music at events. Your dancer area stays as it is.' : 'The teacher area is a separate space for people who teach. Your dancer area stays as it is.'}</p>
        <Go onClick={p.onAdd} testid="add-area"><Plus size={20} aria-hidden="true" />{p.role === 'dj' ? 'Add my DJ area' : 'Add my teacher area'}</Go>
      </div>,
    );
  }

  const roleDetails = p.role === 'dj' ? 'DJ details' : 'teacher details';
  const hiddenDo = p.hiddenWhy === 'role' ? `Save your ${roleDetails}` : p.hiddenWhy === 'both' ? `Save your ${roleDetails} and add a photo and city` : 'Add a photo and city';
  const next = p.gigs[0];
  const shareable = p.gigs.find((g) => g.hasPage);
  const shown = p.showAll ? p.gigs : p.gigs.slice(0, FIRST);
  const mainLabel = p.main === 'finish' ? 'Finish your page' : p.main === 'tell' ? w.tell : p.main === 'needed' ? w.neededFirst : 'Share my page';

  return wrap(
    <>
      {/* 1. What this screen is and the one thing to do: the number is the heading */}
      <section data-testid="hero">
        {p.gigsState === 'loading' ? <div className="th-skel" role="status" aria-label="Loading your line-ups" style={{ height: 72, width: 160 }} /> : (
          <h1 className="th-hero-num"><b data-testid="count">{p.gigsState === 'error' ? '\u2013' : p.dates}</b><span>{p.dates === 1 ? w.one : w.many}</span></h1>
        )}
        {p.main === 'wait' ? (
          // The space of the line and the button, so nothing jumps when the line-ups arrive.
          <div aria-hidden="true">
            <div className="th-skel" style={{ height: 21, width: '70%', margin: '10px 0 18px' }} />
            <div className="th-skel" style={{ height: 56, borderRadius: 999 }} data-testid="main-loading" />
          </div>
        ) : <>
        <p className="th-hero-line" data-testid={p.main === 'finish' ? 'hidden-line' : 'hero-line'}>
          {p.main === 'finish' ? <>Your page is hidden. {hiddenDo} so {w.people} can find you.</>
            : p.gigsState === 'error' ? 'Your line-ups did not load.'
            : !next ? <>No line-ups yet. When an organiser adds you, they show here.</>
            : !shareable ? <>These events have no page to share yet.</>
            : <>Next: <b>{next.event}</b>, {gigWhen(next)}</>}
        </p>
        <Go onClick={p.onMain} testid="main">{p.main === 'tell' || p.main === 'page' ? <Share2 size={20} aria-hidden="true" /> : null}{mainLabel}</Go>
        </>}
        {(p.main === 'finish' || p.main === 'needed') && shareable ? <Quiet center onClick={p.onTell} testid="tell-quiet">{w.tell}</Quiet> : null}
      </section>

      {/* 2. Your page in one row: who people see, live or hidden, and THE one measure */}
      <section className="th-pagerow" data-testid="page-card">
        <div className="th-page-top">
          <Ring filled={p.pageLive === null || p.detailsFailed ? 0 : p.measure.filled} total={p.measure.total}><Face photo={p.photo} name={p.name} className="th-face th-face-s" /></Ring>
          <div style={{ minWidth: 0, flex: 1 }}>
            <p className="th-name">{p.name}</p>
            {p.pageLive === null || p.detailsFailed
              ? <p className="th-row-sub" data-testid="details-error">Your page details did not load.</p>
              : <p className="th-row-sub" data-testid="measure">{p.measure.line}</p>}
          </div>
          {p.pageLive === null ? <Tag>Not loaded</Tag> : p.pageLive ? <Tag tone="ok">Live</Tag> : <Tag tone="warn">Hidden</Tag>}
        </div>
        <div className="th-links">
          {p.pageLive === null || p.detailsFailed ? <Quiet onClick={p.onRetry}>Try again</Quiet> : null}
          <Quiet onClick={p.onEdit} testid="edit">Edit details</Quiet>
          {p.pageLive ? <Quiet onClick={p.onSeePage} testid="see-page">See my page<ArrowUpRight size={16} aria-hidden="true" /></Quiet> : null}
        </div>
      </section>

      {/* 3. The line-up */}
      <section data-testid="lineup">
        <p className="th-label">{w.listHead}</p>
        {p.gigsState === 'loading' ? <Skeleton rows={3} label="Loading your line-ups" /> : p.gigsState === 'error' ? (
          <div className="th-card th-inline-err" data-testid="lineup-error"><span>Your line-ups did not load.</span><Quiet onClick={p.onRetry}>Try again</Quiet></div>
        ) : p.gigs.length === 0 ? (
          <div className="th-card" data-testid="lineup-empty">
            <p style={{ fontSize: 17, fontWeight: 700 }}>{w.emptyHead}</p>
            <p className="th-note">{w.emptyDo}{p.main === 'page' ? ` ${w.emptySend}` : null}</p>
          </div>
        ) : (
          <>
            <ul className="th-card th-flush">
              {shown.map((g) => {
                const sub = [gigWhen(g) + (g.session ? `, ${g.session}` : ''), moreDates(g.more)].filter(Boolean).join(' \u00b7 ');
                const inner = (
                  <>
                    <span className="th-date" aria-hidden="true"><small>{g.month}</small><b>{g.day}</b></span>
                    <span className="th-row-text">
                      <span className="th-row-title">{g.event}</span>
                      <span className="th-row-sub">{g.hasPage ? sub : `${sub} \u00b7 No page yet`}</span>
                    </span>
                  </>
                );
                return (
                  <li key={g.id} className="th-row" data-testid="gig">
                    {g.hasPage ? <button type="button" className="th-row-main" onClick={() => p.onOpenGig(g)}>{inner}</button> : <div className="th-row-main">{inner}</div>}
                    {g.hasPage
                      ? <button type="button" className="th-icon-btn" aria-label={`Share ${g.event}`} onClick={() => p.onShareGig(g)} data-testid="gig-share"><Share2 size={20} aria-hidden="true" /></button>
                      : <span style={{ width: 44, flex: 'none' }} aria-hidden="true" />}
                  </li>
                );
              })}
            </ul>
            {!p.showAll && p.gigs.length > FIRST ? <Quiet center onClick={p.onShowAll} testid="show-all">Show all {p.gigs.length}<ChevronRight size={16} aria-hidden="true" /></Quiet> : null}
          </>
        )}
      </section>

      {/* 4. The kept place for a later "Add your class" (D2): drawn, no button */}
      <section className="th-soon" data-testid="soon">
        <span className="th-soon-ico"><Plus size={20} aria-hidden="true" /></span>
        <span><b>{w.soonTitle}</b>{w.soonLine}</span>
      </section>
    </>,
  );
}
