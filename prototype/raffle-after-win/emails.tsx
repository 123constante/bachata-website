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
      <p>Your free night is tomorrow, Tuesday 5 January at The Salsa Room, Soho.</p>
      <p><button type="button" className="btn" onClick={onDashboard}>Show my ticket</button></p>
      <p>Plans changed? <button type="button" className="lnk" onClick={onCant}>I can&rsquo;t come</button>. You can pick another night.</p>
    </Mail>
  );
  return (
    <Mail subject="You are in: Sensual Sundays">
      <h1>You are in</h1>
      <p><b>Sensual Sundays</b><br />Sunday 10 Jan<br />Club Aquarium, Old Street</p>
      <p>Your free night is locked. Everything you need is in this email.</p>
      <p className="cut"><svg width="132" height="132" viewBox="0 0 11 11" role="img" aria-label="made-up QR code"><path fill="#111" d="M0 0h3v3H0zM8 0h3v3H8zM0 8h3v3H0zM4 1h1v2H4zM6 0h1v4H6zM4 4h2v1H4zM1 4h2v2H1zM7 5h3v1H7zM4 6h1v3H4zM6 7h2v2H6zM9 8h2v1H9zM5 10h3v1H5zM9 10h1v1H9z" /></svg><br />Show this at the door.</p>
      <p><button type="button" className="btn" onClick={onDashboard}>Open in my dashboard</button></p>
      <p>Add to calendar: open the attached bachata-night.ics file.</p>
      <p className="foot">This code does not expire. It stops working if you give the night back or your organiser cancels it.</p>
    </Mail>
  );
}
