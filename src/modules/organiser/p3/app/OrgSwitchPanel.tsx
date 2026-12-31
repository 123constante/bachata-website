import type { MouseEvent, ReactNode } from 'react';
import type { SwitchSheetProps } from '@/modules/areas/shared/screens/SwitchSheet';
import { AREAS, type Area } from '@/modules/areas/shared/look/areas';
import { AREA_PATHS } from '@/lib/areaPaths';
import { FINISH_PROFILE_PATH } from '@/lib/profileCompletion';
import { useEventChoice } from '../r4/EventChoice';
import { useMissingDetails } from '../r4/DetailsRow';
import { Li, MORE } from './parts';

/** The drawing's words under "Add a profile". */
const ADD: Record<Area, string> = { teacher: 'Get booked for classes', dj: 'Get booked for events', dancer: 'Tickets and nights out', organiser: 'Sell tickets online' };

function Row({ to, onGo, title, sub, end, hot, testId }: { to: string; onGo: (to: string, e: MouseEvent) => void; title: string; sub: string; end: ReactNode; hot?: boolean; testId: string }) {
  return (
    <a href={to} onClick={(e) => onGo(to, e)} className={hot ? 'oa-li oa-hot' : 'oa-li'} data-testid={testId}>
      <b>{title}<small>{sub}</small></b><span className="oa-end">{end}</span>
    </a>
  );
}

/** The drawn words count answers, where the other areas count things. */
const answers = (left: string) => left.replace(/^(\d+) things? left$/, (_m, n: string) => `${n} ${n === '1' ? 'answer' : 'answers'} left`);

/** The organiser app's Switch panel, drawn in the page under the title. Same reads and rows as the sheet other areas open. */
export function OrgSwitchPanel(p: SwitchSheetProps) {
  const missing = useMissingDetails(useEventChoice().page);
  const mine = p.rows.filter((r) => r.have === 'added');
  const here = mine.find((r) => r.current);
  const more = p.rows.filter((r) => r.have !== 'added');
  const ask = (role: 'teacher' | 'dj') => (_to: string, e: MouseEvent) => { e.preventDefault(); p.onAdd(role); };
  return (
    <section className="oa-sheet" aria-label="Switch profile" data-testid="oa-switch">
      <small className="oa-lab">SWITCH PROFILE</small>
      {p.state === 'loading' && <p className="oa-note" role="status">Loading your profiles&hellip;</p>}
      {p.state === 'error' && (
        <div role="alert" data-testid="oa-switch-error">
          <p className="oa-note">We could not load your profiles.</p>
          <button type="button" className="oa-pill" onClick={p.onRetry}>Try again</button>
        </div>
      )}
      {p.state === 'ready' && here && <Li onClick={p.onClose} title={here.name || AREAS[here.role].word} sub={AREAS[here.role].word} end="Showing" testId="oa-switch-here" />}
      {p.state === 'ready' && missing && <Row to={missing.to} onGo={p.onGo} hot title={missing.title} sub={missing.names} end="Add" testId="oa-switch-details" />}
      {p.state === 'ready' && mine.filter((r) => r !== here && r.to).map((r) => (
        <Row key={r.key} to={r.left && r.role === 'dancer' ? FINISH_PROFILE_PATH : r.to as string} onGo={p.onGo} hot={!!r.left} title={r.name || AREAS[r.role].word}
          sub={r.left ? `${AREAS[r.role].word}. Finish your profile, ${answers(r.left)}.` : AREAS[r.role].word} end={r.left ? 'Finish' : MORE} testId={`oa-switch-${r.key}`} />
      ))}
      {p.state === 'ready' && more.length > 0 && <small className="oa-lab">ADD A PROFILE</small>}
      {p.state === 'ready' && more.map((r) => {
        const asks = !r.to && (r.role === 'teacher' || r.role === 'dj') ? r.role : null;
        return <Row key={r.key} to={r.to ?? AREA_PATHS[asks ?? 'areas']} onGo={asks ? ask(asks) : p.onGo} title={AREAS[r.role].word} sub={ADD[r.role]} end={MORE} testId={`oa-switch-add-${r.role}`} />;
      })}
    </section>
  );
}
