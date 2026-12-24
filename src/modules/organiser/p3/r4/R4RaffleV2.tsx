import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { P3_PATHS } from '../shell/paths';
import type { RaffleNight } from '../events/raffle/raffleModel';
import { RAFFLE_COPY, type R4RaffleModel } from './r4RaffleModel';
import './raffleTimeline.css';

/** Raffle, Timeline look (flag organiserLookNight). Presentational: every fact comes in as a prop. Light only. */
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return { dow: DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '', day: d, month: MONTHS[m - 1] ?? '' };
};
/** "Friday 15 January" from an ISO date key (calendar day, no time zone). Always written in full. */
export function dayFull(date: string): string {
  const p = parts(date);
  return `${p.dow} ${p.day} ${p.month}`;
}
export const monthOf = (date: string): string => parts(date).month;
/** Every winner's name on a date; a winner without a name reads "Name not shown". */
export const winnersOf = (n: RaffleNight): string[] =>
  (n.winners?.map((w) => w.name) ?? (n.winner ? [n.winner.firstName] : [])).map((x) => x ?? RAFFLE_COPY.noName);

export function R4RaffleFrameV2({ id, name, switchCard, children }: { id: string; name: string; switchCard: ReactNode; children: ReactNode }) {
  return (
    <div className="rtl-o" data-testid="r4-raffle" data-id={id} data-v2="1">
      <header className="bar">
        <Link to={P3_PATHS.event(id)} className="bk" aria-label={`Back to ${name}`} data-testid="r4-raffle-back">&larr;</Link>
        <div><small>{name}</small><h1>Raffle</h1></div>
      </header>
      {switchCard}
      <div className="in rtl-rest">{children}</div>
    </div>
  );
}

/** A one-line state (loading, no access, none, no event) in the Timeline look. */
export function R4RaffleNoteV2({ testId, children, alert = false }: { testId: string; children?: ReactNode; alert?: boolean }) {
  if (!children) return <div data-testid={testId} aria-busy="true" style={{ height: 120, borderRadius: 20, background: '#f7f3ef' }} />;
  return <p className={alert ? undefined : 'plain'} role={alert ? 'alert' : undefined} data-testid={testId}>{children}</p>;
}

export function R4RaffleRetryV2({ onRetry }: { onRetry: () => void }) {
  return <button type="button" className="quiet" style={{ marginTop: 14 }} onClick={onRetry}>Try again</button>;
}

/** The link to the party's past events, under the list (and under "no event" and "could not load"). */
export function R4RafflePastLink({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className="linkrow" onClick={onOpen} data-testid="r4-raffle-past">Past events <span aria-hidden="true">&rsaquo;</span></button>;
}

type Kind = 'w' | 'wait' | 'off' | 'lock' | 'x';
const kindOf = (n: RaffleNight): Kind =>
  n.chip === 'cancelled' ? 'x' : winnersOf(n).length ? 'w' : n.chip === 'locked' ? 'lock' : n.raffleOn ? 'wait' : 'off';
const lineOf = (n: RaffleNight, k: Kind): string => {
  const names = winnersOf(n);
  return k === 'w' ? `${names.length > 1 ? 'Winners' : 'Winner'}: ${names.join(', ')}` : k === 'wait' ? 'Winner: not picked yet' : k === 'off' ? 'Raffle off' : k === 'lock' ? RAFFLE_COPY.lockedTitle : 'Cancelled';
};

/**
 * Every coming event with its raffle, by month, raffle on first; events with the raffle off (or cancelled) sit under "Off".
 * The first 8 show. A row opens that date in the organiser's events. No entrant count, ever.
 */
export function R4RaffleNights({ seriesId, nights = [], today, handSet = [] }: {
  seriesId: string; nights: readonly RaffleNight[]; today: string;
  /** Dates set by hand, which the main switch leaves alone. The read does not say this yet: only the drawing passes it. */
  handSet?: readonly string[];
}) {
  const [more, setMore] = useState(false);
  const coming = nights.filter((n) => n.date >= today).map((n) => ({ n, k: kindOf(n) })).sort((a, b) => a.n.date.localeCompare(b.n.date));
  const isOff = (k: Kind) => k === 'off' || k === 'x';
  const all = [...coming.filter((r) => !isOff(r.k)), ...coming.filter((r) => r.k === 'off'), ...coming.filter((r) => r.k === 'x')];
  if (all.length === 0) return null;
  const groups: { g: string; rows: typeof all }[] = [];
  for (const r of more ? all : all.slice(0, 8)) {
    const g = isOff(r.k) ? 'Off' : monthOf(r.n.date);
    const last = groups[groups.length - 1];
    if (last && last.g === g) last.rows.push(r); else groups.push({ g, rows: [r] });
  }
  return (
    <div data-testid="r4-raffle-nights">
      {groups.map(({ g, rows }) => (
        <div key={g}>
          <h2 className="mh">{g}</h2>
          <ol>
            {rows.map(({ n, k }) => {
              const p = parts(n.date);
              return (
                <li key={n.occurrenceId} data-date={n.date}>
                  <Link to={P3_PATHS.eventNight(seriesId, n.occurrenceId)} className={`tlrow k-${k}${g === 'Off' ? ' wd' : ''}`}>
                    <i className="dot" />
                    <span className="dt">{g === 'Off' ? dayFull(n.date) : `${p.dow} ${p.day}`}</span>
                    <span className="tx">{lineOf(n, k)}{handSet.includes(n.date) ? ' (set by hand)' : ''}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
      {!more && all.length > 8 && <button type="button" className="more" data-more="1" onClick={() => setMore(true)}>Show more <span aria-hidden="true">&darr;</span></button>}
    </div>
  );
}

/** The next event's own raffle: its date, the Open / Closed / Winner track, the story or the winners, and the one button. */
export function R4RaffleBodyV2({ m, date, names, onAction }: {
  m: Extract<R4RaffleModel, { kind: 'night' }>; onAction: () => void;
  /** The event's date (YYYY-MM-DD) for the big line. */
  date?: string | null;
  /** Every winner's name; absent, the model's one name is shown. */
  names?: readonly string[];
}) {
  const a = m.action;
  const who = names?.length ? names : m.winner !== null ? [m.winner] : [];
  return (
    <section className="nx" data-testid="r4-raffle-next">
      <p className="lbl">Next event</p>
      {date && <p className="big" data-testid="r4-raffle-when">{dayFull(date)}</p>}
      <ol className="trk" aria-label="Raffle steps" data-testid="r4-raffle-track">
        {m.steps.map((s) => (
          <li key={s.word} className={s.state} aria-current={s.state === 'now' ? 'step' : undefined} data-state={s.state}>
            <i />{s.state === 'done' && <span aria-hidden="true">&#10003; </span>}{s.word}
          </li>
        ))}
      </ol>
      {m.locked && (
        <div data-testid="r4-raffle-locked">
          <p className="story">{m.locked.title}</p>
          <p className="l">{m.locked.body}</p>
        </div>
      )}
      {m.story && (
        <div data-testid="r4-raffle-story">
          <p className="story">{m.story.title}</p>
          {[m.story.body, ...(m.story.more ?? [])].map((t) => <p key={t} className="l">{t}</p>)}
        </div>
      )}
      {m.winner !== null && (
        <div className="wn" data-testid="r4-raffle-winner"><small>{who.length > 1 ? 'Winners' : 'Winner'}</small><b>{who.join(', ')}</b></div>
      )}
      {a && (
        <>
          <button type="button" className={a.action === 'open' ? 'go' : 'quiet'} disabled={!a.enabled} aria-describedby={a.why ? 'r4-raffle-why' : undefined} onClick={onAction} data-testid="r4-raffle-action" data-action={a.action}>
            {a.label}{a.action === 'message' && <span aria-hidden="true"> &rarr;</span>}
          </button>
          {a.why && <p id="r4-raffle-why" className="why">{a.why}</p>}
        </>
      )}
    </section>
  );
}
