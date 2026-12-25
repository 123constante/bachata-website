import type { ReactNode } from 'react';
import { WeekShell } from './WeekShell';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { RAFFLE_COPY, type R4RaffleModel } from '@/modules/organiser/p3/r4/r4RaffleModel';

/** Raffle in the Weekly screen's layout (prototype). Same model and words as the live R4RaffleV2. */
export function R4RaffleFrameV2({ id, name, switchCard, when, children }: { id: string; name: string; switchCard: ReactNode; when: string | null; children: ReactNode }) {
  return (
    <WeekShell back={name} to={P3_PATHS.event(id)} title="Raffle" small={when ?? name} data-testid="r4-raffle" data-id={id} data-v2="1">
      {switchCard}
      {children}
    </WeekShell>
  );
}

/** A one-line state (loading, no access, none, no night) in the new look. */
export function R4RaffleNoteV2({ testId, children, alert = false }: { testId: string; children?: ReactNode; alert?: boolean }) {
  if (!children) return <div data-testid={testId} aria-busy="true" style={{ height: 120, borderRadius: 20, background: '#f3eee9' }} />;
  return <p className="nb-why" role={alert ? 'alert' : undefined} data-testid={testId}>{children}</p>;
}

export function R4RaffleRetryV2({ onRetry }: { onRetry: () => void }) {
  return <button type="button" className="nb-chip wk-wide" onClick={onRetry}>Try again</button>;
}

export function R4RaffleBodyV2({ m, onAction }: { m: Extract<R4RaffleModel, { kind: 'night' }>; onAction: () => void }) {
  const a = m.action;
  return (
    <>
      <ol aria-label="Raffle steps" data-testid="r4-raffle-track" className="nb-chips wk-steps">
        {m.steps.map((st) => (
          <li key={st.word} aria-current={st.state === 'now' ? 'step' : undefined} data-state={st.state} className="nb-chip">
            {st.state === 'done' && <span aria-hidden="true">&#10003; </span>}{st.word}
          </li>
        ))}
      </ol>
      {m.entered !== null && (
        <div className="nh-tiles" data-cols={1}>
          <div className="nh-tile" data-testid="r4-raffle-entered"><span className="nh-num">{m.entered}</span><span className="nh-lab">entered</span></div>
        </div>
      )}
      {m.winner !== null && (
        <div className="nnt-block wk-person" data-testid="r4-raffle-winner"><span>Winner <strong>{m.winner}</strong></span></div>
      )}
      {m.entered !== null && <p className="nb-why" data-testid="r4-raffle-privacy">{RAFFLE_COPY.privacy}</p>}
      {m.locked && (
        <div data-testid="r4-raffle-locked"><h3 className="wk-head">{m.locked.title}</h3><p className="nb-why">{m.locked.body}</p></div>
      )}
      {m.story && (
        <div data-testid="r4-raffle-story"><h3 className="wk-head">{m.story.title}</h3><p className="nb-why">{m.story.body}</p></div>
      )}
      <div className="p3-tray">
        {a?.why && <p id="r4-raffle-why" className="p3-note">{a.why}</p>}
        <p id="r4-pick-help" className="p3-note" data-testid="r4-raffle-pick-why">{m.pickWhy}</p>
        <div className="p3-tray-row"><button type="button" className="p3-link" disabled aria-describedby="r4-pick-help" data-testid="r4-raffle-pick" style={{ opacity: .5 }}>Pick the winner</button></div>
        {a && <button type="button" className="p3-btn" disabled={!a.enabled} aria-describedby={a.why ? 'r4-raffle-why' : undefined} onClick={onAction} data-testid="r4-raffle-action" data-action={a.action}>{a.label}</button>}
      </div>
    </>
  );
}
