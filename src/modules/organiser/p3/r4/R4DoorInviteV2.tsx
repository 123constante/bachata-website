import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { P3_PATHS } from '../shell/paths';
import { R4_DOOR_INVITE_COPY as C, type R4DoorInviteModel } from './r4DoorInviteModel';

/** Door invite link page, new look (flag organiserLookNight). Same model, words and handlers as R4DoorInvite; all styles inline, light only. */
const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: '22px 20px 20px', color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 99, background: '#1d0a03', color: '#ffffff', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', boxSizing: 'border-box', cursor: 'pointer' };
const QUIET: CSSProperties = { ...BTN, background: '#fff', color: '#1d0a03', border: '1px solid #e4dbd2', marginTop: 12 };
const NOTE: CSSProperties = { fontSize: 16, color: '#5f5248', margin: '8px 0 0' };
const LINK: CSSProperties = { display: 'inline-flex', alignItems: 'center', minHeight: 44, minWidth: 44, color: '#a8461a', textDecoration: 'none', fontSize: 16, fontFamily: 'inherit' };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 20px', color: '#1d0a03', textDecoration: 'none', boxSizing: 'border-box', width: '100%', fontSize: 17, position: 'relative' };

export interface R4DoorInviteV2Props {
  m: R4DoorInviteModel;
  alertWhy: boolean;
  copied: boolean | null;
  nights: ReadonlyArray<{ id: string; name: string }>;
  eventId: string | null;
  onChoose: (id: string) => void;
  onRetryLoad: () => void;
  onCopy: () => void;
  onShare: () => void;
  onNightRetry: () => void;
}

export function R4DoorInviteV2(p: R4DoorInviteV2Props) {
  const { m } = p;
  return (
    <div data-testid="r4-door-invite" data-v2="1" style={{ display: 'flex', flexDirection: 'column', gap: 28, background: '#fff', color: '#1d0a03', padding: '8px 0' }}>
      <div>
        <Link to={P3_PATHS.youTeam} style={LINK} data-testid="r4-door-invite-back">&larr; Team</Link>
        <h1 style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0 }}>Door invite link</h1>
      </div>
      {m.load === 'loading' ? (
        <div aria-busy="true" data-testid="r4-door-invite-loading" style={{ height: 160, borderRadius: 20, background: '#f3eee9' }} />
      ) : m.load === 'error' ? (
        <div style={CARD} role="alert" data-testid="r4-door-invite-error">
          <p style={{ ...NOTE, margin: 0, color: '#b3261e' }}>We couldn&rsquo;t load your nights. Nothing was changed.</p>
          <button type="button" style={QUIET} onClick={p.onRetryLoad}>Try again</button>
        </div>
      ) : (
        <>
          <div style={{ ...CARD, padding: 0, overflow: 'hidden' }}>
            {m.pick && (
              <label style={ROW} data-testid="r4-door-invite-pick">
                <span style={{ flex: 1, minWidth: 0 }}>{m.pick}</span>
                {m.pickable && (
                  <>
                    <span aria-hidden="true" style={{ color: '#5f5248' }}>&#9662;</span>
                    <select aria-label={`Change night, now showing ${m.pick}`} value={p.eventId ?? ''} onChange={(e) => p.onChoose(e.target.value)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, fontSize: 16 }}>
                      {p.nights.map((r) => <option key={r.id} value={r.id}>{r.name.trim() || 'No name yet'}</option>)}
                    </select>
                  </>
                )}
              </label>
            )}
            {m.previewFor && (
              <Link to={P3_PATHS.eventDoor(m.previewFor)} style={{ ...ROW, borderTop: m.pick ? '1px solid #e4dbd2' : 0 }} data-testid="r4-door-invite-preview">
                <span style={{ flex: 1 }}>{C.preview}</span>
                <span aria-hidden="true" style={{ color: '#5f5248' }}>&rsaquo;</span>
              </Link>
            )}
          </div>
          <section style={CARD}>
            <p style={{ ...NOTE, margin: 0 }} data-testid="r4-door-invite-intro">{C.intro}</p>
            <button type="button" style={{ ...BTN, ...(m.canCopy ? null : { opacity: 0.5, cursor: 'default' }) }} disabled={!m.canCopy} aria-describedby={m.copyWhy ? 'r4-door-invite-why' : undefined} onClick={p.onCopy} data-testid="r4-door-invite-copy">{m.busy ? C.copying : C.copy}</button>
            {m.copyWhy && <p id="r4-door-invite-why" style={NOTE} role={p.alertWhy ? 'alert' : undefined} data-testid="r4-door-invite-why">{m.copyWhy}</p>}
            {m.nightRetry && <button type="button" style={QUIET} onClick={p.onNightRetry} data-testid="r4-door-invite-night-retry">{C.retry}</button>}
          </section>
          {m.link && (
            <section style={CARD} data-testid="r4-door-invite-link">
              <p style={{ ...NOTE, margin: 0, fontWeight: 600 }}>{C.linkLabel}</p>
              <p style={{ margin: '4px 0 0', fontSize: 14, wordBreak: 'break-all', userSelect: 'all' }} data-testid="r4-door-invite-url">{m.link.url}</p>
              {m.link.ends && <p style={NOTE} data-testid="r4-door-invite-ends">Access ends {m.link.ends}.</p>}
              <p style={NOTE}>{C.oneUse}</p>
              {p.copied !== null && <p style={{ ...NOTE, color: p.copied ? '#17663f' : '#5f5248' }} role="status" data-testid="r4-door-invite-copied">{p.copied ? C.copied : C.copyFailed}</p>}
              <button type="button" style={QUIET} onClick={p.onShare} data-testid="r4-door-invite-share">{C.share}</button>
            </section>
          )}
          {m.facts.length > 0 && (
            <div data-testid="r4-door-invite-facts">
              {m.facts.map((f) => <p key={f} style={{ ...NOTE, margin: '4px 0 0' }}>{f}</p>)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
