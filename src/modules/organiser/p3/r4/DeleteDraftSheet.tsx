import { useRef, useState, type CSSProperties } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { deleteDraft } from '../data/deleteDraft';
import { Sheet } from '../screens/Sheet';

/** S2.5a confirm sheet (flag organiserDraftV2). Values pasted from the owner mockup (night-timeline.html, "Draft today"); px only. */
const BODY: CSSProperties = { fontSize: 15, color: '#1d0a03', margin: 0 };
// fontWeight LAST: a `font: inherit` after it would reset the weight.
const MAIN: CSSProperties = { display: 'block', width: '100%', minHeight: 52, background: '#b3261e', color: '#fff', border: 0, borderRadius: 14, textAlign: 'center', marginTop: 12, fontFamily: 'inherit', fontSize: 16, cursor: 'pointer', fontWeight: 700 };
const KEEP: CSSProperties = { display: 'block', width: '100%', minHeight: 48, background: '#fff', color: '#1d0a03', border: '1.5px solid #e8e2dc', borderRadius: 14, textAlign: 'center', marginTop: 10, fontFamily: 'inherit', fontSize: 16, cursor: 'pointer', fontWeight: 600 };

export const deleteBodyOf = (name: string) => (name.trim() ? `${name} will be removed from your events.` : 'This draft will be removed from your events.');

/** Confirm, running, failed. `onDeleted` runs once on success; Keep (or Close) never calls the server. */
export function DeleteDraftSheet({ id, name, onDeleted, onClose, look = false, inline = false }: { id: string; name: string; onDeleted: () => void; onClose: () => void; look?: boolean; /** Organiser app: drawn in the page, under the row that opened it. */ inline?: boolean }) {
  const qc = useQueryClient();
  const sent = useRef(false);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<{ message: string; retry: boolean } | null>(null);
  const go = async () => {
    if (sent.current) return; // a double tap sends ONE call
    sent.current = true;
    setBusy(true);
    const r = await deleteDraft(qc, id);
    setBusy(false);
    if (r.ok) { onDeleted(); return; }
    sent.current = false;
    setFail({ message: r.message, retry: r.retry });
  };
  if (inline) {
    return (
      <div className="oa-sheet" data-testid="r4-delete-sheet">
        <small className="oa-lab">DELETE THIS DRAFT?</small>
        <p className={fail ? 'oa-note oa-del' : 'oa-note'} role={fail ? 'alert' : undefined} data-testid="r4-delete-body">{fail ? fail.message : deleteBodyOf(name)}</p>
        {(!fail || fail.retry) && <button type="button" className="oa-pill oa-del" disabled={busy} onClick={() => void go()} data-testid="r4-delete-go">{busy ? 'Deleting\u2026' : fail ? 'Try again' : 'Yes, delete it'}</button>}
        <button type="button" className="oa-pill" disabled={busy} onClick={onClose} data-testid="r4-delete-keep">Keep it</button>
      </div>
    );
  }
  return (
    <Sheet title="Delete this draft?" onClose={onClose} locked={busy}>
      <div data-testid="r4-delete-sheet" className={look ? 'r4me-dsheet' : undefined}>
        {fail
          ? <p style={{ ...BODY, color: '#b3261e' }} role="alert" data-testid="r4-delete-body">{fail.message}</p>
          : look ? null : <p style={BODY} data-testid="r4-delete-body">{deleteBodyOf(name)}</p>}
        {(!fail || fail.retry) && (
          <button type="button" className={look ? 'r4me-dyes' : undefined} style={look ? undefined : { ...MAIN, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={() => void go()} data-testid="r4-delete-go">
            {fail ? 'Try again' : look ? 'Yes, delete it' : 'Delete'}
          </button>
        )}
        <button type="button" className={look ? 'r4me-dkeep' : undefined} style={look ? undefined : KEEP} disabled={busy} onClick={onClose} data-testid="r4-delete-keep">{look ? 'Keep it' : 'Keep'}</button>
      </div>
    </Sheet>
  );
}
