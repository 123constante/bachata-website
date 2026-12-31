import type { ReactNode } from 'react';
import './meetCard.css';

type Props = {
  /** "Thursday 31 December" */
  dateLine: string;
  joined: number;
  /** How many open the chat. */
  need: number;
  /** The chat is already open (joined when 5 or more were in). */
  chatOpen: boolean;
  /** The card, or the short line after it. */
  children: ReactNode;
};

/** The whole screen right after joining: you are in, how many more, then the card. */
const JoinedSheet = ({ dateLine, joined, need, chatOpen, children }: Props) => (
  <div className="pmu pmu-sheet" role="dialog" aria-modal="true" aria-label="You are in" data-testid="meet-joined">
    <div className="ph">
      {chatOpen ? (
        <div className="band red"><b>Chat is open</b><span>{joined} are in. Closes at noon tomorrow.</span></div>
      ) : (
        <>
          <div className="band"><b>You are in</b><span>{dateLine}</span></div>
          <div className="prog">
            <div className="bl" aria-hidden="true">{Array.from({ length: need }, (_, i) => <u key={i} className={i < joined ? 'y' : undefined} />)}</div>
            <p>{joined} of {need} in</p>
            <small>The group chat opens at {need}.</small>
          </div>
          <p className="when">Chat closes at noon tomorrow</p>
        </>
      )}
      {children}
    </div>
  </div>
);

/** After "Done" or "Not now": one short line and the way on. */
export const JoinedAfter = ({ title, line, button, onOk }: { title: string; line: string; button: string; onOk: () => void }) => (
  <div className="after" data-testid="meet-after">
    <b>{title}</b>
    <span>{line}</span>
    <button type="button" className="skip go" data-testid="meet-after-ok" onClick={onOk}>{button}</button>
  </div>
);

export default JoinedSheet;
