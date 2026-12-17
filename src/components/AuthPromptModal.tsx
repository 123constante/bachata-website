import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { stashPendingReturnTo } from "@/lib/authRouting";
import { AUTH_ACTION_LABELS, DIALOG_CLOSE_44 } from "@/lib/auth-labels";

interface AuthPromptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  returnTo?: string | null;
  /** Closed without going to sign in: "Continue browsing", X, Escape or a tap outside (the Going box forgets its remembered tap). */
  onDismiss?: () => void;
  /** Runs just before the Sign in / Create account tap leaves for /auth (never on a close). */
  onBeforeNavigate?: () => void;
}

const AuthPromptModal = ({
  open,
  onOpenChange,
  title = "Join the Community",
  description = "To connect with other dancers, you need to be logged in.",
  returnTo = null,
  onDismiss,
  onBeforeNavigate,
}: AuthPromptModalProps) => {
  const navigate = useNavigate();

  const handleNavigate = (mode: "signin" | "signup") => {
    if (!returnTo) {
      onOpenChange(false);
      return;
    }

    onBeforeNavigate?.();
    stashPendingReturnTo(returnTo);
    navigate(`/auth?mode=${mode}&returnTo=${encodeURIComponent(returnTo)}`);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onDismiss?.();
        onOpenChange(next);
      }}
    >
      <DialogContent className={`sm:max-w-md p-6 ${DIALOG_CLOSE_44}`}>
        <DialogHeader className="text-center space-y-2">
          <DialogTitle className="text-2xl font-bold text-foreground">
            {title}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-base">
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 mt-6">
          <Button
            size="lg"
            className="w-full h-auto min-h-[44px] font-semibold"
            onClick={() => {
              handleNavigate("signin");
            }}
          >
            {AUTH_ACTION_LABELS.signin}
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="w-full h-auto min-h-[44px] font-semibold"
            onClick={() => {
              handleNavigate("signup");
            }}
          >
            {AUTH_ACTION_LABELS.signup}
          </Button>
          <Button variant="ghost" className="w-full h-auto min-h-[44px]" onClick={() => { onDismiss?.(); onOpenChange(false); }}>
            Continue browsing
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export { AuthPromptModal };
