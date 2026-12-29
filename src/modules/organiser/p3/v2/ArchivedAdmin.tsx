// An archived event as an ADMIN sees it: look only, with "Restore as finished" and the real "Admin only" copy row.
// This file only shows things. It moves into the app unchanged; the app passes it the real values.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import type { EventPageView } from '@/modules/organiser/p3/data/eventPage';
import { ADMIN_HREF } from '@/modules/organiser/shared/effectiveRole';
import { L } from '@/modules/organiser/p3/model';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { AdminOnly } from '@/modules/organiser/p3/v2/AdminOnly';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import '@/modules/organiser/p3/v2/adminBar.css';

/** What the server answers after a restore. */
export type Restored = { lastNight: string; happened: number; neverRan: number; comingCancelled: number };

export type RestoreStep =
  | { kind: 'closed' }
  | { kind: 'confirm'; busy?: boolean; failed?: string; reload?: boolean }
  | { kind: 'today' }
  | { kind: 'done'; result: Restored }
  | { kind: 'refused'; why: string };

const nights = (n: number) => `${n} ${n === 1 ? 'night' : 'nights'}`;

export function ArchivedAdmin({ v, ws, who, place, canRestore, step, onStep, onRestore, onReload }: {
  v: EventPageView;
  ws: EventWorkspace;
  /** The organiser names the admin bar shows. */
  who: string;
  place: string | null;
  /** The server's answer: a past night can be proved. */
  canRestore: boolean;
  step: RestoreStep;
  onStep: (s: RestoreStep) => void;
  onRestore: (todaySession: boolean | null) => void;
  /** After a stale restore: read the event again. */
  onReload?: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const a = v.about;
  const close = () => onStep({ kind: 'closed' });
  const rows: [string, string | null][] = [
    ['Description', a.description],
    [L.music, a.music.length ? a.music.join(', ') : null],
    [L.ticket, a.ticket],
    [L.instagram, a.instagram],
  ];
  return (
    <div className="p3-screen" data-testid="p3-event-archived-admin">
      <div className="ap-admin-bar" role="region" aria-label="Admin">
        <span className="ap-admin-tag">ADMIN</span>
        <span className="ap-admin-words">{who}</span>
        <a className="ap-admin-back" href={ADMIN_HREF}>Back to admin</a>
      </div>
      <Link className="p3-link" to={P3_PATHS.events}>&larr; {L.allEvents}</Link>
      <div className="p3-card p3-head">
        {v.cover && !broken && <img className="p3-cover" src={v.cover} alt="" onError={() => setBroken(true)} />}
        <h2 className="p3-name">{v.name}</h2>
        <div className="p3-row-tags">
          <span className="p3-chip">{v.kindWord}</span>
          <span className="p3-tag p3-tag-ended">Archived</span>
        </div>
        <p className="p3-row-s">{v.shape}{place ? ` · ${place}` : ''}</p>
      </div>

      <section className="p3-card" style={{ marginTop: 12 }} aria-label="Archived">
        <p className="p3-row-t">Archived. Dancers can&rsquo;t see it.</p>
        <p className="p3-row-s">You can look, but not change anything.</p>
        {canRestore
          ? <button type="button" className="as-go" style={{ marginTop: 12 }} onClick={() => onStep({ kind: 'confirm' })}>Restore as finished</button>
          : <p className="p3-row-s" style={{ marginTop: 8 }}>No past date can be proved, so it cannot be restored.</p>}
      </section>

      <h2 className="p3-h2">{L.about}</h2>
      <div className="p3-card p3-tight p3-list">
        {rows.map(([label, value]) => (
          <div key={label} style={{ padding: '10px 0' }}>
            <div className="p3-row-s">{label}</div>
            <div className="p3-row-t" style={{ overflowWrap: 'anywhere' }}>{value ?? <span className="p3-mut">{L.notSet}</span>}</div>
          </div>
        ))}
      </div>

      <div className="ev2 ev2-look">
        <AdminOnly ws={ws} />
      </div>

      <V2Sheet open={step.kind !== 'closed'} title={step.kind === 'done' ? 'Restored' : step.kind === 'refused' ? 'Cannot restore' : 'Restore as finished'} onClose={close}>
        {step.kind === 'confirm' && (
          <>
            <p className="as-ask">Dancers will see this event again, shown as finished. Nights that can be proved come back.</p>
            {step.failed && <p className="as-note" role="alert">{step.failed}</p>}
            <button type="button" className="as-go" disabled={step.busy} onClick={() => (step.reload ? onReload?.() : onRestore(null))}>{step.busy ? <>Restoring&hellip;</> : step.reload ? 'Reload' : step.failed ? 'Try again' : 'Restore it'}</button>
          </>
        )}
        {step.kind === 'today' && (
          <>
            <p className="as-ask">One date is today. Is today&rsquo;s night happening?</p>
            <button type="button" className="as-go" onClick={() => onRestore(true)}>Yes, it is on</button>
            <button type="button" className="as-go" style={{ marginTop: 8 }} onClick={() => onRestore(false)}>No, it is not</button>
          </>
        )}
        {step.kind === 'done' && (
          <>
            <p className="as-ask">Finished. Last night: {step.result.lastNight}.</p>
            <p className="as-ask">{nights(step.result.happened)} happened and {step.result.happened === 1 ? 'is' : 'are'} on its page.</p>
            {step.result.neverRan > 0 && <p className="as-ask">{nights(step.result.neverRan)} could not be proved, so {step.result.neverRan === 1 ? 'it stays' : 'they stay'} hidden.</p>}
            {step.result.comingCancelled > 0 && <p className="as-ask">{step.result.comingCancelled} coming {step.result.comingCancelled === 1 ? 'date was' : 'dates were'} cancelled.</p>}
            <button type="button" className="as-go" onClick={close}>Done</button>
          </>
        )}
        {step.kind === 'refused' && (
          <>
            <p className="as-ask">{step.why}</p>
            <p className="as-ask">Nothing was changed. You can still copy it as a new event.</p>
            <button type="button" className="as-go" onClick={close}>OK</button>
          </>
        )}
      </V2Sheet>
    </div>
  );
}
