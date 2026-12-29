import { useState } from 'react';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { canBeDraft, classDates, classesWord, clock, dayWords, isFree, isPrice, patternWords, priceOf, type CourseMake } from '../courseMake';
import './courses.css';

export type Result = 'live' | 'draft' | 'phone';
const TITLE: Record<Result, [string, string]> = {
  live: ['Your course is live', 'Dancers can find it now'],
  draft: ['Saved as a draft', 'Nobody else can see it yet'],
  phone: ['Saved on this phone', 'Nobody else can see it yet'],
};

/** After Publish, Save as draft or Finish later: what was saved and where, and the next step. */
export function CourseDone({ course: c, result, ahead = false, already = false, unsaved = false, raffleFailed = false, photo, onRaffleOff, ready = false, page, onSee, onShare, onEdit, onEvents }: { course: CourseMake; result: Result;
  /** Kept on this phone, and the site already has an older draft of it. */
  ahead?: boolean;
  /** It was live before this tap: a lost answer, a reload or another phone. */
  already?: boolean;
  /** It was live before this tap, and the newest changes on this phone are not on it. */
  unsaved?: boolean;
  /** The course is live, but switching its raffle on was refused. */
  raffleFailed?: boolean;
  /** Why the photo did not go up; everything else did. */
  photo?: string;
  /** The site refused to switch the raffle off, so it is still on: asks again. */
  onRaffleOff?: () => Promise<void>;
  /** A draft with nothing missing: the next step is the look at its page. */
  ready?: boolean;
  /** The organiser page it is under, when there is more than one. */
  page?: string; onSee: () => void; onShare: () => void; onEdit: () => void; onEvents: () => void }) {
  const dates = classDates(c);
  const when = dates.length > 1 ? `${classesWord(dates.length)} \u00b7 ${dayWords(dates[0])} to ${dayWords(dates[dates.length - 1])}` : dates.length ? `${classesWord(1)} \u00b7 ${dayWords(dates[0])}` : 'No dates yet';
  const [title, small] = TITLE[result];
  const price = priceOf(c);
  const [asking, setAsking] = useState(false);
  const askOff = async () => { setAsking(true); await onRaffleOff?.(); setAsking(false); };
  return (
    <main className="p3-main" data-testid="course-done">
      <WeekShell back="My events" onBack={onEvents} title={title} small={small}>
        {c.cover && <img className="p3-cover" loading="eager" style={{ maxHeight: 260, objectFit: 'cover' }} src={c.cover} alt="" />}
        <div className="nnt-block wk-block">
          <b>{c.name.trim() || 'No name yet'}</b>
          {page && <small>{`For ${page}`}</small>}
          <small>{when}</small>
          <small>{[patternWords(c), c.start && c.end ? `${clock(c.start)} to ${clock(c.end)}` : null].filter(Boolean).join(', ')}</small>
          {isFree(c) ? <small>Free</small> : isPrice(price) && <small>{`\u00a3${price} for the whole course`}</small>}
        </div>
        {result === 'live' && unsaved && <p className="p3-note" role="alert">It was already live, so your last changes were not saved. Make them again from My events.</p>}
        {result === 'live' && already && !unsaved && <p className="p3-note" role="status">It was already live. You have one course, not two.</p>}
        {(result === 'live' || photo) && raffleFailed && <p className="p3-note" role="alert">Course saved. The raffle could not be switched on. Turn it on from the course&rsquo;s Raffle page.</p>}
        {result !== 'phone' && onRaffleOff && (
          <div className="p3-note" role="alert">
            <p>Course saved. The raffle could not be switched off, so it is still on.</p>
            <button type="button" className="p3-start-second" style={{ marginTop: 8 }} disabled={asking} onClick={() => void askOff()}>{asking ? <>Switching off&hellip;</> : 'Try again'}</button>
          </div>
        )}
        {photo && <p className="p3-note" role="alert">Your photo is not saved yet. {photo}{!raffleFailed && !onRaffleOff && ' Everything else is saved.'}</p>}
        {result === 'draft' && <p className="p3-note">Find it in Drafts on My events, on any phone.</p>}
        {result === 'phone' && <p className="p3-note">{ahead ? `The newest changes are only on this phone. Your draft on the site does not have them yet. ${canBeDraft(c) ? 'When you have signal, open it here from Drafts on My events and save it as a draft.' : 'Open it here from Drafts on My events, and give it a name and its dates to save them.'}` : canBeDraft(c) ? 'Only this phone has it. Tap New event here when you have signal to save it as a draft.' : 'Only this phone has it. Tap New event here to carry on. It becomes a draft you can open anywhere once it has a name and its dates.'}</p>}
        <div className="cm-links">
          {result === 'live'
            ? <><button type="button" className="p3-start-main" onClick={onShare}>Share it</button><button type="button" className="p3-start-second" onClick={onSee}>See the page</button></>
            : <button type="button" className="p3-start-main" onClick={onEdit}>{result === 'draft' ? (ready ? 'See the page' : 'Finish it') : 'Carry on'}</button>}
        </div>
      </WeekShell>
    </main>
  );
}
