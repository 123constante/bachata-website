// The dark pop-up that asks "What are you up for tonight?" after joining a chat that is not open yet.
// Show-only: the caller decides when it is up and passes the round buttons (or what stands in for them) as children.
import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import './meetPopup.css';

type Props = {
  /** The small orange line: "Last step", or "Your plan" once picked. */
  step: string;
  /** The big question. Hidden (still read aloud) when the children bring their own heading. */
  question: string;
  hideQuestion?: boolean;
  /** Given only when the chat opened while this was up: the one way on. */
  onOpenChat?: () => void;
  /** The cross, the shade, Escape and the phone's Back. Nothing is saved by closing. */
  onClose: () => void;
  children: ReactNode;
};

const MeetPopup = ({ step, question, hideQuestion = false, onOpenChat, onClose, children }: Props) => (
  <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
    <Dialog.Portal>
      <Dialog.Overlay className="tnp-shade" />
      {/* Focus goes to the sheet itself, so the cross shows no ring until a keyboard reaches it. */}
      <Dialog.Content className="tnp" data-testid="meet-popup" aria-describedby={undefined} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
        <Dialog.Close className="x" aria-label="Close" data-testid="meet-popup-close">&times;</Dialog.Close>
        {!hideQuestion && <p className="step">{step}</p>}
        <Dialog.Title className={hideQuestion ? 'sr' : 'big'}>{question}</Dialog.Title>
        {onOpenChat && <p className="lockd" role="status">The chat is open.</p>}
        {children}
        {onOpenChat && <button type="button" className="done" data-testid="meet-popup-open-chat" onClick={onOpenChat}>Open the chat</button>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

export default MeetPopup;
