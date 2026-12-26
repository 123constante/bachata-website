/**
 * The page behind "Stop these emails" in the "Add your photo" email.
 *
 * Route: /stop-photo-emails?t=<token>  (no sign-in; the token is the secret).
 *
 * Opening it stops nothing and asks the server nothing: mail scanners open every link in an email. Only the button
 * calls photo_nudge_stop_v1, which answers the same on a repeat.
 */
import { useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router-dom";
import GlobalLayout from "@/components/layout/GlobalLayout";
import { Button } from "@/components/ui/button";
import { rpcLoose } from "@/integrations/supabase/rpcLoose";
import { buildBreadcrumbs } from "@/lib/breadcrumbs";
import { useSeo } from "@/lib/seo";

type Answer = "ask" | "saving" | "done" | "invalid";

const never = () => () => undefined;
/** False in the server's HTML, where the button cannot work yet; true once this page runs on the phone. */
const useReady = () => useSyncExternalStore(never, () => true, () => false);

const TITLE = "text-2xl font-semibold mb-2";
const LINE = "text-sm text-muted-foreground";

export default function StopPhotoEmails() {
  const [params] = useSearchParams();
  const token = (params.get("t") ?? "").trim();
  const ready = useReady();
  const [answer, setAnswer] = useState<Answer>("ask");
  const [failed, setFailed] = useState(false);
  const phase = !ready ? "loading" : token ? answer : "invalid";
  const busy = useRef(false); // a double tap calls once

  useSeo({
    title: "Stop reminder emails",
    description: "Stop the emails about your unfinished Bachata Calendar dancer profile.",
    noindex: true,
  });

  const stop = async () => {
    if (busy.current) return;
    busy.current = true;
    setAnswer("saving");
    setFailed(false);
    let next: Answer = "ask"; // anything but a clear answer: say so and keep the button
    try {
      // A stalled connection must not leave "Stopping..." on screen: give up and keep the button.
      const { data, error } = await Promise.race([
        rpcLoose("photo_nudge_stop_v1", { p_token: token }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 15_000)),
      ]);
      const reply = (error ? null : data) as { ok?: boolean; reason?: string } | null;
      if (reply?.ok === true) next = "done";
      else if (reply?.reason === "link_not_valid") next = "invalid";
    } catch {
      /* no signal: `next` stays "ask" */
    }
    busy.current = false;
    setFailed(next === "ask");
    setAnswer(next);
  };

  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs("stopPhotoEmails")}>
      <div className="w-full max-w-md mx-auto px-4 pt-8 pb-24 min-h-[60vh]" aria-live="polite">
        {phase === "loading" && <div className={LINE}>Loading...</div>}
        {phase === "invalid" && (
          <>
            <h1 className={TITLE}>This link does not work</h1>
            <p className={LINE}>Open the link from the email again.</p>
          </>
        )}
        {(phase === "ask" || phase === "saving") && (
          <>
            <h1 className={TITLE}>Stop these reminders?</h1>
            <p className={`${LINE} mb-6`}>Ticket emails and sign-in emails still arrive.</p>
            {failed && (
              <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 mb-4 text-sm text-destructive">
                That did not work. Check your connection and try again.
              </div>
            )}
            <Button size="lg" className="w-full" disabled={phase === "saving"} onClick={() => void stop()}>
              {phase === "saving" ? "Stopping..." : "Stop these emails"}
            </Button>
          </>
        )}
        {phase === "done" && (
          <>
            <h1 className={TITLE}>Stopped</h1>
            <p className={LINE}>You will get no more profile reminders. Ticket emails and sign-in emails still arrive.</p>
          </>
        )}
      </div>
    </GlobalLayout>
  );
}
