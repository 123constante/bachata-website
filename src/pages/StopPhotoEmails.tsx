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

/** What the server said. `null`: nothing clear (error, no signal, an unknown reply). */
type Got = "done" | "later" | "invalid" | "used_up" | null;

const ask = async (what: "stop" | "snooze", token: string): Promise<Got> => {
  try {
    const { data, error } = await rpcLoose(`photo_nudge_${what}_v1`, { p_token: token });
    const reply = (error ? null : data) as { ok?: boolean; reason?: string } | null;
    if (reply?.ok === true) return what === "stop" ? "done" : "later";
    if (reply?.reason === "link_not_valid") return "invalid";
    if (reply?.reason === "stopped") return "done";
    if (reply?.reason === "used_up") return "used_up";
  } catch { /* no signal */ }
  return null;
};

/** A stalled connection must not leave the buttons waiting. */
const within = (reply: Promise<Got>) =>
  Promise.race([reply, new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 15_000))]);

/** The first clear answer of those sent; `null` once all of them have failed. */
const firstClear = (sent: Promise<Got>[]) => new Promise<Got>((resolve) => {
  let left = sent.length;
  sent.forEach((reply) => void reply.then((got) => { if (got !== null || --left === 0) resolve(got); }));
});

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
  const tries = useRef(0);
  const stopped = useRef(false); // once stopped, no other reply changes the page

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
    const mine = ++tries.current;
    setAnswer("saving");
    setFailed(false);
    const apply = (got: Got) => {
      if (got === "done") stopped.current = true;
      if (got === "used_up") setUsedUp(true);
      setFailed(got === null); // say so and keep the button
      setAnswer(got === null || got === "used_up" ? "ask" : got);
    };
    const sent = [ask(what, token)];
    let got = await within(sent[0]);
    if (got === "timeout" && what === "stop") {
      // The server may have stopped them already. A repeat answers the same, so send it once more.
      sent.push(ask(what, token));
      got = await within(firstClear(sent));
    }
    busy.current = false;
    if (stopped.current) return;
    apply(got === "timeout" ? null : got);
    if (got !== "timeout") return;
    // A success that arrives after the failure line still counts.
    sent.forEach((reply) => void reply.then((late) => {
      if (late === "done" || (late === "later" && mine === tries.current)) apply(late);
    }));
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
