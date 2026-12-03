import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import GlobalLayout from "@/components/layout/GlobalLayout";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { DancerHome } from "@/components/account/DancerHome";
import { DancerProfileGate } from "@/components/account/DancerProfileGate";
import { AccountShell } from "@/modules/areas/shared/AccountShell";
import { PAGE_TITLE } from "@/modules/areas/shared/typeScale";
import { useAuth } from "@/hooks/useAuth";
import { useNoindexMeta } from "@/hooks/useNoindexMeta";
import { buildBreadcrumbs } from "@/lib/breadcrumbs";
import { accountHome, isLegacyAccountLink, ORGANISER_HOME_PATH } from "@/lib/accountRouting";
import { flags } from "@/lib/featureFlags";
import { londonTodayKey } from "@/lib/londonDate";
import { r1AreaRedirect } from "@/lib/organiserAreaHome";
import { legacyAccountPath } from "@/modules/organiser/shell/legacyPaths";
import {
  fetchMyAccessRequests,
  fetchOrganiserHome,
  myAccessRequestsQueryKey,
  organiserHomeQueryKey,
} from "@/modules/organiser/shared/selfServeApi";

// Same sessionStorage key as OrganiserRoutes' LEGACY_KEY (the tab chose the old area with ?legacy=1).
const ORGANISER_LEGACY_KEY = "organiser.legacyArea";
const stickyLegacyChosen = (): boolean => {
  try {
    return window.sessionStorage.getItem(ORGANISER_LEGACY_KEY) === "1";
  } catch {
    return false;
  }
};

/**
 * Where /account sends an organiser. Flag off: R1's home, whose own redirect
 * (OrganiserRoutes) then moves on to P3 -- two hops. signinHint on: that same
 * rule (r1AreaRedirect) is asked here, so the person lands in ONE navigation;
 * `?legacy=1` (or the tab's sticky choice) still gets R1's home. Exported for tests.
 */
export const organiserLanding = (search: string, hash: string): string => {
  const r1 = legacyAccountPath("home", {}, search, hash);
  if (!flags.signinHint) return r1;
  const area = { organiserP3: flags.organiserP3, organiserSelfServe: flags.organiserSelfServe };
  const sticky = flags.organiserP3 && stickyLegacyChosen();
  return r1AreaRedirect(area, { pathname: ORGANISER_HOME_PATH, search, hash }, londonTodayKey(), sticky) ?? r1;
};

/** A query that failed, or is paused offline with nothing cached, reads as failed (null). */
const settled = <T, R>(q: { data: T | undefined; isError: boolean; isPending: boolean; isPaused: boolean }, pick: (d: T) => R) =>
  q.data !== undefined ? pick(q.data) : q.isError || (q.isPending && q.isPaused) ? null : undefined;

/**
 * /account -- where the account icon goes -- and /account/dancer.
 *
 * /account asks lib/accountRouting: an organiser (or someone with an open access
 * request) is sent on to the organiser home, exactly where the icon used to go;
 * everyone else gets the dancer home. /account/dancer (`view="dancer"`) is the
 * dancer home for anyone: the account menu's dancer entry for an organiser.
 *
 * The reads are the organiser area's own (same keys and fetchers), so the
 * organiser home opens from the cache instead of asking again. Exported for
 * tests; the routes render the guarded default export.
 */
export const AccountScreen = ({ view = "resolve" }: { view?: "resolve" | "dancer" }) => {
  const { user } = useAuth();
  const { search, hash } = useLocation();
  const legacyParams = view === "resolve" && isLegacyAccountLink(search, hash);
  const enabled = Boolean(user?.id) && !legacyParams;
  const home = useQuery({ queryKey: organiserHomeQueryKey(user?.id), queryFn: fetchOrganiserHome, enabled });
  const requests = useQuery({ queryKey: myAccessRequestsQueryKey(user?.id), queryFn: fetchMyAccessRequests, enabled });

  const organiserCount = settled(home, (d) => d.organisers.length);
  const openRequestCount = settled(requests, (d) => d.filter((r) => r.status === "open").length);
  const where = accountHome({ legacyParams, organiserCount, openRequestCount });

  // A claim, create or request made from the dancer home's "I organise events"
  // makes this person an organiser. They stay here, where that confirmation is on
  // screen, with a link on; a redirect would unmount it before anyone read it.
  const [actedHere, setActedHere] = useState<string | null>(null);

  if (view === "resolve" && where === "organiser" && !actedHere) {
    return <Navigate to={organiserLanding(search, hash)} replace />;
  }

  // After a claim / create / request made here, the "Done" card takes over from the
  // onboarding (its search results would still offer what was just claimed).
  const nowOrganiser = actedHere && where === "organiser" ? actedHere : null;
  const organiserSection = where === "loading" || nowOrganiser ? "hidden" : where === "organiser" ? "link" : "onboarding";

  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs(view === "dancer" ? "dancerProfile" : "dancerHome")} showGradientBg={false}>
      <AccountShell testId="account-shell" homeLink={false}>
          <h1 className={PAGE_TITLE}>{view === "dancer" ? "Your dancer profile" : "Your account"}</h1>
          {view === "resolve" && where === "loading" ? (
            <div className="space-y-[12px]" aria-busy="true" data-testid="account-loading">
              <Skeleton className="h-24 w-full rounded-[var(--r-card)]" />
              <Skeleton className="h-20 w-full rounded-[var(--r-card)]" />
            </div>
          ) : (
            <DancerHome
              organiserSection={organiserSection}
              // Only when the reads could not prove either way: an organiser already known says nothing.
              organiserCheckFailed={where !== "organiser" && (organiserCount === null || openRequestCount === null)}
              nowOrganiser={nowOrganiser}
              onOrganiserAction={setActedHere}
              requests={requests.data ?? []}
            />
          )}
      </AccountShell>
    </GlobalLayout>
  );
};

const Checking = ({ view }: { view?: "resolve" | "dancer" }) => (
  <GlobalLayout breadcrumbs={buildBreadcrumbs(view === "dancer" ? "dancerProfile" : "dancerHome")} showGradientBg={false}>
    <AccountShell homeLink={false}>
      <div className="space-y-[12px]" aria-busy="true" data-testid="account-loading">
        <Skeleton className="h-24 w-full rounded-[var(--r-card)]" />
        <Skeleton className="h-20 w-full rounded-[var(--r-card)]" />
      </div>
    </AccountShell>
  </GlobalLayout>
);

// Signed out -> /auth (sign-in) with returnTo, the same guard the organiser area uses.
// Signed in with an unfinished dancer profile -> /finish-profile first (DancerProfileGate).
const Account = ({ view }: { view?: "resolve" | "dancer" }) => {
  useNoindexMeta(true);
  return (
    <AuthGuard>
      <DancerProfileGate fallback={<Checking view={view} />}>
        <AccountScreen view={view} />
      </DancerProfileGate>
    </AuthGuard>
  );
};

export default Account;
