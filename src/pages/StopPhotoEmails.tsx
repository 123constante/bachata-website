/**
 * The page behind "Stop these reminders" in the reminder emails (pause first; the third email's link, last=1, is stop only).
 *
 * Route: /stop-photo-emails?t=<token>  (no sign-in; the token is the secret).
 *
 * Opening it changes nothing and asks the server nothing: mail scanners open every link in an email. Only the buttons
 * call photo_nudge_snooze_v1 / photo_nudge_stop_v1, which answer the same on a repeat.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router-dom";
import GlobalLayout from "@/components/layout/GlobalLayout";
import { rpcLoose } from "@/integrations/supabase/rpcLoose";
import { buildBreadcrumbs } from "@/lib/breadcrumbs";
import { useSeo } from "@/lib/seo";
import "./bringBack.css";
import { loadBringBackFonts } from "./bringBackFonts";

type Answer = "ask" | "saving" | "done" | "later" | "invalid";

const never = () => () => undefined;
/** False in the server's HTML, where the button cannot work yet; true once this page runs on the phone. */
const useReady = () => useSyncExternalStore(never, () => true, () => false);

export default function StopPhotoEmails() {
  const [params] = useSearchParams();
  const token = (params.get("t") ?? "").trim();
  const [usedUp, setUsedUp] = useState(false);
  // The link in the third email, or the server saying so: nothing left to snooze.
  const extra = usedUp || params.get("last") === "1";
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

  useEffect(() => loadBringBackFonts(), []);

  /** "stop" ends all reminders; "snooze" asks for one more in a month. */
  const send = async (what: "stop" | "snooze") => {
    if (busy.current) return;
    busy.current = true;
    setAnswer("saving");
    setFailed(false);
    let next: Answer | null = null; // anything but a clear answer: say so and keep the button
    try {
      // A stalled connection must not leave the buttons waiting: give up and keep the button.
      const { data, error } = await Promise.race([
        rpcLoose(`photo_nudge_${what}_v1`, { p_token: token }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 15_000)),
      ]);
      const reply = (error ? null : data) as { ok?: boolean; reason?: string } | null;
      if (reply?.ok === true) next = what === "stop" ? "done" : "later";
      else if (reply?.reason === "link_not_valid") next = "invalid";
      else if (reply?.reason === "stopped") next = "done";
      else if (reply?.reason === "used_up") {
        setUsedUp(true);
        next = "ask";
      }
    } catch {
      /* no signal: `next` stays null */
    }
    busy.current = false;
    setFailed(next === null);
    setAnswer(next ?? "ask");
  };

  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs("stopPhotoEmails")}>
      <div className="bb w-full max-w-md mx-auto" aria-live="polite">
        {phase === "loading" && <div className="bb-pad"><p>Loading&hellip;</p></div>}
        {phase === "invalid" && (
          <div className="bb-pad">
            <h1>This link does not work</h1>
            <p>Open the link from the email again.</p>
          </div>
        )}
        {(phase === "ask" || phase === "saving") && (
          <>
            <div className="bb-band"><h1>{extra ? <>Stop<br />reminders?</> : <>Need a<br />break?</>}</h1></div>
            <div className="bb-pad">
              <p>{extra ? "That was the extra reminder you asked for. No more are planned." : "No rush. Your spot keeps."}</p>
              {failed && <div role="alert" className="bb-err">That did not work. Check your connection and try again.</div>}
              {!extra && (
                <button type="button" className="bb-go" data-testid="stop-snooze" disabled={phase === "saving"} onClick={() => void send("snooze")}>
                  Remind me next month
                </button>
              )}
              <button type="button" className="bb-line" data-testid="stop-all" disabled={phase === "saving"} onClick={() => void send("stop")}>
                Stop all reminders
              </button>
              <p style={{ fontSize: 14, textAlign: "center" }}>Ticket emails and sign-in emails still arrive.</p>
            </div>
          </>
        )}
        {phase === "later" && (
          <div className="bb-pad">
            <h1>See you next month</h1>
            <p>We will send one more reminder in a month, and nothing before then.</p>
          </div>
        )}
        {phase === "done" && (
          <div className="bb-pad">
            <h1>Stopped</h1>
            <p>You will get no more profile reminders. Ticket emails and sign-in emails still arrive.</p>
          </div>
        )}
      </div>
    </GlobalLayout>
  );
}
