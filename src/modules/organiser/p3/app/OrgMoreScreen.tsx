import { useState } from 'react';
import { KitLoading } from '../../ui/StateKit';
import { SignOutSheet } from '../../more/SignOutSheet';
import { NO_PAGE_ADD } from '../../shared/teamRules';
import { useSeatKind } from '../../shared/useSeatKind';
import { RequestsError, requestsErrorShown } from '../../team/p3TeamBits';
import { useTeamContext } from '../../team/useTeamContext';
import { graceStatusFrom, onboardingLeft } from '../onboarding/graceModel';
import { R4_EXIT_TO } from '../r4/r4Model';
import { P3_PATHS } from '../shell/paths';
import { useYouGetPaid } from '../shell/youTickets';
import { P3_TICKET_PATHS } from '../tickets/paths';
import { useYouData } from '../you/useYouData';
import { YOU } from '../you/youRows';
import { Li, LoadError, MORE } from './parts';

/** The More tab: this page's screens, then the person's own. Every row opens a screen that exists. */
export function OrgMoreScreen() {
  const ctx = useTeamContext();
  const { organiser, viewerRole } = ctx;
  const seat = useSeatKind(organiser?.id);
  const { requests, status } = useYouData(organiser?.id);
  const paid = useYouGetPaid(seat);
  const [out, setOut] = useState(false);
  const title = <div className="oa-h"><h1>More</h1></div>;
  if (ctx.loading) return <div className="oa"><KitLoading layout="list" onRetry={ctx.retry} testId="oa-more-loading" /></div>;
  if (!organiser && ctx.failed) return <div className="oa" data-testid="oa-more">{title}<LoadError onRetry={ctx.retry} /></div>;
  const asks = requests.data?.length ?? 0;
  const left = onboardingLeft(status.data ? graceStatusFrom(status.data, organiser?.id ?? null) : null);
  return (
    <div className="oa" data-testid="oa-more">
      {title}
      {organiser ? (
        <>
          <small className="oa-lab" data-testid="oa-more-page">{organiser.name.toUpperCase()}</small>
          {requestsErrorShown(requests) && <RequestsError onRetry={() => void requests.refetch()} />}
          <Li to={P3_PATHS.youTeam} hot={asks > 0} title="Team" sub={asks > 0 ? YOU.requestsLabel(asks) : undefined} end={asks > 0 ? 'Answer' : MORE} testId="oa-more-team" />
          <Li to={P3_PATHS.youPage} title="My public page" sub={left > 0 ? YOU.pageRequired(left) : undefined} end={MORE} testId="oa-more-public" />
          {viewerRole === 'owner' && paid.to && <Li to={P3_TICKET_PATHS.getPaid(organiser.id)} title="Get paid" sub="Payouts to your bank" end={MORE} testId="oa-more-paid" />}
          {viewerRole === 'owner' && paid.interim && <p className="oa-note">{paid.interim}</p>}
        </>
      ) : (
        <div data-testid="oa-more-nopage">
          <div className="oa-card"><b className="oa-big">{NO_PAGE_ADD.title}</b><span>{NO_PAGE_ADD.body}</span></div>
          <Li to={P3_PATHS.youAdd} title={NO_PAGE_ADD.action} end={MORE} testId="oa-more-add" />
        </div>
      )}
      <small className="oa-lab">YOU</small>
      <Li to={organiser ? P3_PATHS.youDetailsFor(organiser.id) : P3_PATHS.youDetails} title="My details" end={MORE} testId="oa-more-details" />
      <Li to={P3_PATHS.youAccount} title="Account" sub="Contact, add a page, settings" end={MORE} testId="oa-more-account" />
      <Li to={P3_PATHS.youHelp} title="Help" end={MORE} testId="oa-more-help" />
      <a href={R4_EXIT_TO} className="oa-pill" data-testid="oa-more-site">Go to the public site</a>
      <button type="button" className="oa-pill" onClick={() => setOut(true)} data-testid="oa-more-signout">Sign out</button>
      <SignOutSheet open={out} onClose={() => setOut(false)} />
    </div>
  );
}
