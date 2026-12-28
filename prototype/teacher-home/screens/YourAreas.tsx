// Your areas (/account/areas): shows only what it is given.
// One job: pick the area you want. A map of the four areas: who each one is for,
// whether you have it, and one action each. No orange button: every row is equal.
import { ChevronRight, Plus } from 'lucide-react';
import { Face, Masthead, Skeleton, StateCard, Tag, BLOCKED } from '../parts';
import { AREAS, type AreaRow, type Role } from '../data';
import { AREA_ICON } from './SwitchSheet';

export interface YourAreasProps {
  state: 'ready' | 'loading' | 'error' | 'signedOut' | 'noProfile';
  back: string;
  /** The area the person came from, marked on its row. */
  from: Role | null;
  rows: AreaRow[];
  onBack: () => void;
  onOpen: (role: Role) => void;
  onAdd: (role: Role) => void;
  onRetry: () => void;
  onSignIn: () => void;
  onFinishDancer: () => void;
}

const status = (r: AreaRow) =>
  r.have === 'no' ? <Tag>You said no</Tag>
    : r.have === 'none' ? <Tag>Not added</Tag>
    : r.left === null ? null
    : r.left === 0 ? <Tag tone="ok">Complete</Tag>
    : <Tag tone="warn">{r.left === 1 ? '1 thing left' : `${r.left} things left`}</Tag>;

function Row({ r, from, onOpen, onAdd }: { r: AreaRow; from: Role | null; onOpen: (role: Role) => void; onAdd: (role: Role) => void }) {
  const Icon = AREA_ICON[r.role];
  const mine = r.have === 'added';
  return (
    <button type="button" className="th-area" data-role={r.role} data-add={mine ? undefined : 'true'} style={{ alignItems: 'flex-start', paddingTop: 16, paddingBottom: 16 }}
      onClick={() => (mine ? onOpen(r.role) : onAdd(r.role))} data-testid={`area-${r.role}`}>
      {mine && r.photo ? <Face photo={r.photo} name={r.name} className="th-area-face" /> : <span className="th-area-ico"><Icon size={22} aria-hidden="true" /></span>}
      <span className="th-area-text">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="th-area-name">{AREAS[r.role].area}</span>
          {status(r)}
          {from === r.role ? <Tag tone="role">You were here</Tag> : null}
        </span>
        <span className="th-area-who">{AREAS[r.role].forWho}</span>
        <span className="th-area-what">{mine ? `${r.name} \u00b7 ${AREAS[r.role].what}` : AREAS[r.role].what}</span>
      </span>
      <span className="th-area-act" data-kind={mine ? undefined : 'add'} style={{ alignSelf: 'center' }}>{mine ? <>Open<ChevronRight size={18} aria-hidden="true" /></> : <><Plus size={16} aria-hidden="true" />Add</>}</span>
    </button>
  );
}

export function YourAreas(p: YourAreasProps) {
  const head = <Masthead back={p.back} onBack={p.onBack} eyebrow="Your account" title="Your areas" lead={p.state === 'ready' ? 'One account, up to four areas. Each one is its own space: what you do as a dancer stays apart from what you do as a teacher.' : undefined} />;
  const wrap = (body: JSX.Element) => <div data-testid="your-areas">{head}<div className="th-col th-body">{body}</div></div>;

  if (p.state === 'signedOut') return wrap(<StateCard {...BLOCKED.signedOut} line="Sign in again to see your areas. You come straight back to this screen." onAction={p.onSignIn} testid="blocked" />);
  if (p.state === 'noProfile') return wrap(<StateCard {...BLOCKED.noProfile} onAction={p.onFinishDancer} testid="blocked" />);
  if (p.state === 'loading') return wrap(<Skeleton rows={4} label="Loading your areas" />);
  if (p.state === 'error') return wrap(<StateCard title="Your areas did not load" line="Check your connection, then try again." action="Try again" onAction={p.onRetry} testid="error" />);

  const mine = p.rows.filter((r) => r.have === 'added');
  const more = p.rows.filter((r) => r.have !== 'added');
  return wrap(
    <>
      <section>
        <p className="th-label">{mine.length === 1 ? 'Your area' : `Your ${mine.length} areas`}</p>
        <div className="th-stack">{mine.map((r) => <Row key={r.role} r={r} from={p.from} onOpen={p.onOpen} onAdd={p.onAdd} />)}</div>
      </section>
      {more.length ? (
        <section>
          <p className="th-label">Add another, only if it is you</p>
          <div className="th-stack">{more.map((r) => <Row key={r.role} r={r} from={p.from} onOpen={p.onOpen} onAdd={p.onAdd} />)}</div>
        </section>
      ) : null}
    </>,
  );
}
