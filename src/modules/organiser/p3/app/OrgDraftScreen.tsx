import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import type { EventWorkspace } from '../../events/eventModel';
import { eventBlockers, goLiveLabel } from '../../shared/goLiveKeys';
import { goLiveFixHref, useGoLiveCheck } from '../../shared/goLiveCheck';
import { goLiveList } from '../../events/lifecycleModel';
import { lifecycleCommand } from '../../shared/seriesCommands';
import { commandErrorMessage } from '../../shared/selfServeErrors';
import { useV2Save } from '../v2/SaveBar';
import { useGatedCopy } from '../onboarding/gate';
import { WorkspaceGate } from '../screens/EventPage';
import { useRowOnAnyPage } from '../r4/useRowOnAnyPage';
import { DeleteDraftSheet } from '../r4/DeleteDraftSheet';
import { P3_PATHS } from '../shell/paths';
import { Head, Li, MORE } from './parts';

/** The drawing's words for the two usual gaps; every other gap keeps the shared go-live words. */
const LEFT: Record<string, { title: string; sub: string }> = {
  upcoming_date: { title: 'Add a date', sub: 'No date yet.' },
  cover: { title: 'Add a cover photo', sub: 'Dancers see it before anything else.' },
  no_flyer: { title: 'Add a cover photo', sub: 'Dancers see it before anything else.' },
};

function Draft({ ws }: { ws: EventWorkspace }) {
  const id = ws.series.id;
  const navigate = useNavigate();
  const { page } = useRowOnAnyPage(id);
  const owner = page?.role === 'owner';
  const check = useGoLiveCheck(id, true);
  const save = useV2Save(id, ws.series.version);
  const gated = useGatedCopy();
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [del, setDel] = useState(false);
  const left = eventBlockers(check.data?.eventMissing ?? []);
  const ready = check.data?.ready === true;
  const fixOf = (i: (typeof left)[number]) => goLiveFixHref(i.section, id, i.code) ?? P3_PATHS.eventEditor(id);
  // An unfinished organiser page blocks going live too: it is one more thing to do, never a silent "Not ready".
  const profile = check.data ? goLiveList(check.data, id).profile : null;
  const count = left.length + (profile ? 1 : 0);
  const things = count === 1 ? '1 thing' : `${count} things`;

  const putLive = async () => {
    // Not ready (something the check names, or the profile): the screen that fixes it.
    if (!ready) { navigate(left[0] ? fixOf(left[0]) : profile?.href ?? P3_PATHS.eventEditor(id)); return; }
    if (sending.current) return;
    sending.current = true;
    setBusy(true); setError(null);
    try {
      const step = { part: 'Put it live', target: 'series' as const, id, version: null, command: lifecycleCommand('live'), order: 0 as const };
      if (!(await save.run([step], ws.series.version))) throw save.thrown.current;
      // Stays locked: a second tap must send nothing while the page reloads.
      navigate(P3_PATHS.home, { replace: true, state: { p3Toast: `${ws.series.name} is live.` } });
    } catch (e) {
      setError(gated(e, commandErrorMessage));
      void check.refetch?.();
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="oa" data-testid="oa-draft-screen">
      <Head title={ws.series.name} back="Events" to={P3_PATHS.home} />
      <div className="oa-card">
        <small className="oa-hot">DRAFT</small>
        <b className="oa-big">{check.isError ? 'Could not check' : !check.data ? 'Checking\u2026' : ready ? 'Ready to go live' : count ? `${things} left` : 'Not ready yet'}</b>
        <span>Not live yet. Dancers cannot see this event.</span>
      </div>
      {count > 0 && <small className="oa-lab">LEFT TO DO</small>}
      {left.map((i) => <Li key={i.code} hot to={fixOf(i)} title={LEFT[i.code]?.title ?? goLiveLabel(i.code)} sub={LEFT[i.code]?.sub} end="Add" testId="oa-left" />)}
      {profile && <Li hot to={profile.href} title={profile.label} end="Add" testId="oa-left" />}
      {check.isError
        ? <button type="button" className="oa-go" onClick={() => void check.refetch()}>Try again</button>
        : <button type="button" className={ready ? 'oa-go' : 'oa-pill oa-off'} disabled={!check.data || busy} onClick={() => void putLive()} data-testid="oa-live">{busy ? 'Publishing\u2026' : 'Put it live'}</button>}
      {!ready && count > 0 && <p className="oa-note">Do the {things} above first.</p>}
      {error && <p className="oa-note oa-del" role="alert">{error}</p>}
      <Li to={P3_PATHS.eventEditor(id)} title="Name and details" end={MORE} />
      {owner
        ? !del && <button type="button" className="oa-note oa-del" style={{ width: '100%', minHeight: 44, border: 0, background: 'none' }} disabled={busy} onClick={() => setDel(true)} data-testid="oa-delete"><b>Delete draft</b></button>
        : <p className="oa-note">Only the owner can delete a draft.</p>}
      {del && <DeleteDraftSheet inline id={id} name={ws.series.name} onClose={() => setDel(false)} onDeleted={() => navigate(P3_PATHS.home, { replace: true, state: { p3Toast: `${ws.series.name} is deleted.` } })} />}
    </div>
  );
}

/** A draft's own screen: what is left, Put it live, Delete draft. A live event goes to its event screen. */
export function OrgDraftScreen() {
  return (
    <WorkspaceGate>
      {(ws) => (ws.series.lifecycle_status === 'draft' ? <Draft key={ws.series.id} ws={ws} /> : <Navigate to={P3_PATHS.event(ws.series.id)} replace />)}
    </WorkspaceGate>
  );
}
