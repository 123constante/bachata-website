import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ProfileGateContext, useAuth } from '@/hooks/useAuth';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { ORGANISER_HOME_KEY, fetchMyAccessRequests, myAccessRequestsQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { isMailboxProvenToken } from '@/modules/organiser/shared/sessionProof';
import { OnboardingView } from '@/modules/organiser/home/onboarding/OnboardingView';
import { gateForClaimant, withAdmin } from '@/modules/organiser/home/onboarding/profileGate';
import { useOnboardingV2State } from '@/modules/organiser/claim-link/onboardingStateApi';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { RetryButton, StateCard } from '@/modules/organiser/p3/screens/parts';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';

/**
 * P3 W4b: Welcome (no page yet; P3 Home sends a login here) and Add a page (from You). The same
 * onboarding as R1 Home's -- search, claim, ask to join, create, every read and write unchanged --
 * in P3's frame and tokens, with the unfinished-profile check at the tap (owner pick no-city B).
 *
 * Weekly layout (owner 2026-12-23). Same reads, writes, rules and test ids as before: centred title
 * ("Add another page", or "Welcome" with no page yet) with "Signed in as <email>" as the small line;
 * the onboarding draws the page column and the "Create a new page" bottom bar (its `week` face).
 * No './week.css' import here (css order, see week.css).
 */
export default function AddPageScreen() {
  const { user, session } = useAuth();
  const queryClient = useQueryClient();
  const home = useP3Home();
  const mine = useQuery({ queryKey: myAccessRequestsQueryKey(user?.id), queryFn: fetchMyAccessRequests, enabled: !!user });
  const organisers = home.data?.organisers ?? [];
  const firstRun = !!home.data && organisers.length === 0;
  const back = firstRun ? undefined : { to: P3_PATHS.you, label: 'You' };
  // The server exempts an admin from the profile check; the tap gate reads the same (S2, PR #1118).
  // W1c: a claimant (server says the gate does not apply) is never stopped; anything else is today's gate.
  const v2State = useOnboardingV2State();
  const gate = gateForClaimant(withAdmin(useContext(ProfileGateContext), useIsAdmin()), v2State);

  if (!user) return null;

  // The same reads R1 Home refreshes after a claim, request or create.
  const onChanged = () => {
    void queryClient.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    void queryClient.invalidateQueries({ queryKey: myAccessRequestsQueryKey(user.id) });
  };

  return (
    <main className="p3-main" data-testid="p3-add-page">
      <div className="ev2 ev2-look ev2-page evs-page wk wk-team wk-ap">
        <div className="evs-top">
          {back ? <Link className="evs-back" to={back.to} data-testid="org-back">{'\u2039'} {back.label}</Link> : <span />}
          <span />
        </div>
        <div className="evs-date">
          <div className="evs-mid">
            <h1 className="evs-l1">{firstRun ? 'Welcome' : 'Add another page'}</h1>
            <div className="evs-l2" data-testid="onboarding-signedin-as">{user.email ? <>Signed in as {user.email}</> : <>Signed in</>}</div>
          </div>
        </div>
        {home.isPending ? (
          <div className="nb-root">
            <StateCard title="Loading&hellip;" testId="p3-add-page-loading">This takes a second.</StateCard>
          </div>
        ) : home.isError ? (
          <div className="nb-root">
            <StateCard title="We couldn&rsquo;t load your pages" testId="p3-add-page-error">
              <p>Check your connection, then try again.</p>
              <RetryButton onClick={() => void home.refetch()} />
            </StateCard>
          </div>
        ) : (
          <ProfileGateContext.Provider value={gate}>
            <OnboardingView
              user={{ id: user.id, email: user.email ?? null }}
              mailboxProven={isMailboxProvenToken(session?.access_token)}
              myOrganiserIds={new Set(organisers.map((o) => o.id))}
              requests={mine.data ?? []}
              firstRun={firstRun}
              onChanged={onChanged}
              look="p3"
              week
            />
          </ProfileGateContext.Provider>
        )}
      </div>
    </main>
  );
}
