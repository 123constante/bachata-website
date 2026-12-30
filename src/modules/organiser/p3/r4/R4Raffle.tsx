import { useState } from 'react';
import { Link } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import { londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../events/eventModel';
import type { Night } from '../events/eventsModel';
import { ComingSoonRaffle, SeriesSwitchCard, rowFor, useRaffleNights } from '../events/raffle/RaffleParts';
import { RaffleSheet } from '../events/raffle/RaffleSheet';
import { WorkspaceGate } from '../screens/EventPage';
import { P3_PATHS } from '../shell/paths';
import { useEventChoice } from './EventChoice';
import { nightsOfChoice } from './r4Nights';
import { useRowOnAnyPage } from './useRowOnAnyPage';
import { shortDay } from './r4EventsModel';
import { PastDateSheet, PastEventsSheet, type PastDate } from './PastSheets';
import { R4RaffleBodyV2, R4RaffleFrameV2, R4RaffleNights, R4RaffleNoteV2, R4RafflePastLink, R4RaffleRetryV2, dayFull, winnersOf } from './R4RaffleV2';
import { r4RaffleOf, type R4RaffleModel } from './r4RaffleModel';
import { courseStop, raffleClassOf, story, type RaffleNight } from '../events/raffle/raffleModel';

function Check() {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>;
}

function Body({ m, onAction }: { m: Extract<R4RaffleModel, { kind: 'night' }>; onAction: () => void }) {
  return (
    <>
      <ol aria-label="Raffle steps" className="r4-track" data-testid="r4-raffle-track">
        {m.steps.map((s) => (
          <li key={s.word} aria-current={s.state === 'now' ? 'step' : undefined} className={`r4-step r4-step-${s.state}`} data-state={s.state}>
            <span className="r4-step-bar" />
            <span className="r4-step-w">{s.state === 'done' && <Check />}{s.word}</span>
          </li>
        ))}
      </ol>
      {m.winner !== null && (
        <div className="r4-tiles">
          <div className="r4-card r4-tile" data-testid="r4-raffle-winner"><div className="r4-label">Winner</div><div className="r4-num r4-num-name">{m.winner}</div></div>
        </div>
      )}
      {m.locked && (
        <div className="r4-card r4-callout" data-testid="r4-raffle-locked">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#464646" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
          <div className="r4-row-body"><span className="r4-row-t">{m.locked.title}</span><span className="r4-row-line">{m.locked.body}</span></div>
        </div>
      )}
      {m.story && (
        <div className="r4-card r4-callout" data-testid="r4-raffle-story">
          <div className="r4-row-body"><span className="r4-row-t">{m.story.title}</span>{[m.story.body, ...(m.story.more ?? [])].map((t) => <span key={t} className="r4-row-line">{t}</span>)}</div>
        </div>
      )}
      {m.action && (
        <div>
          <button type="button" className="r4-btn r4-btn-42 r4-btn-quiet" disabled={!m.action.enabled} aria-describedby={m.action.why ? 'r4-raffle-why' : undefined}
            onClick={onAction} data-testid="r4-raffle-action" data-action={m.action.action}>{m.action.label}</button>
          {m.action.why && <p id="r4-raffle-why" className="r4-hint">{m.action.why}</p>}
        </div>
      )}
    </>
  );
}

/** A course says its own words: class 1 is the prize, and the winner's line names it. */
const courseWords = (m: R4RaffleModel, n: RaffleNight | null): R4RaffleModel =>
  (m.kind === 'night' && n && !m.locked ? { ...m, story: story(n, true) } : m);

function Live({ night: nextDate, onPast }: { night: Night; onPast: () => void }) {
  const q = useRaffleNights(nextDate.seriesId);
  const [sheet, setSheet] = useState(false);
  // A course's one raffle is class 1, whichever class comes next.
  const classOne = q.isCourse && q.all ? raffleClassOf(q.all) : null;
  const night: Night = classOne ? { ...nextDate, date: classOne.date, dayLabel: dayFull(classOne.date) } : nextDate;
  const stop = q.isCourse && q.all && q.data?.kind === 'ok' ? courseStop(q.all, classOne, q.free) : null;
  // New look (flag organiserLookNight): same read and same model; after every hook, so hook order is stable.
  if (flags.organiserLookNight) {
    if (q.isPending) return <R4RaffleNoteV2 testId="r4-raffle-loading" />;
    if (q.isError) return <div><R4RaffleNoteV2 testId="r4-raffle-error" alert>We couldn&rsquo;t load the raffle. Nothing was changed.</R4RaffleNoteV2><R4RaffleRetryV2 onRetry={() => void q.refetch()} /><R4RafflePastLink onOpen={onPast} /></div>;
    if (q.data.kind === 'refused') return <R4RaffleNoteV2 testId="r4-raffle-noaccess">Raffles are managed by this page&rsquo;s team. Ask an owner.</R4RaffleNoteV2>;
    if (stop) return <><R4RaffleNoteV2 testId="r4-raffle-course">{stop}</R4RaffleNoteV2><R4RafflePastLink onOpen={onPast} /></>;
    const row = classOne ?? rowFor(q.data.read, night);
    const plain = r4RaffleOf(true, row, q.data.read);
    const w = q.isCourse ? courseWords(plain, row) : plain;
    if (w.kind !== 'night') return <><R4RaffleNoteV2 testId="r4-raffle-none">This event has no raffle information yet.</R4RaffleNoteV2><R4RafflePastLink onOpen={onPast} /></>;
    return (
      <>
        <R4RaffleBodyV2 m={w} date={night.date} names={row ? winnersOf(row) : []} onAction={() => setSheet(true)} />
        <R4RaffleNights seriesId={night.seriesId} nights={q.data.read.nights} today={londonTodayKey()} />
        <R4RafflePastLink onOpen={onPast} />
        {sheet && <RaffleSheet night={night} onClose={() => setSheet(false)} direct />}
      </>
    );
  }
  if (q.isPending) return <div className="r4-skel" data-testid="r4-raffle-loading" aria-busy="true" />;
  if (q.isError) {
    return (
      <div>
        <p className="r4-err" role="alert" data-testid="r4-raffle-error">We couldn&rsquo;t load the raffle. Nothing was changed.</p>
        <button type="button" className="r4-btn r4-btn-42 r4-btn-quiet" onClick={() => void q.refetch()}>Try again</button>
      </div>
    );
  }
  if (q.data.kind === 'refused') return <p className="r4-sub" data-testid="r4-raffle-noaccess">Raffles are managed by this page&rsquo;s team. Ask an owner.</p>;
  if (stop) return <p className="r4-sub" data-testid="r4-raffle-course">{stop}</p>;
  const n = classOne ?? rowFor(q.data.read, night);
  const plain = r4RaffleOf(true, n, q.data.read);
  const m = q.isCourse ? courseWords(plain, n) : plain;
  if (m.kind !== 'night') return <p className="r4-sub" data-testid="r4-raffle-none">This night has no raffle information yet.</p>;
  return (
    <>
      {classOne && <p className="r4-sub" data-testid="r4-raffle-when">Class 1, {shortDay(classOne.date)}</p>}
      <Body m={m} onAction={() => setSheet(true)} />
      {/* Opening or closing stays a hard stop: the confirmation lives in RaffleSheet, the only caller of the write. */}
      {sheet && <RaffleSheet night={night} onClose={() => setSheet(false)} />}
    </>
  );
}

/** The Raffle screen in the Timeline look: the switch, the next event's raffle, every coming event, past events. */
function R4RafflePage({ id, name, night, today, waiting }: { id: string; name: string; night: Night | null; today: string; waiting: boolean }) {
  // Past events open over this screen; Back from a date returns to the list.
  const [past, setPast] = useState<'list' | PastDate | null>(null);
  const openPast = () => setPast('list');
  return (
    <R4RaffleFrameV2 id={id} name={name} switchCard={flags.organiserRaffleLive ? <SeriesSwitchCard seriesId={id} /> : null}>
      {!flags.organiserRaffleLive ? <ComingSoonRaffle />
        : night ? <Live night={night} onPast={openPast} />
          : waiting ? <R4RaffleNoteV2 testId="r4-raffle-loading" />
          : <><R4RaffleNoteV2 testId="r4-raffle-nonight">There is no event coming up, so there is no raffle to show.</R4RaffleNoteV2><R4RafflePastLink onOpen={openPast} /></>}
      {past === 'list' && <PastEventsSheet seriesId={id} today={today} name={name} onPick={setPast} onClose={() => setPast(null)} />}
      {past && past !== 'list' && <PastDateSheet d={past} name={name} onBack={() => setPast('list')} onClose={() => setPast(null)} />}
    </R4RaffleFrameV2>
  );
}

function Raffle({ ws }: { ws: EventWorkspace }) {
  const c = useEventChoice();
  const today = c.today || londonTodayKey();
  const id = ws.series.id;
  const { row, page, waiting } = useRowOnAnyPage(id);
  const night = row ? nightsOfChoice({ event: row, today, page })[0] ?? null : null;
  const name = ws.series.name.trim() || 'No name yet';
  if (flags.organiserLookNight) return <R4RafflePage id={id} name={name} night={night} today={today} waiting={waiting} />;
  return (
    <div className="r4-stack" data-testid="r4-raffle" data-id={id}>
      <div>
        <Link to={P3_PATHS.event(id)} className="r4-back" data-testid="r4-raffle-back">&larr; {name}</Link>
        <h1 className="r4-h1">Raffle</h1>
      </div>
      {flags.organiserRaffleLive && <SeriesSwitchCard seriesId={id} />}
      {night?.date && row?.kind !== 'course' && <p className="r4-sub" data-testid="r4-raffle-when">{name}, {shortDay(night.date)}</p>}
      {!flags.organiserRaffleLive ? <ComingSoonRaffle />
        : night ? <Live night={night} onPast={() => undefined} />
          : waiting ? <div className="r4-skel" data-testid="r4-raffle-loading" aria-busy="true" />
          : <p className="r4-sub" data-testid="r4-raffle-nonight">There is no night coming up, so there is no raffle to show.</p>}
    </div>
  );
}

/** Board R4Raffle (flag organiserR4): the raffle of the next night. Reads organiser_raffle_nights_v1 behind ORGANISER_RAFFLE_LIVE. */
export function R4Raffle() {
  return <WorkspaceGate>{(ws) => <Raffle ws={ws} />}</WorkspaceGate>;
}
