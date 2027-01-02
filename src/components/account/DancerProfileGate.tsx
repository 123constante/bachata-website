import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation, useNavigationType } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import { dancerGate } from "@/lib/accountRouting";
import { finishProfileHref } from "@/lib/profileCompletion";
import { useMustFinish } from "@/modules/setup-profile/useMoreQuestions";

/**
 * Dancer first, then organiser (owner decision 2026-10-11): the ONE guard in
 * front of every account and organiser page -- /account, /account/dancer and
 * /account/o/* (lib/accountRouting isDancerGatedPath lists them).
 * While the dancer profile is unfinished it replaces the page with
 * /finish-profile?returnTo=<the page they wanted>; the Finish screen sees a
 * gated returnTo, says why and offers no Skip, and saving the last field sends
 * them on to that page. Decided by dancerGate() alone.
 *
 * /invite is NEVER redirected (W1, Option B: the invite page asks the dancer
 * questions inline, so a hop to /finish-profile would lose the invite). The
 * exemption is the path list's, checked here too so a stray mount cannot gate it.
 *
 * Mount it INSIDE AuthGuard (signed out passes through to it) and inside the
 * page's lazy chunk, as AuthGuard is: nothing here joins the public first load.
 */
/** The page whose visitor was last sent to the questions by the server's must_finish. */
let sentFrom: string | null = null;

/** A new account with a must-answer question left (must_finish). Came straight back from the questions = left them: the site's home, never round again. */
const MustFinish = ({ page, leftThem }: { page: string; leftThem: boolean }) => {
  useEffect(() => { sentFrom = leftThem ? null : page; }, [page, leftThem]);
  return <Navigate to={leftThem ? "/" : finishProfileHref(page)} replace />;
};

/** modules/admin-organisers/inviteModel INVITE_PATH, restated (that module must not join this chunk). */
const INVITE_PATH = "/invite";

export function DancerProfileGate({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const completion = useProfileCompletion();
  const must = useMustFinish();
  const { pathname, search, hash } = useLocation();
  const page = `${pathname}${search}${hash}`;
  // The questions go back with a replace; a link or a tap is a push, and is asked again.
  const replaced = useNavigationType() === "REPLACE";
  const [leftThem] = useState(() => replaced && sentFrom === page);
  // The lock is decided on arrival. A page already on screen is never taken away, as that loses what is typed there
  // (organiser sign-up makes WhatsApp a must halfway through); the next arrival asks.
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  if (pathname.toLowerCase() === INVITE_PATH || pathname.toLowerCase().startsWith(`${INVITE_PATH}/`)) return <>{children}</>;
  const gate = dancerGate(completion.status);
  if (gate === "gate") return <Navigate to={finishProfileHref(page)} replace />;
  if (gate === "pass" && must.left && !open) return <MustFinish page={page} leftThem={leftThem} />;
  if (gate === "wait" || must.waiting) {
    return (
      fallback ?? (
        <div className="mx-auto w-full max-w-md space-y-3 px-4 pt-3" aria-busy="true" data-testid="dancer-gate-checking">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      )
    );
  }
  if (gate === "pass" && !open) setOpenPath(pathname);
  return <>{children}</>;
}
