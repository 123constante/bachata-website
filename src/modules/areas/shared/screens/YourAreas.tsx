// Your areas (/account/areas), moved from the frozen drawing (prototype/teacher-home/screens/YourAreas.tsx):
// shows only what it is given. One job: pick the area you want. No orange button: every row is equal.
import { ChevronRight, Plus } from 'lucide-react';
import { Face, Masthead, Skeleton, StateCard, Tag, BLOCKED } from '../look/parts';
import { AREAS, AREA_ICON, type Area, type AreaRow } from '../look/areas';

interface YourAreasProps {
  state: 'ready' | 'loading' | 'error' | 'signedOut' | 'noProfile';
  back: string;
  /** The area the person came from, marked on its row. */
  from: Area | null;
  rows: AreaRow[];
  onBack: () => void;
  onOpen: (row: AreaRow) => void;
  onAdd: (row: AreaRow) => void;
  onRetry: () => void;
  onSignIn: () => void;
  onFinishDancer: () => void;
}

function Row({ r, from, onOpen, onAdd }: { r: AreaRow; from: Area | null; onOpen: (row: AreaRow) => void; onAdd: (row: AreaRow) => void }) {
  const Icon = AREA_ICON[r.role];
  const mine = r.have === 'added';
  return (
    <div data-testid={`area-row-${r.role}`}>
    <button type="button" className="th-area" data-role={r.role} data-add={mine ? undefined : 'true'} style={{ alignItems: 'flex-start', paddingTop: 16, paddingBottom: 16 }}
      onClick={() => (mine ? onOpen(r) : onAdd(r))} data-testid={`area-action-${mine ? 'open' : r.to ? 'add-link' : 'ask'}`}>
      {mine && r.photo ? <Face photo={r.photo} name={r.name} className="th-area-face" /> : <span className="th-area-ico"><Icon size={22} aria-hidden="true" /></span>}
      <span className="th-area-text">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="th-area-name">{AREAS[r.role].area}</span>
          {r.status ? <span data-testid={`area-status-${r.role}`}><Tag tone={r.status.tone ?? undefined}>{r.status.words}</Tag></span> : null}
          {from === r.role ? <Tag tone="role">You were here</Tag> : null}
        </span>
        <span className="th-area-who">{AREAS[r.role].forWho}</span>
        <span className="th-area-what">{mine && r.name ? `${r.name} \u00b7 ${AREAS[r.role].what}` : AREAS[r.role].what}</span>
      </span>
      <span className="th-area-act" data-kind={mine ? undefined : 'add'} style={{ alignSelf: 'center' }}>{mine ? <>Open<ChevronRight size={18} aria-hidden="true" /></> : <><Plus size={16} aria-hidden="true" />Add</>}</span>
    </button>
    </div>
  );
}

export function YourAreas(p: YourAreasProps) {
  const head = <Masthead back={p.back} onBack={p.onBack} eyebrow="Your account" title="Your areas" lead={p.state === 'ready' ? 'One account, up to four areas. Each one is its own space: what you do as a dancer stays apart from what you do as a teacher.' : undefined} />;
  const wrap = (body: JSX.Element) => <>{head}<div className="th-col th-body">{body}</div></>;

  if (p.state === 'signedOut') return wrap(<StateCard {...BLOCKED.signedOut} line="Sign in again to see your areas. You come straight back to this screen." onAction={p.onSignIn} testid="blocked-state" />);
  if (p.state === 'noProfile') return wrap(<StateCard {...BLOCKED.noProfile} onAction={p.onFinishDancer} testid="blocked-state" />);
  if (p.state === 'loading') return wrap(<Skeleton rows={4} label="Loading your areas" />);
  if (p.state === 'error') return wrap(<StateCard title="Your areas did not load" line="Check your connection, then try again." action="Try again" onAction={p.onRetry} testid="areas-error" />);

  const mine = p.rows.filter((r) => r.have === 'added');
  const more = p.rows.filter((r) => r.have !== 'added');
  return wrap(
    <>
      {mine.length ? (
        <section>
          <p className="th-label">{mine.length === 1 ? 'Your area' : `Your ${mine.length} areas`}</p>
          <div className="th-stack">{mine.map((r) => <Row key={r.key} r={r} from={p.from} onOpen={p.onOpen} onAdd={p.onAdd} />)}</div>
        </section>
      ) : null}
      {more.length ? (
        <section>
          <p className="th-label">Add another, only if it is you</p>
          <div className="th-stack">{more.map((r) => <Row key={r.key} r={r} from={p.from} onOpen={p.onOpen} onAdd={p.onAdd} />)}</div>
        </section>
      ) : null}
    </>,
  );
}
