// S2 "This is me" with everything in the link, the partial result, and S6 "Undo". Shows things only.
import type { ReactNode } from 'react';
import { JoinErr, JoinGo, JoinQuiet, Tick, TeachJoinShell } from '@/modules/teacher-way-in/views/TeachJoinShell';

export type Gets = { kind: 'Teacher page' | 'Organiser page' | 'DJ page'; name: string };

const List = ({ items }: { items: Gets[] }) => (
  <ul data-testid="claim-gets" style={{ margin: '12px 0 0', padding: 0, listStyle: 'none', textAlign: 'left' }}>
    {items.map((g) => (
      <li key={`${g.kind}-${g.name}`} style={{ border: '2px solid currentColor', borderRadius: 12, padding: '8px 12px', marginTop: 8 }}>
        <span style={{ display: 'block', fontSize: 13, opacity: 0.75 }}>{g.kind}</span>
        <b style={{ fontSize: 16 }}>{g.name}</b>
      </li>
    ))}
  </ul>
);

export function ThisIsMe({ name, city, photo, page, gets, email, busy, error, onMe, onSwitch }: {
  name: string; city?: string; photo?: string; page?: boolean; gets: Gets[]; email: string | null; busy?: boolean; error?: string | null; onMe: () => void; onSwitch: () => void;
}) {
  return (
    <TeachJoinShell
      bar="Your pages" face={{ name, photo }} big={page ? 'Is this your page?' : 'Is this you?'}
      line={<><b data-testid="claim-name">{name}</b>{city && <><br />{city}</>}</>}
      foot={<>
        <JoinErr>{error}</JoinErr>
        <JoinGo onClick={onMe} disabled={busy}>{page ? 'This is mine' : 'This is me'}</JoinGo>
        {email && <JoinQuiet onClick={onSwitch} disabled={busy}>Not you? Use another account</JoinQuiet>}
      </>}
    >
      <p className="tj-line">This link gives you:</p>
      <List items={gets} />
      <p className="tj-line" style={{ marginTop: 12 }}>{email ? <>You are signed in as <b>{email}</b>. This link works once.</> : 'Next: your email, then a code. This link works once.'}</p>
    </TeachJoinShell>
  );
}

export function Partly({ missed, got, onNext }: { missed: string; got: Gets[]; onNext: () => void }) {
  return (
    <TeachJoinShell bar="Your pages" icon={<Tick />} big="The rest is yours" line={<>{missed} Ricky has been told.</>} foot={<JoinGo onClick={onNext}>Continue</JoinGo>}>
      <List items={got} />
    </TeachJoinShell>
  );
}

export function DeadLink({ help }: { help: ReactNode }) {
  return <TeachJoinShell bar="Link not working" big={<>This link doesn&rsquo;t work any more</>} line="Ask Ricky for a new one." foot={<><JoinGo to="/">Go to Bachata Calendar</JoinGo>{help}</>} />;
}

export function UndoAll({ state, email, gets, busy, error, kept, onUndo, onHome, onSignIn }: {
  state: 'ask' | 'done' | 'already' | 'kept' | 'denied' | 'missing'; email: string; gets: Gets[]; busy?: boolean; error?: string | null;
  kept?: string; onUndo: () => void; onHome: () => void; onSignIn: () => void;
}) {
  const home = <JoinGo onClick={onHome}>Back to People waiting</JoinGo>;
  if (state === 'missing') return <TeachJoinShell big="No claim here" line="This link does not match a claim. Open the newest email again." foot={home} />;
  if (state === 'denied') return <TeachJoinShell bar="Undo claim" big="Not for this account" line="Sign in with an admin account." foot={<JoinGo onClick={onSignIn}>Sign in</JoinGo>} />;
  if (state === 'ask') return (
    <TeachJoinShell bar="Undo claim" big="Undo this claim?" line={<><b>{email}</b> now owns:</>} foot={<><JoinErr>{error}</JoinErr><JoinGo onClick={onUndo} disabled={busy}>{busy ? 'Undoing\u2026' : 'Undo all of it'}</JoinGo><JoinQuiet onClick={onHome} disabled={busy}>Keep it as it is</JoinQuiet></>}>
      <List items={gets} />
      <p className="tj-line" style={{ marginTop: 12 }}>They lose these pages. Their account and their answers stay.</p>
    </TeachJoinShell>
  );
  if (state === 'kept') return (
    <TeachJoinShell bar="Undo claim" big="Partly undone" line={<>{kept} has tickets on sale, so it is still theirs.{gets.length > 1 ? ' The other pages are back to waiting.' : ' Nothing was undone.'}</>} foot={home} />
  );
  return <TeachJoinShell bar="Undo claim" big={state === 'done' ? 'Undone' : 'Already undone'} line={state === 'done' ? 'The pages are back to waiting. Their account and answers stay. You can send a new link.' : 'There is nothing more to undo.'} foot={home} />;
}
