import { useEffect, useRef, type ReactNode } from 'react';
import './meetCard.css';

type Props = {
  /** "Thursday 31 December" */
  dateLine: string;
  joined: number;
  /** How many open the chat. */
  need: number;
  /** The chat is already open (joined when 5 or more were in). */
  chatOpen: boolean;
  /** When the chat closes: "tomorrow", or "on Sunday" for a later night. */
  closes?: string;
  /** The card, or the short line after it. */
  children: ReactNode;
};

/** The whole screen right after joining: you are in, how many more, then the card. */
const JoinedSheet = ({ dateLine, joined, need, chatOpen, closes = 'tomorrow', children }: Props) => {
  const box = useRef<HTMLDivElement>(null);
  // The page behind does not scroll, and a screen reader starts here.
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus();
    return () => { document.body.style.overflow = was; };
  }, []);
  return (
  <div ref={box} tabIndex={-1} className="pmu pmu-sheet" role="dialog" aria-modal="true" aria-label="You are in" data-testid="meet-joined">
    <div className="ph">
      {chatOpen ? (
        <div className="band red"><b>Chat is open</b><span>{joined} are in. Closes at noon {closes}.</span></div>
      ) : (
        <>
          <div className="band"><b>You are in</b><span>{dateLine}</span></div>
          <div className="prog">
            <div className="bl" aria-hidden="true">{Array.from({ length: need }, (_, i) => <u key={i} className={i < joined ? 'y' : undefined} />)}</div>
            <p>{joined > need ? <>{joined} in</> : <>{joined} of {need} in</>}</p>
            <small>The group chat opens at {need}.</small>
          </div>
          <p className="closes">Chat closes at noon {closes}</p>
        </>
      )}
      {children}
    </div>
  </div>
  );
};

/** After "Done" or "Not now": one short line and the way on. */
export const JoinedAfter = ({ title, line, button, onOk }: { title: string; line: string; button: string; onOk: () => void }) => (
  <div className="after" data-testid="meet-after">
    <b>{title}</b>
    <span>{line}</span>
    <button type="button" className="skip go" data-testid="meet-after-ok" onClick={onOk}>{button}</button>
  </div>
);

export default JoinedSheet;
