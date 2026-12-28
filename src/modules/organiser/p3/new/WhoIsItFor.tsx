import { useContext, useLayoutEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { R4PickerCtx } from '@/modules/organiser/p3/r4/R4Shell';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { initials } from '@/modules/organiser/p3/new/StartGate';
import '@/modules/organiser/p3/new/create.css';
import './whoFor.css';

/*
 * Admin only: the first step of New event, "Who is it for?", and the "For X" line on every step after it.
 * Show-only: the pages and what a tap does come in as props.
 */
export interface WhoPage { id: string; name: string; photo: string | null; town: string | null; mine: boolean; live: boolean }
export type WhoState = { s: 'loading' } | { s: 'error'; onRetry: () => void } | { s: 'ready'; pages: readonly WhoPage[] };

/** Your pages first, then A to Z. */
const whoOrder = (pages: readonly WhoPage[]): WhoPage[] =>
  [...pages].sort((a, b) => Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name, 'en-GB'));

export function WhoIsItFor({ state, onPick }: { state: WhoState; onPick: (id: string) => void }) {
  const setPicker = useContext(R4PickerCtx);
  useLayoutEffect(() => { setPicker?.(true); return () => setPicker?.(false); }, [setPicker]);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = state.s === 'ready' ? whoOrder(state.pages).filter((p) => p.name.toLowerCase().includes(needle)) : [];
  return (
    <main className="p3-main p3-main-pushed" data-testid="p3-new-who" data-mcp="on">
      <div className="p3-mcp-nav"><Link to={P3_PATHS.events} className="p3-mcp-back" data-testid="org-back">&lsaquo; My events</Link></div>
      <div className="p3-start">
        <h2 className="p3-start-title">Who is it for?</h2>
        {state.s === 'loading' && <div className="p3-who-list" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="p3-who-bone" />)}</div>}
        {state.s === 'error' && (
          <div className="p3-start-stack" role="alert">
            <p className="p3-start-why">We could not load the organisers.</p>
            <button type="button" className="p3-start-main" onClick={state.onRetry}>Try again</button>
          </div>
        )}
        {state.s === 'ready' && (
          <>
            <input type="search" className="p3-who-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search organisers" aria-label="Search organisers" />
            {shown.length === 0 && <p className="p3-start-note">No organiser matches &ldquo;{q.trim()}&rdquo;.</p>}
            <ul className="p3-who-list">
              {shown.map((p) => (
                <li key={p.id}>
                  <button type="button" className="p3-who-row" disabled={!p.live} onClick={() => onPick(p.id)} data-testid="p3-who-row" data-org={p.id}>
                    {p.photo
                      ? <img className="p3-who-photo" src={p.photo} alt="" loading="lazy" decoding="async" />
                      : <span className="p3-who-photo p3-who-ini" aria-hidden="true">{initials(p.name)}</span>}
                    <span className="p3-who-text">
                      <span className="p3-who-name">{p.name}</span>
                      <span className="p3-who-sub">{[p.mine ? 'Your page' : null, p.town, p.live ? null : 'Not live yet'].filter(Boolean).join(' \u00b7 ')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}

export interface ForPage {
  name: string; onChange?: () => void; error?: string | null;
  /** Change waits while a save or a send is running. */
  changeOff?: boolean;
}

export function ForLine({ forPage }: { forPage: ForPage }) {
  return (
    <div className="p3-for" data-testid="p3-new-for-line">
      <span className="p3-for-name">For <b>{forPage.name}</b></span>
      {forPage.onChange && <button type="button" className="p3-for-change" disabled={forPage.changeOff} onClick={forPage.onChange}>Change</button>}
      {forPage.error && <p className="p3-for-error" role="alert">{forPage.error}</p>}
    </div>
  );
}
