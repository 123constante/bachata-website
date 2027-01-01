// Edit details as a list, one row per screen: shows only what it is given.
import { ChevronLeft } from 'lucide-react';
import { Ring, Skeleton, StateCard, Tag, BLOCKED } from '@/modules/areas/shared/look/parts';
import { Menu, type MenuRow } from './parts';

export const Top = ({ title, onBack, right, backDisabled }: { title: string; onBack: () => void; right?: JSX.Element | null; backDisabled?: boolean }) => (
  <div className="th-col th-top">
    <button type="button" className="th-top-back" onClick={onBack} disabled={backDisabled} data-testid="back" aria-label="Back"><ChevronLeft size={24} aria-hidden="true" /></button>
    <div style={{ minWidth: 0, flex: 1 }}><h1>{title}</h1></div>
    {right}
  </div>
);

export interface EditDetailsProps {
  state: 'ready' | 'loading' | 'error' | 'signedOut' | 'noProfile';
  pageLive: boolean;
  saved: boolean;
  measure: { filled: number; total: number; line: string };
  /** Photo and city first, then the rest, then links. */
  groups: MenuRow[][];
  email: string;
  onBack: () => void;
  onRetry: () => void;
  onSignIn: () => void;
  onFinishDancer: () => void;
}

export function EditDetails(p: EditDetailsProps) {
  const wrap = (body: JSX.Element) => <div data-testid="edit-details"><Top title="Edit details" onBack={p.onBack} right={p.state === 'ready' ? (p.pageLive ? <Tag tone="ok">Live</Tag> : <Tag tone="warn">Hidden</Tag>) : null} /><div className="th-col th-body" style={{ paddingTop: 8, gap: 16 }}>{body}</div></div>;
  if (p.state === 'signedOut') return wrap(<StateCard {...BLOCKED.signedOut} onAction={p.onSignIn} testid="blocked" />);
  if (p.state === 'noProfile') return wrap(<StateCard {...BLOCKED.noProfile} onAction={p.onFinishDancer} testid="blocked" />);
  if (p.state === 'loading') return wrap(<Skeleton rows={4} label="Loading your details" />);
  if (p.state === 'error') return wrap(<StateCard title="Your details did not load" line="Check your connection, then try again." action="Try again" onAction={p.onRetry} testid="error" />);
  return wrap(
    <>
      {p.saved ? <p role="status" style={{ textAlign: 'center' }}><Tag tone="ok">Saved</Tag></p> : null}
      <div className="th-meter"><Ring filled={p.measure.filled} total={p.measure.total} size={40} /><p className="th-sub">{p.measure.line} &middot; {p.pageLive ? 'page live' : 'page hidden'}</p></div>
      {p.pageLive ? null : <p className="th-label">Needed before your page is live</p>}
      {p.groups.map((rows) => <Menu key={rows[0].key} rows={rows} />)}
      <p className="th-sub">Email: {p.email}<br />The email you sign in with. It is never shown on your page.</p>
    </>,
  );
}
