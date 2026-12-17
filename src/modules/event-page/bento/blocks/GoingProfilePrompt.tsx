import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { DIALOG_CLOSE_44 } from '@/lib/auth-labels';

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
    <DialogContent className={`sm:max-w-md p-6 ${DIALOG_CLOSE_44}`}>
      <DialogHeader className="text-center space-y-2">
        <DialogTitle className="text-2xl font-bold text-foreground">{title}</DialogTitle>
        <DialogDescription className="text-muted-foreground text-base">{words}</DialogDescription>
      </DialogHeader>
      <div className="mt-6 flex flex-col gap-3">
        <Button asChild size="lg" className="h-auto min-h-[44px] w-full font-semibold">
          <Link to={to} onClick={() => onOpenChange(false)}>{button}</Link>
        </Button>
        <Button variant="ghost" className="h-auto min-h-[44px] w-full" onClick={() => onOpenChange(false)}>
          Continue browsing
        </Button>
      </div>
    </DialogContent>
  </Dialog>
);
