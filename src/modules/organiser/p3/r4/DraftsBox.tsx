import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { shortDate } from '@/modules/organiser/home/homeView';
import { P3_PATHS } from '../shell/paths';
import { DeleteDraftSheet } from './DeleteDraftSheet';
import { draftsOf, type V2Draft } from './r4HomeV2Model';

/**
 * S2.5b Home Drafts box (switch organiserDraftV2; the caller mounts it only when ON). Values pasted from the
 * owner mockup (drafts-options look 1); px only, light only (.claude/rules/dashboard-look.md). Delete = the
 * S2.5a sheet and RPC unchanged; after a delete Home (onDeleted) hides the event while home_v1 re-reads (as My events).
 */
const MUTE = '#6b5f57';
const LABEL: CSSProperties = { display: 'block', fontSize: 13, color: MUTE, margin: '0 0 6px' };
const BOX: CSSProperties = { border: '1px solid #e8e2dc', borderRadius: 16, overflow: 'hidden', marginBottom: 14 };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, minHeight: 60, padding: '6px 12px' };
const OPEN: CSSProperties = { flex: 1, minWidth: 0, minHeight: 48, border: 0, background: 'none', padding: 0, textAlign: 'left', color: 'inherit', fontFamily: 'inherit', fontSize: 16, cursor: 'pointer' };
// The S2.5a Delete (R4EventsV2 DEL); fontWeight LAST (a `font: inherit` after it resets it).
const DEL: CSSProperties = { flex: 'none', minHeight: 44, padding: '0 14px', borderRadius: 12, border: '2px solid #b3261e', background: 'none', color: '#b3261e', fontFamily: 'inherit', fontSize: 15, cursor: 'pointer', fontWeight: 700 };
const ALL: CSSProperties = { display: 'block', width: '100%', minHeight: 48, border: '1.5px solid #e8e2dc', borderRadius: 14, background: '#fff', color: '#1d0a03', textAlign: 'center', fontFamily: 'inherit', fontSize: 16, cursor: 'pointer', fontWeight: 600 };
export const UNTITLED = 'Untitled event';

/** `home`: the home_v1 read, else the chosen page alone (the S2.5a owner-fact fallback). `onDeleted`: Home hides that id everywhere. */
type Props = { rows: Parameters<typeof draftsOf>[0]; home: Parameters<typeof draftsOf>[1]; today: string; pageId: string | null; onDeleted: (id: string) => void };

export function DraftsBox({ rows, home, today, pageId, onDeleted }: Props) {
  const navigate = useNavigate();
  const [asking, setAsking] = useState<V2Draft | null>(null);
  const [deleted, setDeleted] = useState(false);
  const d = useMemo(() => draftsOf(rows, home), [rows, home]);
  // another page chosen: no sheet or line carries over
  useEffect(() => { setAsking(null); setDeleted(false); }, [pageId]);
  if (d.total === 0 && !deleted) return null;
  const note = d.shown.some((x) => x.owner !== true);
  return (
    <section aria-label="Drafts" data-testid="r4-drafts">
      <div role="status">{deleted && <p style={{ fontSize: 14, color: '#17713a', margin: '0 0 10px', fontWeight: 600 }} data-testid="r4-delete-done">Draft deleted.</p>}</div>
      {d.total > 0 && (
        <>
          <span style={LABEL}>Drafts</span>
          <div style={BOX} data-testid="r4-drafts-box">
            {d.shown.map((x, i) => {
              const name = x.name || UNTITLED;
              return (
                <div key={x.seriesId} style={{ ...ROW, borderTop: i ? '1px solid #e8e2dc' : 0 }} data-testid="r4-draft-row" data-id={x.seriesId}>
                  <button type="button" style={OPEN} onClick={() => navigate(P3_PATHS.event(x.seriesId))} data-testid="r4-draft-open">
                    <span style={{ display: 'block', fontWeight: 700, overflowWrap: 'anywhere' }}>{name}</span>
                    <span style={{ display: 'block', fontSize: 14, color: MUTE }} data-testid="r4-draft-line">Not live yet{x.date && <> &middot; {shortDate(x.date, today)}</>}</span>
                  </button>
                  {x.owner === true && (
                    <button type="button" style={DEL} aria-label={`Delete draft ${name}`} onClick={() => { setDeleted(false); setAsking(x); }} data-testid="r4-delete-draft">Delete</button>
                  )}
                </div>
              );
            })}
          </div>
          {note && <p style={{ fontSize: 13, color: MUTE, margin: '-8px 0 14px' }} data-testid="r4-delete-owner-note">Only the owner can delete a draft.</p>}
          {d.total > 3 && <button type="button" style={ALL} onClick={() => navigate(`${P3_PATHS.events}?show=drafts`)} data-testid="r4-drafts-all">See all drafts ({d.total})</button>}
        </>
      )}
      {asking && (
        <DeleteDraftSheet id={asking.seriesId} name={asking.name} onClose={() => setAsking(null)}
          onDeleted={() => { onDeleted(asking.seriesId); setAsking(null); setDeleted(true); }} />
      )}
    </section>
  );
}
