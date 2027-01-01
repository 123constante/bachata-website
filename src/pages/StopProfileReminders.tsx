/**
 * The page behind "Stop profile reminders" in the profile reminder email.
 *
 * Route: /stop-profile-reminders?t=<token>  (no sign-in; the token is the secret).
 *
 * Opening it changes nothing and asks the server nothing: mail scanners open every link in an email. Only the button
 * calls profile_chase_stop_v1, which answers {ok: true} on a repeat and on an unknown token.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router-dom";
import GlobalLayout from "@/components/layout/GlobalLayout";
import { rpcLoose } from "@/integrations/supabase/rpcLoose";
import { buildBreadcrumbs } from "@/lib/breadcrumbs";
import { useSeo } from "@/lib/seo";
import StopEmailsView from "./StopEmailsView";
import { loadBringBackFonts } from "./bringBackFonts";

/** True only when the server answered ok. */
const stop = async (token: string): Promise<boolean> => {
  try {
    const { data, error } = await rpcLoose("profile_chase_stop_v1", { p_token: token });
    return !error && (data as { ok?: boolean } | null)?.ok === true;
  } catch {
    return false; // no signal
  }
};

const never = () => () => undefined;
/** False in the server's HTML, where the button cannot work yet; true once this page runs on the phone. */
const useReady = () => useSyncExternalStore(never, () => true, () => false);

function StopForToken({ token }: { token: string }) {
  const ready = useReady();
  const [answer, setAnswer] = useState<"ask" | "saving" | "done">("ask");
  const [failed, setFailed] = useState(false);
  const busy = useRef(false); // a double tap calls once
  const tries = useRef(0);

  const send = async () => {
    if (busy.current) return;
    busy.current = true;
    const mine = ++tries.current;
    setAnswer("saving");
    setFailed(false);
    /** Say it did not work and give the button back. Only for the newest try, and never over "Stopped". */
    const fail = () => {
      if (mine !== tries.current) return;
      busy.current = false;
      setFailed(true);
      setAnswer((now) => (now === "done" ? now : "ask"));
    };
    // A stalled connection must not leave the button waiting. A success that arrives later still counts.
    const timer = setTimeout(fail, 15_000);
    const ok = await stop(token);
    clearTimeout(timer);
    if (ok) setAnswer("done");
    else fail();
  };

  const phase = !ready ? "loading" : token ? answer : "invalid";
  return <StopEmailsView phase={phase} failed={failed} onStop={() => void send()} />;
}

export default function StopProfileReminders() {
  const [params] = useSearchParams();
  const token = (params.get("t") ?? "").trim();

  useSeo({
    title: "Stop profile reminders",
    description: "Stop the emails about your Bachata Calendar dancer profile.",
    noindex: true,
  });

  useEffect(() => loadBringBackFonts(), []);

  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs("stopProfileReminders")}>
      {/* Keyed: another link never shows this one's answer. */}
      <StopForToken key={token} token={token} />
    </GlobalLayout>
  );
}
