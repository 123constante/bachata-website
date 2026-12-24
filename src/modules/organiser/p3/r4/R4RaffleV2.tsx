import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { P3_PATHS } from '../shell/paths';
import type { RaffleNight } from '../events/raffle/raffleModel';
import { shortDay } from './r4EventsModel';
import { RAFFLE_COPY, type R4RaffleModel } from './r4RaffleModel';

/** Raffle, new look (flag organiserLookNight). Same model and words as R4Raffle; all styles inline, light only. */
const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, padding: '22px 20px 20px', color: '#1d0a03' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 20, border: 0, borderRadius: 15, background: '#f0703a', color: '#1d0a03', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', boxSizing: 'border-box', cursor: 'pointer' };
const QUIET: CSSProperties = { ...BTN, background: '#fff', border: '1px solid #e4dbd2', marginTop: 12 };
const NOTE: CSSProperties = { fontSize: 16, color: '#5f5248', margin: '8px 0 0' };
const LINK: CSSProperties = { display: 'inline-flex', alignItems: 'center', minHeight: 44, minWidth: 44, padding: 0, border: 0, background: 'none', color: '#a8461a', textDecoration: 'none', fontSize: 16, fontFamily: 'inherit', cursor: 'pointer' };
const OFF: CSSProperties = { opacity: 0.5, cursor: 'default' };

export function R4RaffleFrameV2({ id, name, switchCard, when, children }: { id: string; name: string; switchCard: ReactNode; when: string | null; children: ReactNode }) {
  return (
    <div data-testid="r4-raffle" data-id={id} data-v2="1" style={{ display: 'flex', flexDirection: 'column', gap: 28, background: '#fff', color: '#1d0a03', padding: '8px 0' }}>
      <div>
        <Link to={P3_PATHS.event(id)} style={LINK} data-testid="r4-raffle-back">&larr; {name}</Link>
        <h1 style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0 }}>Raffle</h1>
      </div>
      {switchCard}
      {when && <p style={{ ...NOTE, margin: 0 }} data-testid="r4-raffle-when">{when}</p>}
      {children}
    </div>
  );
}

/** A one-line state (loading, no access, none, no night) in the new look. */
export function R4RaffleNoteV2({ testId, children, alert = false }: { testId: string; children?: ReactNode; alert?: boolean }) {
  if (!children) return <div data-testid={testId} aria-busy="true" style={{ height: 120, borderRadius: 20, background: '#f3eee9' }} />;
  return <p style={{ ...NOTE, margin: 0 }} role={alert ? 'alert' : undefined} data-testid={testId}>{children}</p>;
}

export function R4RaffleRetryV2({ onRetry }: { onRetry: () => void }) {
  return <button type="button" style={{ ...QUIET, marginTop: 8 }} onClick={onRetry}>Try again</button>;
}

const winnersOf = (n: RaffleNight): string[] =>
  (n.winners?.map((w) => w.name) ?? (n.winner ? [n.winner.firstName] : [])).map((x) => x ?? RAFFLE_COPY.noName);

/** Coming nights, raffle on first, each with its date and every winner's name. No entrant count. Past nights stay in Past events. */
export function R4RaffleNights({ nights = [], today, v2 }: { nights: readonly RaffleNight[]; today: string; v2: boolean }) {
  const [shown, setShown] = useState(8);
  const on = (n: RaffleNight) => n.raffleOn && n.chip !== 'cancelled';
  const list = nights.filter((n) => n.date >= today).sort((a, b) => Number(on(b)) - Number(on(a)) || a.date.localeCompare(b.date));
  if (list.length === 0) return null;
  return (
    <section style={v2 ? { ...CARD, padding: '6px 20px' } : undefined} className={v2 ? undefined : 'r4-card'} data-testid="r4-raffle-nights">
      <ul aria-label="Raffle nights" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {list.slice(0, shown).map((n, i) => {
          const names = winnersOf(n);
          const line = n.chip === 'cancelled' ? 'Cancelled' : names.length ? `${names.length > 1 ? 'Winners' : 'Winner'}: ${names.join(', ')}` : n.raffleOn ? 'Winner: not picked yet' : 'Raffle off';
          return (
            <li key={n.occurrenceId} data-date={n.date} style={{ padding: '12px 0', borderTop: i ? '1px solid #e4dbd2' : 0, overflowWrap: 'anywhere' }}>
              <span style={{ display: 'block', fontSize: 17, fontWeight: 600 }}>{shortDay(n.date)}</span>
              <span style={{ display: 'block', fontSize: 15, opacity: 0.75 }}>{line}</span>
            </li>
          );
        })}
      </ul>
      {list.length > shown && <button type="button" style={{ ...LINK, color: v2 ? LINK.color : 'inherit', textDecoration: 'underline' }} onClick={() => setShown(shown + 8)}>Show more</button>}
    </section>
  );
}

export function R4RaffleBodyV2({ m, onAction }: { m: Extract<R4RaffleModel, { kind: 'night' }>; onAction: () => void }) {
  const a = m.action;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <section style={CARD}>
        <ol aria-label="Raffle steps" data-testid="r4-raffle-track" style={{ display: 'flex', gap: 8, listStyle: 'none', margin: 0, padding: 0 }}>
          {m.steps.map((s) => (
            <li key={s.word} aria-current={s.state === 'now' ? 'step' : undefined} data-state={s.state} style={{ flex: 1, fontSize: 14, color: s.state === 'next' ? '#5f5248' : '#1d0a03', fontWeight: s.state === 'now' ? 700 : 400 }}>
              <span style={{ display: 'block', height: 6, borderRadius: 3, marginBottom: 6, background: s.state === 'next' ? '#e4dbd2' : '#f0703a' }} />
              {s.state === 'done' && <span aria-hidden="true">&#10003; </span>}{s.word}
            </li>
          ))}
        </ol>
        {m.story && (
          <div style={{ margin: '20px 0 0' }} data-testid="r4-raffle-story">
            <p style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>{m.story.title}</p>
            {[m.story.body, ...(m.story.more ?? [])].map((t) => <p key={t} style={NOTE}>{t}</p>)}
          </div>
        )}
        {m.winner !== null && (
          <p style={{ margin: '16px 0 0', fontSize: 17, color: '#5f5248' }} data-testid="r4-raffle-winner">Winner <strong style={{ display: 'block', fontSize: 28, lineHeight: 1.15, color: '#1d0a03' }}>{m.winner}</strong></p>
        )}
        {a && (
          <>
            <button type="button" style={{ ...BTN, ...(a.enabled ? null : OFF) }} disabled={!a.enabled} aria-describedby={a.why ? 'r4-raffle-why' : undefined} onClick={onAction} data-testid="r4-raffle-action" data-action={a.action}>{a.label}</button>
            {a.why && <p id="r4-raffle-why" style={NOTE}>{a.why}</p>}
          </>
        )}
      </section>
      {m.locked && (
        <section style={CARD} data-testid="r4-raffle-locked">
          <p style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>{m.locked.title}</p>
          <p style={NOTE}>{m.locked.body}</p>
        </section>
      )}
    </div>
  );
}
