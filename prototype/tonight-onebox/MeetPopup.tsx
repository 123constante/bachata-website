// The dark pop-up that asks "What are you up for tonight?" after joining a chat that is not open yet.
// Show-only: the caller decides when it is up and passes the card (or what stands in for it) as children.
import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import './meetPopup.css';

type Props = {
  /** How many are in, this person included. */
  joined: number;
  /** How many open the chat. */
  need: number;
  /** "2 more and the chat opens" */
  line: string;
  /** Given only when the chat opened while this was up: the one way on. */
  onOpenChat?: () => void;
  /** The cross, the shade, Escape and the phone's Back. Nothing is saved by closing. */
  onClose: () => void;
  /** The card, "Which party?", or the line that stands in for them. */
  children: ReactNode;
};

const MeetPopup = ({ joined, need, line, onOpenChat, onClose, children }: Props) => {
  const filled = Math.min(joined, need);
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="tnp-shade" />
        <Dialog.Content className="tnp" data-testid="meet-popup">
          <div className="grab" aria-hidden="true" />
          <Dialog.Close className="x" aria-label="Close" data-testid="meet-popup-close">&times;</Dialog.Close>
          <Dialog.Title className="eb">You&rsquo;re in</Dialog.Title>
          <div className="prog">
            <ol className="dots" aria-hidden="true">
              {Array.from({ length: need }, (_, i) => (
                <li key={i} className={i < filled ? 'in' : undefined}>{i === filled - 1 ? <>&#10003;</> : i + 1}</li>
              ))}
            </ol>
            <Dialog.Description className="ln" data-testid="meet-popup-line">{line}</Dialog.Description>
          </div>
          <div className="q">{children}</div>
          {onOpenChat && <button type="button" className="pri" data-testid="meet-popup-open-chat" onClick={onOpenChat}>Open the chat</button>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default MeetPopup;
