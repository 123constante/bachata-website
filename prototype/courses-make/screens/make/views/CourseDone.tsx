import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { classDates, classesWord, clock, dayWords, isPrice, patternWords, type CourseMake } from '../courseMake';
import './courses.css';

/** After Publish or Save as draft: what was saved, and the next step. */
export function CourseDone({ course: c, draft, onSee, onShare, onEdit, onEvents }: { course: CourseMake; draft: boolean; onSee: () => void; onShare: () => void; onEdit: () => void; onEvents: () => void }) {
  const dates = classDates(c);
  const when = dates.length ? `${classesWord(dates.length)} \u00b7 ${dayWords(dates[0])} to ${dayWords(dates[dates.length - 1])}` : 'No dates yet';
  return (
    <main className="p3-main" data-testid="course-done">
      <WeekShell back="My events" onBack={onEvents} title={draft ? 'Saved as a draft' : 'Your course is live'} small={draft ? 'Nobody else can see it yet' : 'Dancers can find it now'}>
        {c.cover && <img className="p3-cover" style={{ maxHeight: 260, objectFit: 'cover' }} src={c.cover} alt="" />}
        <div className="nnt-block wk-block">
          <b>{c.name}</b>
          <small>{when}</small>
          <small>{[patternWords(c), c.start && c.end ? `${clock(c.start)} to ${clock(c.end)}` : null].filter(Boolean).join(', ')}</small>
          {isPrice(c.price) && <small>{`\u00a3${c.price} for the whole course`}</small>}
        </div>
        <div className="cm-links">
          {draft
            ? <button type="button" className="p3-start-main" onClick={onEdit}>Finish it</button>
            : <><button type="button" className="p3-start-main" onClick={onShare}>Share it</button><button type="button" className="p3-start-second" onClick={onSee}>See the page</button></>}
        </div>
      </WeekShell>
    </main>
  );
}
