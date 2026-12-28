// The box under a ticket: how many things are left and the next question. Words and the tap come in as props.
export function QuestionBox({ left, next, onStart }: { left: number; next: string; onStart: () => void }) {
  return (
    <div className="dt-join" data-testid="tickets-profile-box">
      <h2 className="dt-join-title">{left === 1 ? '1 thing left' : `${left} things left`}</h2>
      <p className="dt-join-body">{next}</p>
      <button type="button" className="dt-go" onClick={onStart} data-testid="tickets-profile-start">Start</button>
    </div>
  );
}

// DRAWING ONLY, below: My tickets imports ProfileBox from the live file; the drawing swaps this file in.
export const drawn = { left: 0, next: '', onStart: () => {} };
export function ProfileBox(_: { photoOnly: boolean }) {
  return <QuestionBox left={drawn.left} next={drawn.next} onStart={drawn.onStart} />;
}
