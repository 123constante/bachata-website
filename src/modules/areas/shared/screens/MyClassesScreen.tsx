// My classes (My events for a DJ): every event the person is on the line-up of. Shows only what it is given.
import { Go, Quiet, Skeleton } from '../look/parts';
import { WORDS, gigWhen, moreDates, type Gig, type Role } from '../look/words';

export interface MyClassesScreenProps {
  role: Role;
  gigs: Gig[];
  gigsState: 'ready' | 'loading' | 'error';
  showAll: boolean;
  onOpenGig: (g: Gig) => void;
  onShareGig: (g: Gig) => void;
  onShowAll: () => void;
  onRetry: () => void;
}

const FIRST = 10;

export function MyClassesScreen(p: MyClassesScreenProps) {
  const w = WORDS[p.role];
  const shown = p.showAll ? p.gigs : p.gigs.slice(0, FIRST);

  if (p.gigsState === 'loading') return <div className="th-col th3-body"><Skeleton rows={3} label="Loading your line-ups" /></div>;
  if (p.gigsState === 'error') {
    return (
      <div className="th-col th3-body" data-testid="lineup-error">
        <div><h2 className="th3-big th3-left">Your line-ups did not load.</h2><p className="th3-line th3-under">Check your connection, then try again.</p></div>
        <Go onClick={p.onRetry}>Try again</Go>
      </div>
    );
  }
  return (
    <div className="th-col th3-body" data-testid="my-classes">
      <p className="th3-lab">{w.listHead}</p>
      <ul className="th-card th3-list">
        {shown.map((g) => {
          const sub = [gigWhen(g) + (g.session ? `, ${g.session}` : ''), moreDates(g.more), g.hasPage ? '' : 'No page yet'].filter(Boolean).join(' \u00b7 ');
          const inner = <><span className="th3-row-title">{g.event}</span><span className="th3-row-sub">{sub}</span></>;
          return (
            <li key={g.id} className="th3-row" data-testid="gig">
              {g.hasPage ? (
                <>
                  <button type="button" className="th3-row-main" onClick={() => p.onOpenGig(g)}>{inner}</button>
                  <button type="button" className="th3-chip" aria-label={`Share ${g.event}`} onClick={() => p.onShareGig(g)} data-testid="gig-share">Share</button>
                </>
              ) : <div className="th3-row-main">{inner}</div>}
            </li>
          );
        })}
      </ul>
      {!p.showAll && p.gigs.length > FIRST ? <Quiet center onClick={p.onShowAll} testid="show-all">Show all {p.gigs.length}</Quiet> : null}
      {p.gigs.some((g) => !g.hasPage) ? <p className="th3-line">Events marked &ldquo;No page yet&rdquo; have no page to share yet.</p> : null}
      <div data-testid="soon">
        <p className="th3-lab">{w.soonTitle}</p>
        <p className="th3-line">{w.soonLine}</p>
      </div>
    </div>
  );
}
