import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ORGANISER_HOME_KEY, incomingAccessRequestsQueryKey, resolveAccessRequest } from '@/modules/organiser/shared/selfServeApi';
import { teamErrorMessage } from '@/modules/organiser/shared/selfServeErrors';
import { addErrorMessage } from '@/modules/organiser/team/teamErrors';
import { invalidateTeam } from '@/modules/organiser/shared/teamCache';
import { addTeamMemberByProfile } from '@/modules/organiser/shared/teamRpcApi';
import { instantDateLabel, type IncomingAccessRequest } from '@/modules/organiser/shared/teamModel';
import type { Gate } from '@/modules/organiser/shared/teamRules';
import { GateReason } from '@/modules/organiser/team/GateReason';
import { Avatar } from '@/modules/organiser/team/Avatar';
import { GhostButton, PrimaryButton, useShake } from '@/modules/organiser/ui';

/**
 * C16 -> C17, the Home `join_request` row, shown ABOVE the Team list (D9). "Add as Manager" is
 * ONE organiser_team_add_member_by_profile_v1 and nothing else: the server derives the request's
 * status from membership, so the add closes it (REVIEW-S6 S1). The requester's user id stands in
 * for their profile id until A1 sends profile_id on the incoming-requests read (S2). "Decline" is
 * the existing resolve call. `blockedReason` disables both (team full). `declineGate` (teamRules)
 * disables Decline with its reason: the resolve RPC is owner-only, the list is owner + manager.
 */
export function JoinRequestCard({ organiserId, request, blockedReason, declineGate, onAnswered }: {
  organiserId: string;
  request: IncomingAccessRequest;
  blockedReason: string | null;
  declineGate: Gate;
  onAnswered: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const { shake, shakeProps } = useShake();
  const who = request.requesterEmail ?? 'Someone';
  const settle = () => {
    void queryClient.invalidateQueries({ queryKey: incomingAccessRequestsQueryKey(organiserId) });
    invalidateTeam(queryClient, organiserId);
    void queryClient.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
  };
  const fail = (message: string) => { setError(message); shake(); };

  const add = useMutation({
    mutationFn: () => addTeamMemberByProfile(organiserId, request.userId, 'manager', null),
    onSuccess: () => { settle(); onAnswered(`${who} is a Manager`); },
    onError: (err) => fail(addErrorMessage(err, 'request')),
  });
  const decline = useMutation({
    mutationFn: () => resolveAccessRequest(request.requestId, 'decline'),
    onSuccess: () => { settle(); onAnswered(`Declined. ${who} can ask again later.`); },
    onError: (err) => fail(teamErrorMessage(err)),
  });
  const pending = add.isPending || decline.isPending;
  const asked = instantDateLabel(request.createdAt);
  const declineReasonId = `join-request-decline-reason-${request.requestId}`;

  return (
    <div data-testid="join-request" className={`space-y-[8px] p-[16px] ${shakeProps.className ?? ''}`} onAnimationEnd={shakeProps.onAnimationEnd}>
      <div className="flex items-center gap-[12px]">
        <Avatar name={who} photoUrl={null} size={44} />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-[var(--fg)] [overflow-wrap:anywhere]">{who}</span>
          <span className="block text-[13px] text-[var(--mut)]">{asked ? `Asked ${asked} to join` : 'Wants to join'}</span>
        </span>
      </div>
      {request.message && <p className="text-[14px] text-[var(--fg)] [overflow-wrap:anywhere]" data-testid="join-request-message">&ldquo;{request.message}&rdquo;</p>}
      {blockedReason && <p className="text-[13px] text-[var(--mut)]" data-testid="join-request-blocked">{blockedReason}</p>}
      {error && <p role="alert" className="text-[14px] text-[var(--danger)]" data-testid="join-request-error">{error}</p>}
      <div className="flex flex-col gap-[8px]">
        <PrimaryButton size="sm" disabled={!!blockedReason || pending} loading={add.isPending} loadingLabel="Adding" onClick={() => { setError(null); add.mutate(); }} testId="join-request-add">
          Add as Manager
        </PrimaryButton>
        <GhostButton size="sm" disabled={pending || !declineGate.ok} aria-describedby={declineGate.ok ? undefined : declineReasonId} loading={decline.isPending} loadingLabel="Declining" onClick={() => { setError(null); decline.mutate(); }} testId="join-request-decline">
          Decline
        </GhostButton>
        <GateReason gate={declineGate} id={declineReasonId} testId="join-request-decline-reason" />
      </div>
    </div>
  );
}
