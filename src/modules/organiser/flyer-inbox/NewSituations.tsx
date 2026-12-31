// The flyers that are not one picture for one date: words only, off until a day, and a date the calendar does not have.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { timeWord } from '../p3/model/time';
import { hasWords } from './addDatePlan';
import { dayWord } from './cancelPlan';
import type { About, Stage } from './cardData';
import { Bar, Btn, Problem, TextLink } from './parts';
import { monthWord, nightWords, type OffJob } from './pausePlan';

const Fact = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="p3-card" style={{ overflowWrap: 'anywhere' }}><strong>{title}</strong><p className="p3-note">{children}</p></div>
);
const Words = ({ words }: { words: string | null }) => (words ? <div className="p3-card"><p style={{ margin: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>&ldquo;{words}&rdquo;</p></div> : null);
const place = ({ series }: About) => [series.name, series.venue_name].filter(Boolean).join(', ');

export const OpenEvent = ({ href, line }: { href: string; line?: boolean }) => (
  <Link className={`p3-btn${line ? ' p3-btn-line' : ''}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 50 }} to={href}>Open the event</Link>
);

interface Shown { about: About; today: string; busy: boolean; saving: boolean; problem: string; words: string | null; /** The small picture; it opens the whole flyer. */ pic: ReactNode; onOther: () => void }

/** `view` null: the event is still being read. */
export interface OffView { stop: string | null; editorHref: string }
export function OffUntil({ off, view, about, today, busy, saving, problem, words, pic, onOther, onPause, onLeave }: Shown & { off: OffJob; view: OffView | null; onPause: () => void; onLeave: () => void }) {
  const stop = off.stop ?? view?.stop;
  const back = dayWord(off.backOn, today);
  return (
    <>
      <h1 className="p3-name">Off until {monthWord(off.backOn, today)}</h1>
      <p className="p3-note">{place(about)}</p>
      {pic}
      <Words words={words} />
      <TextLink disabled={busy} onClick={onOther}>Not this event?</TextLink>
      {stop ? <p className="p3-warn">{stop}</p>
        : off.nights.length ? <Fact title="These nights would be off">{nightWords(off.nights.map((d) => d.date), today)}. Back on {back}.</Fact>
        : <Fact title="No nights would be off">The calendar has no date before then. Back on {back}.</Fact>}
      {view && (
        <>
          <Problem msg={problem} />
          <Bar>
            {stop ? <OpenEvent href={view.editorHref} /> : (
              <>
                <Btn red disabled={busy} onClick={onPause}>{saving ? 'Saving' : `Pause until ${back}`}</Btn>
                {problem && <OpenEvent line href={view.editorHref} />}
                <Btn line disabled={busy} onClick={onLeave}>It is not off</Btn>
              </>
            )}
          </Bar>
        </>
      )}
    </>
  );
}

/** `asked`: it is on the calendar and this flyer asked for it, but the answer was lost. */
export interface AddView { date: string; added: boolean; asked: boolean; newer: boolean; editorHref: string }
export function MissingDate({ add, about, today, busy, saving, problem, words, pic, onOther, onAdd }: Shown & { add: AddView; onAdd: () => void }) {
  const day = dayWord(add.date, today);
  return (
    <>
      <h1 className="p3-name">A date you do not have</h1>
      <p className="p3-note">{place(about)}</p>
      {pic}
      <Words words={words} />
      {add.added
        ? <Fact title={`${day} is on the calendar now`}>It has this picture. Only the flyer is still open.</Fact>
        : add.asked ? <Fact title={`${day} is on the calendar now`}>The last answer was lost. Tap again to finish: no second date is added.</Fact>
        : <Fact title={`${day} is not on the calendar`}>{hasWords(about.dates.filter((d) => d.date !== add.date), today)}</Fact>}
      {add.newer && <p className="p3-warn">A newer flyer for this event arrived after this one.</p>}
      <Problem msg={problem} />
      <Bar>
        <Btn disabled={busy} onClick={onAdd}>{saving ? 'Saving' : add.added ? 'Close this flyer' : `Add ${day} with this picture`}</Btn>
        {(problem || add.added) && <OpenEvent line href={add.editorHref} />}
        {!add.added && <Btn line disabled={busy} onClick={onOther}>Not this event?</Btn>}
      </Bar>
    </>
  );
}

const CREATE = { monthly: 'A monthly event', course: 'A course', festival: 'A festival' };
/** Not made here: the create screens are opened with the picture. */
export function OnCreateScreens({ stage: { kind, facts }, busy, problem, pic, onOpen, onOther, onBack }: Pick<Shown, 'busy' | 'problem' | 'pic' | 'onOther'> & { stage: Extract<Stage, { s: 'create' }>; onOpen: () => void; onBack: () => void }) {
  const hours = [facts.start, facts.end].flatMap((t) => (t ? [timeWord(t)] : [])).join(' to ');
  return (
    <>
      <h1 className="p3-name">{CREATE[kind]}</h1>
      <p className="p3-note">New event. Not on the calendar yet.</p>
      {pic}
      <Fact title={facts.title ?? 'No name on the flyer'}>{[facts.venue, hours].filter(Boolean).join(', ')}</Fact>
      <p className="p3-note">This opens the create screens you already use, with the flyer picture filled in. The flyer stays in the inbox until you bin it.</p>
      <TextLink disabled={busy} onClick={onOther}>Not new? Pick the event it belongs to</TextLink>
      <Problem msg={problem} />
      <Bar><Btn disabled={busy} onClick={onOpen}>Open and check it</Btn></Bar>
      <TextLink onClick={onBack}>Back to the inbox</TextLink>
    </>
  );
}

export function WordsOnly({ words, about, today, busy, onOther }: { words: string | null; about: About; today: string; busy: boolean; onOther: () => void }) {
  const { date, series } = about;
  const at = [date?.venue_name ?? series.venue_name, date?.start ? timeWord(date.start) : null].filter(Boolean).join(', ');
  return (
    <>
      <h1 className="p3-name">{date?.date === today ? 'Cancelled tonight?' : 'Cancelled?'}</h1>
      <p className="p3-note">A message with no picture.</p>
      <Words words={words} />
      <div className="p3-card" style={{ overflowWrap: 'anywhere' }}>
        <strong>{series.name}{date ? `, ${dayWord(date.date, today)}` : ''}</strong>
        {at && <p className="p3-note">{at}</p>}
      </div>
      <TextLink disabled={busy} onClick={onOther}>Not this event?</TextLink>
    </>
  );
}
