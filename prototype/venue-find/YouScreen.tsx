import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { pageLinkOf, shareText } from '@/modules/organiser/p3/dash/shareLinks';
import { useYouGetPaid } from '@/modules/organiser/p3/shell/youTickets';
import { fetchIncomingAccessRequests, incomingAccessRequestsQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { useSeatKind } from '@/modules/organiser/shared/useSeatKind';
import { NO_PAGE_ADD } from '@/modules/organiser/shared/teamRules';
import { useAuth } from '@/hooks/useAuth';
import { graceStatusFrom, onboardingLeft } from '@/modules/organiser/p3/onboarding/graceModel';
import { fetchOnboardingStatus, onboardingStatusKey } from '@/modules/organiser/p3/onboarding/statusQuery';
import { lifecycleTag } from '@/modules/organiser/shared/eventState';
import { ROLE_LABEL } from '@/modules/organiser/shared/teamModel';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { useTeamContext } from '@/modules/organiser/team/useTeamContext';
import { fetchTeamR2People, teamR2PeopleKey } from '@/modules/organiser/p3/r4/r4TeamR2Api';
import { buildRows, teamHeadCount } from '@/modules/organiser/p3/r4/R4TeamR2';
import { RetryButton, StateCard } from '@/modules/organiser/p3/screens/parts';
import { RequestsError, requestsErrorShown } from '@/modules/organiser/team/p3TeamBits';
import { P3_SURFACE } from '@/modules/organiser/p3/you/surface';
import { YOU, youRows, type YouRow } from '@/modules/organiser/p3/you/youRows';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';
// week.css is not imported here (it is already in the mockup's one css file, after onelook.css). AT BUILD: this screen needs it loaded, after onelook.css.

/** The words this layout adds or shortens; the rows' own words stay in youRows.ts. */
const WORDS = {
  sub: 'Your public page',
  share: 'Share my page',
  getPaid: 'Get paid',
  getPaidSub: 'Stripe pays ticket money into your bank',
  account: 'Account',
  help: 'Help',
  role: 'Your role',
  noPageTitle: 'You',
} as const;

/** One area as a round chip. A row with no link (Team without a page) shows greyed, its reason on a line below. */
function Chip({ r }: { r: YouRow }) {
  if (!r.to) return <span className="nb-chip wk-go wk-mute" aria-disabled="true" data-disabled="true" data-testid={`p3-you-${r.id}`}>{r.label}</span>;
  return (
    <Link to={r.to} className="nb-chip wk-go" data-testid={`p3-you-${r.id}`}>
      {r.label}
      {r.badge !== null && <span className="p3-count p3-count-warn" aria-label={YOU.requestsLabel(r.badge)}>{r.badge}</span>}
    </Link>
  );
}

/** One fact line (small words above, the main words below), as on the event page. With a link it opens that area. */
function Fact({ id, to, label, value, labelId }: { id: string; to: string | null; label: string | null; value: string; labelId?: string }) {
  const body = (
    <>
      <span className="nb-fact-main">
        {label && <span className="nb-fact-l" data-testid={labelId}>{label}</span>}
        <span className="nb-fact-v">{value}</span>
      </span>
      {to && <span className="nb-fact-go" aria-hidden="true">&rsaquo;</span>}
    </>
  );
  return to
    ? <Link to={to} className="nb-fact" data-testid={`p3-you-fact-${id}`}>{body}</Link>
    : <div className="nb-fact" data-testid={`p3-you-fact-${id}`}>{body}</div>;
}

/**
 * P3 You (W4a, mockup A): the shown page as a card, then one row per area (Switch page with 2+
 * pages, Organiser page, Team, Add another page), each pushing its screen; back returns here.
 * Reads the same team, join-request and onboarding-status caches the pushed screens read, so the
 * numbers here and there agree.
 *
 * Weekly layout (owner 2026-12-23): the page's name is the centred title with its status as the
 * pill, the areas are round chips, their facts are lines, "Add another page" is the dashed box
 * and "Share my page" is the bottom bar. The rows, their rules and their links are unchanged.
 */
export function YouScreen() {
  const ctx = useTeamContext();
  const { organiser, organisers } = ctx;
  const seat = useSeatKind(organiser?.id);
  const requests = useQuery({
    queryKey: incomingAccessRequestsQueryKey(organiser?.id),
    queryFn: () => fetchIncomingAccessRequests(organiser!.id),
    enabled: !!organiser,
  });
  // The Team screen's own read and its own counting rule (door helpers included), so the count
  // on the Team line here and the count on the Team screen always agree.
  const people = useQuery({ queryKey: teamR2PeopleKey(organiser?.id), queryFn: () => fetchTeamR2People(organiser!.id), enabled: !!organiser });
  // The Home banner's read and count (one mapping), for the page shown here.
  const { user } = useAuth();
  const status = useQuery({ queryKey: onboardingStatusKey(user?.id), queryFn: fetchOnboardingStatus, enabled: !!user?.id && !!organiser, staleTime: 60_000, retry: false });
  const paid = useYouGetPaid(seat);

  if (ctx.loading) return <StateCard title={YOU.loading} testId="p3-you-loading">This takes a second.</StateCard>;
  if (!organiser && ctx.failed) {
    return (
      <StateCard title={YOU.failed} testId="p3-you-error">
        <p>{YOU.failedBody}</p>
        <RetryButton onClick={ctx.retry} />
      </StateCard>
    );
  }

  const rows = youRows({
    pages: organisers.length,
    // No count while the people read loads or fails: never the old, smaller number.
    teamCount: organiser && !ctx.failed && people.data ? teamHeadCount(buildRows(people.data.people, ctx.viewerRole)) : null,
    requests: requests.data?.length ?? 0,
    requiredLeft: onboardingLeft(status.data ? graceStatusFrom(status.data, organiser?.id ?? null) : null),
    addPage: P3_SURFACE.addPage,
  });
  const row = (id: string) => rows.find((r) => r.id === id) ?? null;
  const [switchRow, pageRow, teamRow, addRow] = [row('switch'), row('page'), row('team'), row('add-page')];
  // The page's lifecycle in the shared words (Live, Draft, Paused...), the one status mark (D22).
  const tag = organiser ? lifecycleTag(organiser.lifecycle_status) : null;
  const share = () => { if (organiser) void shareText(organiser.name, organiser.name, pageLinkOf(window.location.origin, organiser.id)); };

  return (
    <div className="ev2 ev2-look ev2-page evs-page wk wk-tab wk-you" data-testid="p3-you">
      <div className="evs-top">
        <span />
        {tag && <span className="evs-pill" data-pill={tag.tone === 'draft' ? 'draft' : undefined} data-tone={tag.tone === 'live' || tag.tone === 'draft' ? undefined : 'grey'} data-testid="p3-you-page-status">{tag.label}</span>}
      </div>
      <div className="evs-date">
        <div className="evs-mid">
          <h1 className="evs-l1" data-testid={organiser ? 'p3-you-page-name' : undefined}>{organiser ? organiser.name : WORDS.noPageTitle}</h1>
          {organiser && <div className="evs-l2">{WORDS.sub}</div>}
        </div>
      </div>
      <div className="nb-root">
        {!organiser && (
          <div className="wk-sec" data-testid="p3-you-no-page">
            <p className="nb-why wk-say"><b>{NO_PAGE_ADD.title}</b><br />{NO_PAGE_ADD.body}</p>
            <Link to={P3_SURFACE.addPage} className="nb-add wk-go" data-testid="p3-you-add-page-link">+ {NO_PAGE_ADD.action}</Link>
          </div>
        )}
        {requestsErrorShown(requests) && <RequestsError onRetry={() => void requests.refetch()} />}
        <nav className="nb-chips" aria-label="Your page" data-testid="p3-you-rows">
          {pageRow && <Chip r={pageRow} />}
          {teamRow && <Chip r={teamRow} />}
          {paid.to && <Link to={paid.to} className="nb-chip wk-go" data-testid="tix-you-getpaid">{WORDS.getPaid}</Link>}
          <Link to={P3_PATHS.youAccount} className="nb-chip wk-go" data-testid="p3-you-account">{WORDS.account}</Link>
          <Link to={P3_PATHS.youHelp} className="nb-chip wk-go" data-testid="p3-you-help">{WORDS.help}</Link>
          {switchRow && <Chip r={switchRow} />}
        </nav>
        {teamRow && !teamRow.to && teamRow.reason && <p className="nb-why wk-say" data-testid="p3-you-team-why">{teamRow.reason}</p>}
        {paid.interim && <p className="nb-why wk-say" data-testid="you-tickets-interim">{paid.interim}</p>}
        <div className="nb-facts" data-testid="p3-you-facts">
          {paid.to && <Fact id="getpaid" to={paid.to} label={paid.tag} value={WORDS.getPaidSub} labelId="tix-you-getpaid-tag" />}
          {pageRow && <Fact id="page" to={pageRow.to} label={pageRow.sub} value={pageRow.label} />}
          {teamRow?.to && <Fact id="team" to={teamRow.to} label={teamRow.sub} value={teamRow.label} />}
          {switchRow && <Fact id="switch" to={switchRow.to} label={switchRow.sub} value={switchRow.label} />}
          {organiser && <Fact id="role" to={null} label={WORDS.role} value={ROLE_LABEL[organiser.role]} />}
        </div>
        {addRow?.to && <Link to={addRow.to} className="nb-add wk-go" data-testid="p3-you-add-page">+ {addRow.label}</Link>}
      </div>
      {organiser && (
        <div className="evs-foot">
          <div className="evs-btns wk-one">
            <button type="button" className="evs-btn evs-share" onClick={share} data-testid="p3-you-share">{WORDS.share}</button>
          </div>
        </div>
      )}
    </div>
  );
}
