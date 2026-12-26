import { Link } from 'react-router-dom';
import { canReceiveOwnership, memberLabel } from '@/modules/organiser/shared/teamModel';
import { useOrgSurface } from '@/modules/organiser/shell/surface';
import { ErrorState, SkeletonRows } from '@/modules/organiser/ui';
import { Avatar } from '@/modules/organiser/team/Avatar';
import { useTeamContext } from '@/modules/organiser/team/useTeamContext';
import { MESSAGE_US, NO_PAGE, canHandOver } from '@/modules/organiser/shared/teamRules';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';

/**
 * C30 /handover: hand the page over to whom. Only members the server can hand to (a confirmed email).
 * Weekly layout (owner 2026-12-23). Same data, rules, words and test ids as before: centred title with the page
 * name as the small line, each person who can take over is a block, and "Add someone" sits in the bottom bar
 * when no one can take over yet. The refused reason is the same text GateReason shows.
 * No './week.css' import here: flows/handover/index.tsx imports this file statically (css order, see week.css).
 */
export default function ToWhom() {
  const { organiser, members, viewerRole, loading, failed, retry } = useTeamContext();
  const { paths, handoverBack } = useOrgSurface();
  const options = members.filter(canReceiveOwnership);
  const gate = canHandOver(viewerRole, members);
  const isOwner = !loading && !failed && !!organiser && viewerRole === 'owner';
  return (
    <main className="p3-main" data-testid="org-page-handover">
      <div className="ev2 ev2-look ev2-page evs-page wk wk-team wk-ho">
        <div className="evs-top">
          <Link className="evs-back" to={handoverBack.to} data-testid="p3-edit-back">{'\u2039'} {handoverBack.label}</Link>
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
            <SkeletonRows count={3} label="Loading your team" testId="handover-loading" />
          ) : failed ? (
            <ErrorState title="Your team did not load" onRetry={retry} testId="handover-load-error" />
          ) : !organiser ? (
            <p className="nb-why wk-say" data-testid="handover-owner-only">{NO_PAGE.title}</p>
          ) : viewerRole !== 'owner' ? (
            gate.ok || !gate.reason ? null : (
              <p id="handover-owner-only" className="nb-why wk-say" data-testid="handover-owner-only">
                {gate.reason}
                {gate.messageUs && <>{' '}<Link to={paths.help} className="wk-door-word">{MESSAGE_US}</Link></>}
              </p>
            )
          ) : options.length === 0 ? (
            <div className="wk-ho-none" data-testid="handover-empty">
              <h3 className="wk-head">No one can take over yet</h3>
              <p className="nb-why">Add a Manager with a confirmed email first, then hand the page over to them.</p>
            </div>
          ) : (
            <>
              <h3 className="wk-head">Hand {organiser.name} over to:</h3>
              <ul className="wk-ta-list" data-testid="handover-list">
                {options.map((m) => (
                  <li key={m.userId}>
                    <Link to={paths.handoverTo(m.userId)} data-testid="handover-option" className="nnt-block wk-block wk-ta-row">
                      <Avatar name={memberLabel(m)} photoUrl={m.photoUrl} size={40} />
                      <span><b>{memberLabel(m)}</b></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        {isOwner && options.length === 0 && (
          <div className="evs-foot">
            <div className="evs-btns wk-one">
              <Link to={paths.teamAdd} className="evs-btn evs-share" data-testid="handover-add">Add someone</Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
