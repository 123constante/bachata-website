/** What the profile reminder stop page shows. Nothing here reads or sends anything. */
import "./bringBack.css";

export type StopPhase = "loading" | "invalid" | "ask" | "saving" | "done";

export default function StopEmailsView({ phase, failed, onStop }: { phase: StopPhase; failed: boolean; onStop: () => void }) {
  return (
    <div className="bb w-full max-w-md mx-auto" aria-live="polite">
      {phase === "loading" && <div className="bb-pad"><p>Loading&hellip;</p></div>}
      {phase === "invalid" && (
        <div className="bb-pad">
          <h1>This link does not work</h1>
          <p>Use Unsubscribe in your email app, next to our name.</p>
        </div>
      )}
      {(phase === "ask" || phase === "saving") && (
        <>
          <div className="bb-band"><h1>Stop<br />reminders?</h1></div>
          <div className="bb-pad">
            <p>We emailed you about your dancer profile.</p>
            {failed && <div role="alert" className="bb-err">That did not work. Check your connection and try again.</div>}
            <button type="button" className="bb-line" disabled={phase === "saving"} onClick={onStop}>
              Stop profile reminders
            </button>
            <p style={{ fontSize: 14, textAlign: "center" }}>Ticket emails and sign-in emails still arrive.</p>
          </div>
        </>
      )}
      {phase === "done" && (
        <div className="bb-pad">
          <h1>Stopped</h1>
          <p>You will get no more profile reminders. Ticket emails and sign-in emails still arrive.</p>
        </div>
      )}
    </div>
  );
}
