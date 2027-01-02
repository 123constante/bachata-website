import { createContext, startTransition, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { QueryClientContext, type QueryClient } from "@tanstack/react-query";
import { getSupabase } from "@/integrations/supabase/getSupabase";
import type { ProfileCompletionStatus, ProfileField, RatingGate } from "@/lib/profileCompletion";
import { clearPersonScopedStorage, clearPreviousPersonStorage, isPublicQueryKey, notePerson } from "@/lib/personScopedStorage";
import { markSignedOut } from "@/lib/sharedSessionStorage";
import { flags } from "@/lib/featureFlags";
import { syncSignedInHint } from "@/lib/signedInHint";
import {
  startAuthResolution,
  AUTH_RESOLVE_TIMEOUT_MS,
  type AuthStatus,
} from "@/lib/authResolution";

import { forgetEntryReferrer, hasSignedIn, noteSignedIn } from "@/lib/entryReferrer";

export type { AuthStatus } from "@/lib/authResolution";
export { AUTH_RESOLVE_TIMEOUT_MS } from "@/lib/authResolution";

/**
 * What a sign-out ACTUALLY achieved. This is a return value rather than a
 * void-or-throw because the three cases need three different things from the UI,
 * and collapsing them is what made the old signOut() dangerous: it reported
 * nothing, so a failed sign-out and a successful one were indistinguishable and
 * the UI proceeded as signed-out with the session still live -- worst on a shared
 * or public device.
 *
 * "signed-out-locally" is a genuine outcome, not a euphemism for failure: the
 * server revoke did not land (offline, 5xx, already-expired refresh token) but
 * the tokens ARE gone from this browser, which is the half that matters on a
 * borrowed laptop. Sessions on the user's OTHER devices may survive, so the UI
 * says so rather than claiming a clean sign-out.
 */
export type SignOutOutcome = "signed-out" | "signed-out-locally" | "failed";

type AuthContextType = {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  authStatus: AuthStatus;
  /** This device only (owner decision D6); `{ everywhere: true }` is settings' "Sign out of all devices". */
  signOut: (opts?: SignOutOptions) => Promise<SignOutOutcome>;
  retryAuth: () => void;
};

export type SignOutOptions = {
  everywhere?: boolean;
  /**
   * Runs after the person's data has left this browser's storage and BEFORE `user` turns
   * null (useSignOutToHome navigates home here: audit H10, #789 storage race). Not run when
   * nothing was signed out (the client never loaded).
   */
  leave?: () => Promise<void>;
};

/** Upper bound on waiting for the server revoke; the device is cleared whatever happens. */
const SIGN_OUT_SERVER_WAIT_MS = 3000;

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  isLoading: true,
  authStatus: "resolving",
  // "failed", not a silent no-op: outside a provider nothing was signed out, and
  // the default value of this context must not be the one that lies.
  signOut: async () => "failed",
  retryAuth: () => {},
});

export const useAuth = () => useContext(AuthContext);

/**
 * The party-rating gate (profile completeness) for the signed-in user. The lazy,
 * signed-in-only ProfileCompletionChrome computes it (lib/profileCompletion) and
 * AppChrome provides it; LevelRatingPrompt reads it -- so the rating card never
 * imports the completion hook. It lives in THIS module only because useAuth
 * already has its own first-load chunk on every route: a module of its own was
 * one more request on every page (perf-budgets.json chunk ratchet).
 *
 * null = signed out or no provider (never blocks: the card has its own sign-in
 * sheet). "loading" = signed in, no answer yet (nothing blocked; a vote stashed
 * before sign-in waits).
 */
export type ProfileGateValue = {
  status: ProfileCompletionStatus;
  /** The required fields still empty, in profile order (the Going lock reads these, never the reason text). */
  missing: readonly ProfileField[];
  /** The dancer area is open to this person, so a photo-only ask may open the photo screen. Read only when just the photo is missing. */
  areaAllowed?: boolean;
  gateFor: (returnTo: string) => RatingGate;
  /** The gate to show when rate_series_level_p5_v1 refuses with `profile_incomplete` (the server is the authority). */
  refusedGateFor: (returnTo: string) => RatingGate;
  /**
   * The caller is an admin (admin_is_admin). The server's profile check exempts admins, so the
   * organiser tap gate does too. AppChrome's value leaves it unset (no admin read on every page);
   * P3 Add a page sets it from the admin read it already makes (profileGate.withAdmin).
   */
  isAdmin?: boolean;
};
export const ProfileGateContext = createContext<ProfileGateValue | "loading" | null>(null);

/** An event only its editors may read is personal, although its key is a public one. */
const isUnpublishedEvent = (data: unknown): boolean => {
  const event = (data as { event?: { isPublished?: boolean | null; status?: string | null } } | null | undefined)?.event;
  return event?.isPublished === false || event?.status === "draft";
};

/** useOwnPage copies the owner's row (draft or not) into the public ['entity', id] key: those go too.
 *  The key string is compared here: an import would pull another module into this first-load chunk. */
const dropOwnPageCopies = (client: QueryClient | undefined) => {
  const own = client?.getQueryCache().findAll({ queryKey: ["own-organiser-entity"] }) ?? [];
  own.forEach((q) => client?.removeQueries({ queryKey: ["entity", q.queryKey[1]], exact: true }));
};

/** Drops every query that is not public. Not clear(): an open event page must keep its data. */
const dropPersonalQueries = (client: QueryClient | undefined) => {
  dropOwnPageCopies(client); // first: the ids are read from keys the next line removes
  client?.removeQueries({ predicate: (q) => !isPublicQueryKey(q.queryKey) || isUnpublishedEvent(q.state.data) });
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>("resolving");
  // Bumped by retryAuth() to re-run resolution. The getSupabase() memo clears
  // itself on rejection, so a retry genuinely re-attempts the fetch rather than
  // re-reading a cached failure.
  const [attempt, setAttempt] = useState(0);
  // The context, not useQueryClient(): a provider rendered without a QueryClient must not throw.
  const queryClient = useContext(QueryClientContext);
  // The last person the listener named. A ref, so it outlives a retry of the effect below.
  const knownUserId = useRef<string | null>(null);
  const firstUserId = useRef<string | null>(null);
  // True while "sign out of all devices" may refresh: a REFUSED refresh makes supabase-js emit
  // SIGNED_OUT at once, and `user` must not turn null before the leave step (audit H10).
  const holdSignedOut = useRef(false);

  useEffect(() => {
    // All of the ordering, deadline and status logic lives in
    // startAuthResolution, where it is reachable by a test. This effect is
    // wiring: it maps callbacks onto React state and cancels on unmount.
    // Every update below is a TRANSITION, and that is load-bearing (React
    // #421). This provider sits above the route's <Suspense> (root.tsx ->
    // AppChrome), and auth resolves asynchronously right after hydrateRoot --
    // while React 18 still holds that boundary dehydrated (its content
    // hydrates in a later low-priority pass, longer if a chunk is pending). A
    // context change from above marks a dehydrated boundary as updated, and an
    // urgent one makes React discard the server HTML and client-render the
    // route subtree (#421, seen on signed-in loads of /event/:id and the
    // organiser area). A transition instead waits for hydration to finish.
    // Proven by src/hooks/__tests__/useAuthHydration.test.tsx.
    const handle = startAuthResolution<Session>({
      getClient: getSupabase,
      onSession: (next) => {
        if (!next && holdSignedOut.current) return; // signOut's step 4 emits it again
        // signinHint: a resolved session keeps the cross-subdomain note in step
        // (set when signed in; cleared on a null session only where the session lives).
        if (flags.signinHint) syncSignedInHint(next);
        // A KNOWN person is gone (expiry, another tab's sign-out) or is someone else now: their
        // cached reads and stored details go before anyone renders. First resolution, a token
        // refresh and the same id again never get here.
        const previousId = knownUserId.current;
        const nextId = next?.user?.id ?? null;
        knownUserId.current = nextId;
        const person = next?.user;
        // Someone real was here and has left or been replaced: drop the arrival held for them.
        if (previousId && previousId !== nextId && hasSignedIn()) forgetEntryReferrer();
        if (person && !person.is_anonymous) {
          noteSignedIn();
          firstUserId.current ??= person.id;
          // A new account (under 24 h): save where it came from. Lazy and deferred, so it never
          // blocks sign-in or calls Supabase inside the auth listener.
          if (Date.now() - Date.parse(person.created_at) < 24 * 60 * 60 * 1000) {
            const swapped = firstUserId.current !== person.id;
            setTimeout(() => {
              void import("@/lib/signupSource").then(
                (m) => m.saveSignupSource(person.id, swapped),
                () => undefined,
              );
            }, 0);
          }
        }
        if (previousId && previousId !== nextId) {
          clearPreviousPersonStorage(nextId !== null, nextId);
          dropPersonalQueries(queryClient);
        }
        // Also after a reload, when the previous person is no longer in memory.
        notePerson(person && !person.is_anonymous ? person.id : null);
        startTransition(() => {
          setSession(next);
          setUser(next?.user ?? null);
        });
      },
      onStatus: (status) => {
        startTransition(() => setAuthStatus(status));
      },
      // The context is passed through rather than fixed, because these failures
      // are no longer one thing: a chunk that would not load and an auth
      // endpoint that would not answer group separately, and the
      // reader needs to know which one is happening.
      onError: (err, context) => {
        // eslint-disable-next-line no-console
        console.error('useAuth error:', err, { context });
      },
    });
    return handle.cancel;
  }, [attempt, queryClient]);

  // Between the listener and this commit a mounted screen may have re-asked under the previous
  // person's id. Every such key carries that id, so only theirs go: the new person's stay.
  const committedUserId = useRef<string | null>(null);
  useEffect(() => {
    const previousId = committedUserId.current;
    committedUserId.current = user?.id ?? null;
    if (previousId && previousId !== committedUserId.current) {
      dropOwnPageCopies(queryClient);
      queryClient?.removeQueries({ predicate: (q) => q.queryKey.includes(previousId) && !isPublicQueryKey(q.queryKey) });
    }
  }, [user?.id, queryClient]);

  const retryAuth = useCallback(() => {
    setAuthStatus("resolving");
    setAttempt((n) => n + 1);
  }, []);

  /* THE DEFECT THIS REPLACES (carried through P4c and P5 as pre-existing context,
   * fixed here in P6). The old body caught every failure, reported it to Sentry
   * and RETURNED NORMALLY. A failed sign-out was therefore indistinguishable from
   * a successful one: the caller navigated away, the UI showed signed-out, and the
   * session was still live. Sentry is a record for us, not a signal to the person
   * standing at the machine.
   *
   * And it was worse than "swallowed", which is the part a reader should not miss:
   * supabase-js RESOLVES with { error } rather than rejecting, so the try/catch
   * never saw the ORDINARY failure at all -- only a thrown one. The common case
   * (offline, 5xx) sailed straight through the happy path.
   *
   * Structured as three explicit outcomes; see SignOutOutcome. */
  /* D1: the person's cached server reads go with them too (the next person on this
   * browser must not see A's sides or profile for a frame). */
  const forgetPerson = () => {
    clearPersonScopedStorage();
    queryClient?.clear();
  };

  const signOut = async (opts?: SignOutOptions): Promise<SignOutOutcome> => {
    let supabase: Awaited<ReturnType<typeof getSupabase>>;
    try {
      // getSupabase() is a runtime fetch (the arc deferred this client off the
      // first-load graph), so it has a rejection path a static import did not.
      supabase = await getSupabase();
    } catch {
      // Nothing local changed and no request was sent: the user is still signed
      // in, and must be told so.
      return "failed";
    }

    /* #789 sign-out storage race. FOUR steps, in this order, whatever the network does:
     *  1. SERVER: revoke the session, bounded by SIGN_OUT_SERVER_WAIT_MS. The token is the
     *     provider's own `session` (no getSession(): that takes the auth lock and can sit on
     *     a refresh). supabase-js normally RESOLVES with { error } but can THROW; both are
     *     the same "not revoked", and so is the cap running out.
     *  2. DEVICE: every person-scoped key leaves this browser's storage -- the Supabase
     *     session included (lib/personScopedStorage) -- on success, failure AND timeout.
     *  3. LEAVE: the caller's step (useSignOutToHome navigates home). `user` is still set in
     *     memory here, so AuthGuard cannot win the navigation with /auth (audit H10); and
     *     nothing of the person is left in storage when the URL changes.
     *  4. MEMORY: supabase-js finds no stored session, so this sends NO request and only
     *     emits SIGNED_OUT (user -> null, other tabs told). Then storage again (anything
     *     re-written during the leave) and the query cache.
     * D6: an ordinary sign-out is THIS device only (scope "local"); `everywhere` is global. */
    const scope = opts?.everywhere ? "global" : "local";
    const accessToken = session?.access_token;
    let outOfTime = false;
    const revoke = async (): Promise<boolean> => {
      if (!accessToken) return scope === "local"; // no session to revoke; `everywhere` proved nothing
      try {
        const { error } = await supabase.auth.admin.signOut(accessToken, scope);
        if (!error) return true;
        // 401/403/404: this token was refused. NOT proof the session is gone: an expired access
        // token gets the same answer. `everywhere` asks once more with a fresh token.
        const status = (error as { status?: number }).status;
        if (scope === "local" || (status !== 401 && status !== 403 && status !== 404)) return false;
        if (outOfTime) return false;
        holdSignedOut.current = true;
        // getSession() already refreshes an EXPIRED session; refreshSession() on top of that would
        // refresh twice, so it is only for a stored token that still is the refused one.
        const stored = await supabase.auth.getSession();
        if (stored.error || outOfTime) return false;
        const { data, error: refused } =
          stored.data.session && stored.data.session.access_token !== accessToken ? stored : await supabase.auth.refreshSession();
        const fresh = data?.session;
        // Out of time: whoever signs in next must not be revoked by a late retry. Another person's
        // session (another tab swapped accounts) is not ours to end.
        if (refused || !fresh || outOfTime || fresh.user.id !== session?.user.id) return false;
        const retry = await supabase.auth.admin.signOut(fresh.access_token, scope);
        return !retry.error;
      } catch {
        return false;
      }
    };
    const revoked = await Promise.race([
      revoke(),
      new Promise<boolean>((done) => setTimeout(() => done(false), SIGN_OUT_SERVER_WAIT_MS)),
    ]);
    outOfTime = true;

    // B2: shared-session switch on, this ends the session on every subdomain too (bc_out=1, bc_sess*
    // gone) so www does not sign back in from its local copy. Switch off: a no-op. Never throws.
    markSignedOut();
    clearPersonScopedStorage();

    if (opts?.leave) {
      try {
        await opts.leave();
      } catch {
        /* the leave is the caller's; the person is signed out regardless */
      }
    }

    holdSignedOut.current = false;
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) return "failed";
    } catch {
      // A storage failure (Safari private mode, a full quota) must not read as success.
      return "failed";
    }
    forgetPerson();
    /* Ordinary sign-out: the device is clean, and an unrevoked token nobody holds any more
     * is not a session anyone can use from here. `everywhere`: other devices may still be
     * signed in, and the UI says so (SignOutOutcome). */
    return revoked || scope === "local" ? "signed-out" : "signed-out-locally";
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        // UNCHANGED SEMANTICS for the 29 consumers that are not AuthGuard:
        // loading means "still working". `unavailable` is deliberately NOT
        // loading -- on a public surface "we could not tell" and "signed out"
        // look the same to a visitor, and spinning forever there would be a
        // worse regression than showing a Sign in button.
        isLoading: authStatus === "resolving",
        authStatus,
        signOut,
        retryAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
