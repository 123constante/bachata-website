// Copy of the My events "Finished" block (r4/MatchStates FinishedBlock). Added: "Set up next run" as the main button, for a course.
import '@/modules/organiser/p3/r4/r4EventsMatch.css';

export function FinishedCourse({ name, onNext, onPast }: { name: string; onNext: () => void; onPast: () => void }) {
  return (
    <main className="p3-main">
      <div className="r4me">
        <h2 className="r4me-title"><strong>My events</strong></h2>
        <div className="r4me-chips"><button type="button" className="r4me-chip r4me-chip-on">{name}</button></div>
        <div className="r4me-block r4me-fin">
          <span className="r4me-finpill">Finished</span>
          <p className="r4me-fintitle">{name} has finished</p>
          <button type="button" className="r4me-badd" onClick={onNext} data-testid="next-entry">Set up next run</button>
          <button type="button" className="r4me-bout">Make it live again</button>
          <button type="button" className="r4me-btext" onClick={onPast}>See past events</button>
        </div>
      </div>
    </main>
  );
}
