// The admin-only group at the end of the editor: the event's history, Copy this event, and its type.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { EventWorkspace } from '../../events/eventModel';
import { duplicateSeries, runSeriesCommand } from '../../shared/selfServeApi';
import { invalidatePublicEventCaches } from '../../shared/publicCache';
import { commandErrorMessage, isNetworkFailure } from '../../shared/selfServeErrors';
import { envelope, newIdempotencyKey, upsertCommand } from '../../shared/seriesCommands';
import { historyDays } from '../data/history';
import { useP3History } from '../screens/useP3History';
import { P3_PATHS } from '../shell/paths';
import { V2Sheet } from './V2Sheet';
import './adminBar.css';
import { TypeControl } from './TypeControl';

/** What series.duplicate leaves out of an admin's copy (body read live 2026-12-28): the price list, how to pay, photos and videos. */
function copyRest(ws: EventWorkspace): Record<string, unknown> | null {
  const s = ws.series;
  const rest: Record<string, unknown> = {};
  if (Array.isArray(s.passes) && s.passes.length) rest.default_passes = s.passes;
  if (s.payment_methods) rest.payment_methods = s.payment_methods;
  if (ws.gallery?.length) rest.default_gallery = ws.gallery;
  if (ws.videoUrls?.length) rest.default_video_urls = ws.videoUrls;
  return Object.keys(rest).length ? { name: `Copy of ${s.name ?? ''}`.trim(), ...rest } : null;
}

type Phase = { kind: 'ask' | 'busy' } | { kind: 'failed'; text: string } | { kind: 'done'; id: string };

function CopyEvent({ ws }: { ws: EventWorkspace }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'ask' });
  const going = useRef(false);
  // One copy = one pair of keys: a second tap or a retry after a lost answer gets the same copy back, never a second one.
  const keys = useRef<{ copy: string; rest: string } | null>(null);
  const oneOff = ws.series.format === 'one_off';
  const go = async () => {
    if (going.current) return;
    going.current = true;
    setPhase({ kind: 'busy' });
    keys.current ??= { copy: newIdempotencyKey(), rest: newIdempotencyKey() };
    let made = false;
    try {
      // A one-off's times and classes can live on its date, so its date goes too. A repeating event keeps its pattern instead.
      const id = await duplicateSeries(ws.series.id, oneOff, keys.current.copy);
      made = true;
      const rest = copyRest(ws);
      if (rest) await runSeriesCommand(envelope(id, 1, upsertCommand(rest), keys.current.rest));
      invalidatePublicEventCaches(qc);
      keys.current = null;
      setPhase({ kind: 'done', id });
    } catch (e) {
      const why = isNetworkFailure(e) ? 'We could not reach the server.' : commandErrorMessage(e);
      setPhase({ kind: 'failed', text: made ? `The copy is made, but its prices, photos and videos are not in it yet. ${why} Try again to finish it.` : `${why} Try again: this will not make a second copy.` });
    } finally { going.current = false; }
  };
  const close = () => { setOpen(false); setPhase((p) => (p.kind === 'done' ? { kind: 'ask' } : p)); };
  return (
    <>
      <button type="button" className="row" onClick={() => setOpen(true)} data-testid="admin-copy"><span><b>Copy this event</b></span><span className="chev">&rsaquo;</span></button>
      <V2Sheet open={open} title="Copy this event" onClose={close}>
        {phase.kind === 'done' ? (
          <>
            <p className="as-ask" role="status" data-testid="admin-copy-done">Copied. The copy is a draft, so nobody can see it yet.</p>
            <button type="button" className="as-go" onClick={() => { close(); navigate(P3_PATHS.event(phase.id)); }} data-testid="admin-copy-open">Open the copy</button>
          </>
        ) : (
          <>
            <p className="as-ask">This makes a new draft with the same venue, times, classes, prices, flyer, description and ticket link.</p>
            {!oneOff && !ws.series.recurrence_rule && <p className="as-ask" data-testid="admin-copy-norule">This event has no repeat pattern, so the copy starts as a one-off with no date.</p>}
            <p className="as-ask">Changes made on a single date, tickets on sale, the raffle and people booked are not copied.</p>
            {phase.kind === 'failed' && <p className="as-note" role="alert" data-testid="admin-copy-failed">{phase.text}</p>}
            <button type="button" className="as-go" disabled={phase.kind === 'busy'} onClick={() => void go()} data-testid="admin-copy-go">{phase.kind === 'busy' ? <>Copying&hellip;</> : phase.kind === 'failed' ? 'Try again' : 'Make the copy'}</button>
          </>
        )}
      </V2Sheet>
    </>
  );
}

export function AdminOnly({ ws }: { ws: EventWorkspace }) {
  const navigate = useNavigate();
  const h = useP3History(ws.series.id);
  const last = historyDays(h.data?.pages[0]?.items ?? [])[0];
  const words = last ? `Last edited ${last.title}: ${last.rows[0].label} (${last.rows[0].sub})`
    : h.isError ? 'We could not read the history. Open it to try again.' : h.data ? 'No history yet.' : 'Loading the history...';
  return (
    <section className="ap-only" aria-label="Admin only" data-testid="admin-only">
      <h2 className="ap-only-h">Admin only</h2>
      <div className="card">
        <button type="button" className="row" onClick={() => navigate(P3_PATHS.eventHistory(ws.series.id))} data-testid="admin-history">
          <span><b>History</b><span className="ap-only-s" data-testid="admin-history-last">{words}</span></span><span className="chev">&rsaquo;</span>
        </button>
        {ws.series.format !== 'festival' && <CopyEvent ws={ws} />}
        <TypeControl ws={ws} />
      </div>
    </section>
  );
}
