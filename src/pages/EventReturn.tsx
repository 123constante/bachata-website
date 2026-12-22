import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { eventSignupQuestionsActive, leaveForEvent, sanitizeEventReturnUrl } from "@/lib/authRouting";

/**
 * P506 bridge: /event-return?to=<event URL>. A relative page, so it can ride /app/welcome's
 * returnTo; it leaves for the event only through sanitizeEventReturnUrl + leaveForEvent.
 * Invalid or missing `to`, or the switch off: home (replace). Spinner only.
 */
const EventReturn = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const done = useRef(false);
  const to = searchParams.get("to");

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const target = eventSignupQuestionsActive() ? sanitizeEventReturnUrl(to) : null;
    if (target) leaveForEvent(target, navigate, "replace");
    else navigate("/", { replace: true });
  }, [to, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background" role="status" aria-label="Loading">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
    </div>
  );
};

export default EventReturn;
