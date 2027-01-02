// S2 "This is me" with a small picture of every page in the link, the moment after ("yours now"), the partial result,
// and S6 "Undo". Shows things only: every fact comes in by props.
import { initials } from '@/modules/person-page/facts';
import { JoinErr, JoinGo, JoinQuiet, Tick, TeachJoinShell } from '@/modules/teacher-way-in/views/TeachJoinShell';
import './claimLook.css';

/**
 * One page in the link. city and photo are that page's own. empty = the line the public page itself shows while
 * nobody has filled it in (only drawn after the claim); leave it out when the page is filled or not known.
 */
export type Gets = { kind: 'Teacher page' | 'Organiser page' | 'DJ page' | 'Dancer page'; name: string; city?: string | null; photo?: string | null; empty?: string | null };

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

/** The gold wave under the name on the public organiser page. */
const Wave = () => (
  <svg aria-hidden="true" className="cl-wave" width="66" height="9" viewBox="0 0 88 12" fill="none">
    <path d="M2 6c6-5 12-5 18 0s12 5 18 0 12-5 18 0 12 5 18 0" stroke="#E7BE6E" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
  </svg>
);

/** Every page as a small picture in its public page's own colours: photo or initials, name, city. */
const PagePics = ({ items, yours = false, gaps = false }: { items: Gets[]; yours?: boolean; gaps?: boolean }) => (
  <ul className="cl-deck" data-testid="claim-gets" data-n={Math.min(items.length, 4)}>
    {items.map((g) => {
      const org = g.kind === 'Organiser page';
      return (
        <li key={`${g.kind}-${g.name}`} className={`cl-card ${org ? 'cl-org' : 'cl-person'}`}>
          <div className="cl-in">
            {yours ? <span className="cl-yours"><Tick /> Yours</span> : null}
            <span className="cl-face"><span className="cl-face-in">{g.photo ? <img src={g.photo} alt="" loading="eager" /> : initials(g.name)}</span></span>
            <b className="cl-name">{g.name}</b>
            {org ? <Wave /> : null}
            {g.city ? <span className="cl-city">{g.city}</span> : null}
            {gaps && g.empty ? <span className="cl-empty" data-testid="claim-empty">{g.empty}</span> : null}
          </div>
          <span className="cl-kind">{g.kind}</span>
        </li>
      );
    })}
  </ul>
);

export function ThisIsMe({ name, city, page, gets, email, busy, error, onMe, onSwitch }: {
  name: string; city?: string; page?: boolean; gets: Gets[]; email: string | null; busy?: boolean; error?: string | null; onMe: () => void; onSwitch: () => void;
}) {
  return (
    <TeachJoinShell
      bar="Your pages" big={page ? 'Is this your page?' : 'Is this you?'}
      line={<><b data-testid="claim-name" style={{ color: '#151311' }}>{name}</b>{city ? <>, {city}</> : null}. This link gives you {gets.length === 1 ? 'this page' : 'these pages'}:</>}
      foot={<>
        <JoinErr>{error}</JoinErr>
        <JoinGo onClick={onMe} disabled={busy}>{page ? 'This is mine' : 'This is me'}</JoinGo>
        {email && <JoinQuiet onClick={onSwitch} disabled={busy}>Not you? Use another account</JoinQuiet>}
      </>}
    >
      <PagePics items={gets} />
      <p className="tj-line tj-c">{email ? <>You are signed in as <b>{email}</b>. This link works once.</> : 'Next: your email, then a code. This link works once.'}</p>
    </TeachJoinShell>
  );
}

/** "A", "A and B", "A, B and C". */
export const andList = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '');

/** Right after the claim. todo = some questions are still missing (the caller knows); false = nothing left to ask. */
export function Yours({ gets, todo = true, busy, error, onNext }: { gets: Gets[]; todo?: boolean; busy?: boolean; error?: string | null; onNext: () => void }) {
  const gaps = todo && gets.some((g) => g.empty);
  return (
    <TeachJoinShell
      bar="Your pages" big={gets.length === 1 ? <>It&rsquo;s yours now</> : <>They&rsquo;re yours now</>}
      line={todo
        ? <>{gaps ? <><b style={{ color: '#151311' }}>The empty parts are waiting for you.</b> </> : null}Answer what&rsquo;s missing and your profile is finished. If you stop now, {gets.length === 1 ? 'it stays' : 'they stay'} yours.</>
        : 'Nothing is missing. Your profile is finished.'}
      foot={<><JoinErr>{error}</JoinErr><JoinGo onClick={onNext} disabled={busy}>{todo ? 'Finish my profile' : 'Continue'}</JoinGo></>}
    >
      <PagePics items={gets} yours gaps={gaps} />
    </TeachJoinShell>
  );
}

export function Partly({ missed, got, onNext }: { missed: string; got: Gets[]; onNext: () => void }) {
  return (
    <TeachJoinShell bar="Your pages" big={got.length === 1 ? `You got your ${got[0].kind.toLowerCase()}` : 'You got these pages'} line={<>{missed} Ricky has been told.</>} foot={<JoinGo onClick={onNext}>Continue</JoinGo>}>
      <PagePics items={got} yours />
    </TeachJoinShell>
  );
}

/** kept = the pages still theirs, by name. rest = other pages did go back to waiting. */
export function UndoAll({ state, email, gets, busy, error, kept = [], rest = gets.length > 1, onUndo, onHome, onSignIn }: {
  state: 'ask' | 'done' | 'already' | 'kept' | 'denied' | 'missing'; email: string; gets: Gets[]; busy?: boolean; error?: string | null;
  kept?: string[]; rest?: boolean; onUndo: () => void; onHome: () => void; onSignIn: () => void;
}) {
  const home = <JoinGo onClick={onHome}>Back to People waiting</JoinGo>;
  if (state === 'missing') return <TeachJoinShell big="No claim here" line="This link does not match a claim. Open the newest email again." foot={home} />;
  if (state === 'denied') return <TeachJoinShell bar="Undo claim" big="Not for this account" line="Sign in with an admin account." foot={<><JoinErr>{error}</JoinErr><JoinGo onClick={onSignIn} disabled={busy}>Sign in</JoinGo></>} />;
  if (state === 'ask') return (
    <TeachJoinShell bar="Undo claim" big="Undo this claim?" line={<><b>{email}</b> now owns:</>} foot={<><JoinErr>{error}</JoinErr><JoinGo onClick={onUndo} disabled={busy}>{busy ? 'Undoing\u2026' : 'Undo all of it'}</JoinGo><JoinQuiet onClick={onHome} disabled={busy}>Keep it as it is</JoinQuiet></>}>
      <List items={gets} />
      <p className="tj-line" style={{ marginTop: 12 }}>They lose these pages. Their account and their answers stay.</p>
    </TeachJoinShell>
  );
  if (state === 'kept') return (
    <TeachJoinShell bar="Undo claim" big="Partly undone" line={<>{andList(kept)} {kept.length > 1 ? 'have tickets on sale, so they are' : 'has tickets on sale, so it is'} still theirs.{rest ? ' The other pages are back to waiting.' : ' Nothing was undone.'}</>} foot={home} />
  );
  return <TeachJoinShell bar="Undo claim" big={state === 'done' ? 'Undone' : 'Already undone'} line={state === 'done' ? 'The pages are back to waiting. Their account and answers stay. You can send a new link.' : 'There is nothing more to undo.'} foot={home} />;
}
