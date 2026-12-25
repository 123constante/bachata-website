import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ORGANISER_HOME_KEY, removeOrganiserMember } from '@/modules/organiser/shared/selfServeApi';
import { teamErrorMessage } from '@/modules/organiser/shared/selfServeErrors';
import { memberAction } from '@/modules/organiser/shared/teamModel';
import { LEAVE_UNCHECKED, MESSAGE_US, canLeave, type Gate } from '@/modules/organiser/shared/teamRules';
import { fetchOrganiserTeam, organiserTeamQueryKey } from '@/modules/organiser/shared/teamRpcApi';
import { supportLinks } from '@/modules/organiser/shared/support';
import { goDone } from '@/modules/organiser/flows/doneState';
import { useOwnPage } from '@/modules/organiser/page/useOwnPage';
import { useOrgSurface } from '@/modules/organiser/shell/surface';
import { ErrorState, GhostButton, PrimaryButton, SheetView, SkeletonRows, useOpenerRef } from '@/modules/organiser/ui';
import { SignOutSheet } from '@/modules/organiser/more/SignOutSheet';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';

/** The SOLE owner's reason for no Leave: the sole-owner refusal (4.8), pointing at the control that exists. */
export const HAND_OVER_FIRST = 'Hand over first, then you can leave this page.';

function Chip({ to, label, testId, external }: { to: string; label: string; testId: string; external?: boolean }) {
  return external ? (
    <a href={to} className="nb-chip wk-go" data-testid={testId} {...(to.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{label}</a>
  ) : (
    <Link to={to} className="nb-chip wk-go" data-testid={testId}>{label}</Link>
  );
}

/** The Weekly frame: back link, centred title with the signed-in email as the small line, then the body. */
function Frame({ email, after, children }: { email: string | null; after?: ReactNode; children: ReactNode }) {
  // R1 More (back Home), or P3 Account (back You): the back link and the title come from the surface
  const { hub, moreTitle } = useOrgSurface();
  return (
    <main className="p3-main" data-testid="org-page-more">
      <div className="ev2 ev2-look ev2-page evs-page wk wk-acct">
        <div className="evs-top">
          <Link className="evs-back" to={hub.to} data-testid="org-back">{'\u2039'} {hub.label}</Link>
          <span />
        </div>
        <div className="evs-date">
          <div className="evs-mid">
            <h1 className="evs-l1">{moreTitle}</h1>
            {email && <div className="evs-l2" data-testid="more-email">{email}</div>}
          </div>
        </div>
        <div className="nb-root">{children}</div>
      </div>
      {after}
    </main>
  );
}

/**
 * /account/o/more (C29), and P3's /you/account. The two contact switches (the existing ContactSheet
 * wiring, through the edit layer's Contact card), Add a page, Hand over (owner
 * only), Leave this page, support, Help, account links and Sign out. Every control
 * names a control that exists; a control that cannot work says why.
 * Weekly layout (owner 2026-12-23). Same data, rules, links and test ids as before: centred title with the
 * signed-in email as the small line, the contact card, every link is a round chip, the reason for no Leave
 * sits above the red "Leave this page", and "Sign out" is the orange word at the end.
 * No './week.css' import here (css order, see week.css).
 */
export default function MorePage() {
  const navigate = useNavigate();
  const { paths, addPage } = useOrgSurface();
  const queryClient = useQueryClient();
  const { user, home, selected, bridge, layer } = useOwnPage();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const leaveOpener = useOpenerRef(confirmLeave);
  const [signOut, setSignOut] = useState(false);
  const support = supportLinks();
  const isOwner = selected?.role === 'owner';
  const email = user?.email ?? null;
  // The server refuses only the LAST owner (remove_organiser_member_v1 last_owner), so a
  // co-owner may leave. The count is the layer's own team read (same key, one request).
  // Everyone else reads it too: the RPC lets the LAST manager of an ownerless page leave (R2-1).
  const team = useQuery({
    queryKey: organiserTeamQueryKey(selected?.id),
    queryFn: () => fetchOrganiserTeam(selected!.id),
    enabled: !!selected,
    staleTime: 60 * 1000,
    retry: false,
  });
  // Team's own rule (memberAction). Until the read answers, refused (the safe side); if it
  // fails, the server decides, and its last_owner copy shows in the confirm sheet.
  const self = team.data?.members.find((m) => m.isSelf);
  const soleOwner = isOwner && !team.isError && !(self && team.data && memberAction(self, 'owner', team.data.members)?.enabled);
  // A non-owner follows Team's canLeave (teamRules). Here the server does NOT catch an orphaned page,
  // so until the read answers, and if it fails, Leave stays refused (the safe side).
  const leaveGate: Gate | null = !selected || isOwner ? null
    : team.isError ? { ok: false, reason: LEAVE_UNCHECKED, messageUs: true }
    : team.data ? canLeave(team.data.members)
    : { ok: false, reason: null, messageUs: false };
  const leaveRefused = soleOwner || (leaveGate !== null && !leaveGate.ok);
  const leaveReason = soleOwner || !!leaveGate?.reason;

  const leave = useMutation({
    mutationFn: () => removeOrganiserMember(selected!.id, user!.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
      setConfirmLeave(false);
      goDone(navigate, { title: 'Leave this page', message: `You left ${selected!.name}`, seriesId: null }, null, paths.done);
    },
  });

  if (home.isPending) {
    return <Frame email={email}><SkeletonRows count={4} label="Loading" testId="more-loading" /></Frame>;
  }
  if (home.isError && !home.data) {
    return <Frame email={email}><ErrorState title="This did not load" onRetry={() => void home.refetch()} retrying={home.isFetching} testId="more-load-error" /></Frame>;
  }

  return (
    <Frame
      email={email}
      after={(
        <>
          <SheetView open={confirmLeave && !leaveRefused} returnFocusRef={leaveOpener} onOpenChange={(o) => { if (!o) setConfirmLeave(false); }} title="Leave this page" testId="more-leave-sheet">
            <div className="space-y-[12px] p-[16px]">
              <p className="text-[15px] text-[var(--fg)]">Leave {selected?.name}? You can ask to join again later.</p>
              {leave.isError && <p role="alert" className="text-[14px] text-[var(--danger)]" data-testid="more-leave-error">{teamErrorMessage(leave.error)}</p>}
              <GhostButton onClick={() => setConfirmLeave(false)} disabled={leave.isPending} testId="more-leave-no">No, stay</GhostButton>
              <PrimaryButton onClick={() => leave.mutate()} loading={leave.isPending} loadingLabel="Leaving" testId="more-leave-yes">Yes, leave</PrimaryButton>
            </div>
          </SheetView>
          <SignOutSheet open={signOut} onClose={() => setSignOut(false)} />
          {layer}
        </>
      )}
    >
      {selected && bridge && <div className="nnt-block wk-block wk-acct-card" data-testid="more-contact">{bridge.slot('contact')}</div>}

      {/* one plain block, so the chips, the reason, Leave and Sign out keep the spacing of the approved screen */}
      <div className="wk-acct-rest">
        <div className="nb-chips">
          <span className="wk-acct-g" data-testid="more-page-rows">
            <Chip to={addPage} label="Add a page" testId="more-add-page" />
            {selected && isOwner && <Chip to={paths.handover} label="Hand over" testId="more-hand-over" />}
          </span>
          <span className="wk-acct-g" data-testid="more-help-rows">
            {support.whatsapp && <Chip to={support.whatsapp} external label="WhatsApp us" testId="more-support-whatsapp" />}
            {support.email && <Chip to={`mailto:${support.email}`} external label="Email us" testId="more-support-email" />}
            <Chip to={paths.help} label="Help" testId="more-help" />
          </span>
          <span className="wk-acct-g" data-testid="more-account-rows">
            <Chip to="/account/settings" label="Account settings" testId="more-account-settings" />
            <Chip to="/privacy" label="Privacy" testId="more-privacy" />
            <Chip to="/terms" label="Terms" testId="more-terms" />
          </span>
        </div>

        {selected && (
          <>
            {soleOwner && <p id="more-leave-reason" className="nb-why" data-testid="more-leave-reason">{HAND_OVER_FIRST}</p>}
            {!soleOwner && leaveGate && !leaveGate.ok && leaveGate.reason && (
              <p id="more-leave-reason" className="nb-why" data-testid="more-leave-reason">
                {leaveGate.reason}
                {leaveGate.messageUs && <>{' '}<Link to={paths.help} className="wk-door-word">{MESSAGE_US}</Link></>}
              </p>
            )}
            <button
              type="button"
              className={leaveRefused ? 'nb-cancel wk-acct-off' : 'nb-cancel'}
              aria-disabled={leaveRefused ? true : undefined}
              aria-describedby={leaveReason ? 'more-leave-reason' : undefined}
              onClick={() => { if (!leaveRefused) setConfirmLeave(true); }}
              data-testid="more-leave"
            >
              Leave this page
            </button>
          </>
        )}

        <button type="button" className="wk-acct-out" onClick={() => setSignOut(true)} data-testid="more-signout">Sign out</button>
      </div>
    </Frame>
  );
}
