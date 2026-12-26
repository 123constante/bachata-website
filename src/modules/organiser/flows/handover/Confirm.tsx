import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ORGANISER_HOME_KEY } from '@/modules/organiser/shared/selfServeApi';
import { handOverWarning } from '@/modules/organiser/shared/copy';
import { transferErrorMessage } from '@/modules/organiser/team/teamErrors';
import { invalidateTeam } from '@/modules/organiser/shared/teamCache';
import { transferOwnership } from '@/modules/organiser/shared/teamRpcApi';
import { canReceiveOwnership, firstName, memberLabel, memberShortName } from '@/modules/organiser/shared/teamModel';
import { useOrgSurface } from '@/modules/organiser/shell/surface';
import { ErrorState, SkeletonRows } from '@/modules/organiser/ui';
import { Avatar } from '@/modules/organiser/team/Avatar';
import { useTeamContext } from '@/modules/organiser/team/useTeamContext';
import { goDone } from '@/modules/organiser/flows/doneState';
import { MESSAGE_US, NO_PAGE, canHandOver } from '@/modules/organiser/shared/teamRules';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';

/**
 * C31 /handover/:userId (user_id, what organiser_transfer_ownership_v1 takes): the costly action, so the
 * ONE warning sentence (D14, D40), then "Hand over" = ONE transfer call, then Done (C32, no Undo: only the
 * new owner can hand it back).
 * Weekly layout (owner 2026-12-23). Same data, rules, words and test ids as before: centred title with the page
 * name as the small line, the person is a block, the warning sentence sits under it, and "Keep it" (white) and
 * "Hand over" (dark) sit in the bottom bar. The refused reason is the same text GateReason shows.
 * No './week.css' import here: flows/handover/index.tsx imports this file statically (css order, see week.css).
 */
export default function Confirm() {
  const { userId = '' } = useParams();
  const { organiser, members, viewerRole, loading, failed, retry } = useTeamContext();
  const navigate = useNavigate();
  const { paths, doneBack } = useOrgSurface();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const member = members.find((m) => m.userId === userId) ?? null;
  const gate = canHandOver(viewerRole, members);

  const hand = useMutation({
    mutationFn: () => transferOwnership(organiser!.id, userId),
    onSuccess: () => {
      invalidateTeam(queryClient, organiser!.id);
      void queryClient.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    },
    onError: (e) => setError(transferErrorMessage(e, firstName(memberLabel(member!)))),
  });
  // mutate()'s own callback: TanStack drops it once this screen unmounts, so a late answer stays put.
  const handedOver = () => goDone(navigate, {
    title: 'Handed over',
    message: `${memberShortName(member!)} is the Owner - you are a Manager. Only ${firstName(memberLabel(member!))} can hand it back.`,
    seriesId: null,
  }, doneBack, paths.done);

  const canAsk = !loading && !failed && !!organiser && viewerRole === 'owner' && !!member && canReceiveOwnership(member);

  return (
    <main className="p3-main" data-testid="org-page-handover-confirm">
      <div className="ev2 ev2-look ev2-page evs-page wk wk-team wk-ho">
        <div className="evs-top">
          <Link className="evs-back" to={paths.handover} data-testid="p3-edit-back">{'\u2039'} Back</Link>
          <span />
        </div>
        <div className="evs-date">
          <div className="evs-mid">
            <h1 className="evs-l1">Hand over</h1>
            {organiser && <div className="evs-l2" data-testid="handover-page-name">{organiser.name}</div>}
          </div>
        </div>
        <div className="nb-root">
          {loading ? (
            <SkeletonRows count={2} label="Loading" testId="handover-loading" />
          ) : failed ? (
            <ErrorState title="This did not load" onRetry={retry} testId="handover-load-error" />
          ) : !organiser ? (
            <p className="nb-why wk-say" data-testid="handover-owner-only">{NO_PAGE.title}</p>
          ) : viewerRole !== 'owner' ? (
            gate.ok || !gate.reason ? null : (
              <p id="handover-owner-only" className="nb-why wk-say" data-testid="handover-owner-only">
                {gate.reason}
                {gate.messageUs && <>{' '}<Link to={paths.help} className="wk-door-word">{MESSAGE_US}</Link></>}
              </p>
            )
          ) : !member || !canReceiveOwnership(member) ? (
            <p className="nb-why wk-say" data-testid="handover-missing">They cannot take over right now. <Link to={paths.handover} className="wk-door-word">Choose someone else</Link></p>
          ) : (
            <>
              <div className="nnt-block wk-block wk-ta-row" data-testid="handover-person">
                <Avatar name={memberLabel(member)} photoUrl={member.photoUrl} size={48} />
                <span><b>{memberShortName(member)}</b></span>
              </div>
              <p className="nb-why wk-say wk-ho-warn" data-testid="handover-warning">{handOverWarning(organiser.name, memberShortName(member))}</p>
              {error && <p role="alert" className="nb-why wk-say wk-problem" data-testid="handover-error">{error}</p>}
            </>
          )}
        </div>
        {canAsk && (
          <div className="evs-foot">
            <div className="evs-btns">
              <button type="button" className="evs-btn evs-see" disabled={hand.isPending} onClick={() => navigate(paths.handover, { replace: true })} data-testid="handover-keep">Keep it</button>
              <button type="button" className="evs-btn evs-share" disabled={hand.isPending} aria-busy={hand.isPending} onClick={() => { setError(null); hand.mutate(undefined, { onSuccess: handedOver }); }} data-testid="handover-send">{hand.isPending ? 'Handing over' : 'Hand over'}</button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
