// The three emails, words only, drawn as a phone mail app shows them.
import type { ReactNode } from 'react';

const Mail = ({ subject, children }: { subject: string; children: ReactNode }) => (
  <div className="mail">
    <p className="subj">{subject}</p>
    <div className="from"><span className="av">B</span><span><b>Bachata Calendar</b><small>to ana@example.com</small></span></div>
    {children}
  </div>
);

export type EmailKind = 'cancelled' | 'daybefore' | 'newticket';

export function RaffleEmail({ kind, onChoose, onCant, onDashboard }: { kind: EmailKind; onChoose: () => void; onCant: () => void; onDashboard: () => void }) {
  if (kind === 'cancelled') return (
    <Mail subject="Cancelled: Tuesday Bachata Social, Tuesday 22 Dec">
      <p>Hi Ana,</p>
      <p><b>Tuesday 22 December is cancelled.</b></p>
      <p>Your free night is safe. Pick another one.</p>
      <p><button type="button" className="btn" onClick={onChoose}>Choose another night</button></p>
      <p>Choose by Monday 22 February.</p>
      <p className="foot">Your old ticket no longer works.</p>
    </Mail>
  );
  if (kind === 'daybefore') return (
    <Mail subject="Tomorrow: your free night at Tuesday Bachata Social">
      <p>Hi Ana,</p>
      <p>Your free night is tomorrow, Tuesday 5 January, 8:00 pm at The Salsa Room, Soho.</p>
      <p><button type="button" className="btn" onClick={onDashboard}>Show my ticket</button></p>
      <p>Plans changed? <button type="button" className="lnk" onClick={onCant}>I can&rsquo;t come</button>. You can pick another night.</p>
    </Mail>
  );
  return (
    <Mail subject="You are in: Sensual Sundays">
      <h1>You are in</h1>
      <p><b>Sensual Sundays</b><br />Sunday 10 Jan<br />Club Aquarium, Old Street</p>
      <p className="cut">New QR code. Show this at the door.</p>
      <p><button type="button" className="btn" onClick={onDashboard}>Open in my dashboard</button></p>
    </Mail>
  );
}
