// Teacher home (/account/t) and DJ home (/account/dj): shows only what it is given.
// One job: tell people where you are on next. One orange button, picked by `main`.
import { ArrowUpRight, ChevronRight, GraduationCap, Headphones, Plus, Share2 } from 'lucide-react';
import { Face, Go, Masthead, Quiet, Skeleton, StateCard, Tag, BLOCKED } from '../parts';
import { WORDS, gigWhen, moreDates, type Gig, type TeachRole } from '../data';

export type HomeState = 'ready' | 'loading' | 'error' | 'signedOut' | 'noProfile' | 'notAdded' | 'saidNo';
/** The one orange button: finish = page hidden; tell = share the next event; needed = a go-live detail is missing; page = share my page. */
export type HomeMain = 'finish' | 'tell' | 'needed' | 'page';

export interface TeacherHomeProps {
  role: TeachRole;
  state: HomeState;
  back: string;
  name: string;
  photo?: string;
  /** null = the page details did not load. */
  pageLive: boolean | null;
  measure: { filled: number; total: number; line: string; next: string | null };
  /** true = the details did not load (the rest of the screen still shows). */
  detailsFailed?: boolean;
  gigs: Gig[];
  gigsState: 'ready' | 'loading' | 'error';
  /** How many dates in all (the big number). */
  dates: number;
  showAll: boolean;
  main: HomeMain;
  onBack: () => void;
  onMain: () => void;
  onTell: () => void;
  onEdit: () => void;
  onSeePage: () => void;
  onSharePage: () => void;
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
  const area = p.role === 'dj' ? 'DJ area' : 'Teacher area';
  const head = <Masthead back={p.back} onBack={p.onBack} eyebrow={area} title={w.homeTitle} />;
  const wrap = (body: JSX.Element) => <div data-testid="teacher-home">{head}<div className="th-col th-body">{body}</div></div>;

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

  const next = p.gigs[0];
  const shareable = p.gigs.find((g) => g.hasPage);
  const shown = p.showAll ? p.gigs : p.gigs.slice(0, FIRST);
  const mainLabel = p.main === 'finish' ? 'Finish your page' : p.main === 'tell' ? w.tell : p.main === 'needed' ? w.neededFirst : 'Share my page';

  return wrap(
    <>
      {/* 1. The big number and the one button */}
      <section data-testid="hero">
        {p.gigsState === 'loading' ? <div className="th-skel" role="status" aria-label="Loading your line-ups" style={{ height: 72, width: 160 }} /> : (
          <p className="th-hero-num"><b data-testid="count">{p.gigsState === 'error' ? '\u2013' : p.dates}</b><span>{p.dates === 1 ? w.one : w.many}</span></p>
        )}
        <p className="th-hero-line" data-testid="hero-line">
          {p.gigsState === 'error' ? 'Your line-ups did not load.'
            : !next ? <>No line-ups yet. When an organiser adds you, they show here.</>
            : !shareable ? <>These events have no page to share yet.</>
            : <>Next: <b>{next.event}</b>, {gigWhen(next)}</>}
        </p>
        {p.main === 'finish' ? <p className="th-fromprofile" data-testid="hidden-line">Your page is hidden: add a photo and city so {w.people} can find you.</p> : null}
        <Go onClick={p.onMain} testid="main">{p.main === 'tell' || p.main === 'page' ? <Share2 size={20} aria-hidden="true" /> : null}{mainLabel}</Go>
        {p.main !== 'tell' && shareable ? <Quiet center onClick={p.onTell} testid="tell-quiet">{w.tell}</Quiet> : null}
      </section>

      {/* 2. Your page: who people see, and THE one measure of how complete it is */}
      <section className="th-card" data-testid="page-card">
        <p className="th-label">Your {w.pageName}</p>
        <div className="th-page-top">
          <Face photo={p.photo} name={p.name} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <p className="th-name">{p.name}</p>
            <p style={{ marginTop: 4 }}>
              {p.pageLive === null ? <Tag>Not loaded</Tag> : p.pageLive ? <Tag tone="ok">Your page is live</Tag> : <Tag tone="warn">Your page is hidden</Tag>}
            </p>
          </div>
        </div>
        {p.pageLive === null || p.detailsFailed ? (
          <div className="th-inline-err" style={{ marginTop: 14 }} data-testid="details-error">
            <span>We could not load your page details. Check your connection and try again.</span>
            <Quiet onClick={p.onRetry}>Try again</Quiet>
          </div>
        ) : (
          <div className="th-meter" data-testid="measure">
            <p className="th-meter-line">{p.measure.line}{p.measure.next ? <span>Next: {p.measure.next.toLowerCase()}</span> : null}</p>
            <div className="th-segs" role="img" aria-label={p.measure.line}>
              {Array.from({ length: p.measure.total }, (_, i) => <i key={i} data-on={i < p.measure.filled} />)}
            </div>
          </div>
        )}
        <div className="th-links" style={{ marginTop: 10 }}>
          <Quiet onClick={p.onEdit} testid="edit">Edit details</Quiet>
          {p.pageLive ? <Quiet onClick={p.onSeePage} testid="see-page">See my page<ArrowUpRight size={16} aria-hidden="true" /></Quiet> : null}
          {p.pageLive && p.main !== 'page' ? <Quiet onClick={p.onSharePage} testid="share-page">Share my page</Quiet> : null}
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
            <p className="th-note">{w.emptyDo}</p>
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
                      : <span className="th-icon-btn" aria-hidden="true" />}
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
