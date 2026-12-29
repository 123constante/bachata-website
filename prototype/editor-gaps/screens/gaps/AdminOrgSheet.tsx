import { useState } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import '@/modules/organiser/p3/v2/orgSheet.css';
import './gaps.css';

export interface AdminOrgPage { id: string; name: string; town: string | null }

/** How many search results are listed before the admin is asked to type more. */
const SHOWN = 6;

/**
 * Admin's organisers sheet: any live organiser page, found by search. Shows only: the pages, the block and the save
 * state come in as props. Taking the old page off and picking the new one is one Save.
 */
export function AdminOrgSheet({ current, pages, startQuery, startPicked, loading, loadFailed, blocked, busy, saveFailed, onRetryLoad, onSave, onClose }: {
  current: AdminOrgPage[]; pages: AdminOrgPage[]; loading?: boolean; loadFailed?: boolean;
  /** Drawing only: the typed words and picks a case opens with. */
  startQuery?: string; startPicked?: AdminOrgPage[];
  /** Why the organiser cannot be changed now. Set = look only. */
  blocked?: string | null;
  busy?: boolean; saveFailed?: boolean;
  onRetryLoad: () => void; onSave: (ids: string[]) => void; onClose: () => void;
}) {
  const [picked, setPicked] = useState<AdminOrgPage[]>(startPicked ?? current);
  const [query, setQuery] = useState(startQuery ?? '');
  const on = new Set(picked.map((p) => p.id));
  const q = query.trim().toLowerCase();
  const found = q ? pages.filter((p) => !on.has(p.id) && `${p.name} ${p.town ?? ''}`.toLowerCase().includes(q)) : [];
  const same = picked.length === current.length && current.every((p) => on.has(p.id));
  const locked = !!blocked || !!busy;
  return (
    <V2Sheet open title="Organisers" closeWord="Close" onClose={onClose} className="org-sheet">
      {blocked && (
        <div className="org-box" role="status">
          <b>You cannot change this now</b>
          <span className="org-why">{blocked}</span>
        </div>
      )}
      {picked.length === 0 ? <p className="org-why org-plain">No organiser picked. Search for one below.</p> : (
        <div className="org-sq">
          {picked.map((p) => (
            <button key={p.id} type="button" className="org-tile" aria-pressed disabled={locked} onClick={() => setPicked((v) => v.filter((x) => x.id !== p.id))}>
              {p.name}
              <small>{blocked ? p.town ?? '' : 'Tap to take off'}</small>
            </button>
          ))}
        </div>
      )}
      {!blocked && (loading ? <p className="org-why org-plain" role="status">Loading organiser pages&hellip;</p> : loadFailed ? (
        <div className="org-box">
          <b>Could not load the pages</b>
          <span className="org-why">Check your signal and try again.</span>
          <button type="button" className="org-ghost" onClick={onRetryLoad}>Try again</button>
        </div>
      ) : (
        <>
          <input className="org-search" type="search" aria-label="Search organiser pages" placeholder="Search organiser pages" value={query} disabled={locked} onChange={(e) => setQuery(e.target.value)} />
          {found.slice(0, SHOWN).map((p) => (
            <button key={p.id} type="button" className="org-row" disabled={locked} onClick={() => { setPicked((v) => [...v, p]); setQuery(''); }}>
              <b>{p.name}</b>
              <span>{p.town}</span>
            </button>
          ))}
          {found.length > SHOWN && <p className="org-why org-plain">{found.length - SHOWN} more. Keep typing.</p>}
          {q && found.length === 0 && <p className="org-why org-plain" role="status">No live page matches that.</p>}
        </>
      ))}
      {saveFailed && <p className="org-fail" role="alert">Not saved. Your choice is still here.</p>}
      {blocked
        ? <button type="button" className="org-main" onClick={onClose}>OK</button>
        : <button type="button" className="org-main" disabled={same || picked.length === 0 || busy} onClick={() => onSave(picked.map((p) => p.id))}>{busy ? 'Saving\u2026' : saveFailed ? 'Try again' : 'Save'}</button>}
    </V2Sheet>
  );
}
