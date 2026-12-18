import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { DIALOG_CLOSE_44 } from '@/lib/auth-labels';
import { POP_PX } from '@/components/authPromptSizes';

type GoingProfilePromptProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  words: string;
  button: string;
  to: string;
};

/** "I'm going" pop-up for a signed-in viewer whose profile is unfinished or missing.
 *  Closing it (X, outside, Escape, Continue browsing) stores and saves nothing. */
export const GoingProfilePrompt = ({ open, onOpenChange, title, words, button, to }: GoingProfilePromptProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className={`sm:max-w-md ${POP_PX.content} ${DIALOG_CLOSE_44}`}>
      <DialogHeader className={POP_PX.header}>
        <DialogTitle className={POP_PX.title}>{title}</DialogTitle>
        <DialogDescription className={POP_PX.words}>{words}</DialogDescription>
      </DialogHeader>
      <div className={POP_PX.actions}>
        <Button asChild size="lg" className={`${POP_PX.button} font-semibold`}>
          <Link to={to} onClick={() => onOpenChange(false)}>{button}</Link>
        </Button>
        <Button variant="ghost" className={`${POP_PX.button} font-medium`} onClick={() => onOpenChange(false)}>
          Continue browsing
        </Button>
      </div>
    </DialogContent>
  </Dialog>
);
