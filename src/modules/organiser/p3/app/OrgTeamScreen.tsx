import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { KitLoading } from '../../ui/StateKit';
import { ROLE_LABEL } from '../../shared/teamModel';
import { YOU } from '../you/youRows';
import { useYouData } from '../you/useYouData';
import { useTeamContext } from '../../team/useTeamContext';
import { fetchTeamR2People, teamR2PeopleKey } from '../r4/r4TeamR2Api';
import { P3_PATHS } from '../shell/paths';
import { Head, Li, LoadError, MORE } from './parts';

interface Row { id: string; name: string; you: boolean; role: string }

/** Who is on the team. Join requests, invites, switches and recent changes stay on today's full team screen. */
export function OrgTeamScreen() {
  const ctx = useTeamContext();
  const org = ctx.organiser?.id;
  const editor = ctx.viewerRole === 'owner' || ctx.viewerRole === 'manager';
  const [params] = useSearchParams();
  // Door helpers come only from this read (owner and managers); without it the seats still show.
  const people = useQuery({ queryKey: teamR2PeopleKey(org), queryFn: () => fetchTeamR2People(org!), enabled: !!org && editor, retry: 1 });
  const { requests } = useYouData(org);
  const answer = params.get('answer');
  if (answer) return <Navigate to={`${P3_PATHS.youTeamAll}?answer=${encodeURIComponent(answer)}`} replace />;

  const head = <Head title="Team" back="More" to={P3_PATHS.you} />;
  if (ctx.loading || (editor && people.isLoading)) return <div className="oa">{head}<KitLoading layout="list" onRetry={ctx.retry} testId="oa-team-loading" /></div>;
  if (ctx.failed) return <div className="oa" data-testid="oa-team">{head}<LoadError onRetry={ctx.retry} /></div>;
  if (!org) return <div className="oa" data-testid="oa-team">{head}<p className="oa-note">{YOU.teamNoPage}</p><Link to={P3_PATHS.youAdd} className="oa-pill">Add a page</Link></div>;
  const rows: Row[] = people.data
    ? people.data.people.filter((p) => !p.doorExpired).map((p) => ({ id: p.userId, name: p.name, you: p.isYou, role: p.role === 'door' ? 'Door' : ROLE_LABEL[p.role] }))
    : ctx.members.map((m) => ({ id: m.userId, name: m.displayName ?? 'No name yet', you: !!m.isSelf, role: ROLE_LABEL[m.role as keyof typeof ROLE_LABEL] ?? '' }));
  const asks = editor ? requests.data?.length ?? 0 : 0;
  return (
    <div className="oa" data-testid="oa-team">
      {head}
      {asks > 0 && <Li hot to={P3_PATHS.youTeamAll} title={YOU.requestsLabel(asks)} end="Answer" testId="oa-team-asks" />}
      {rows.map((r) => <Li key={r.id} to={editor || r.you ? P3_PATHS.youTeamPerson(r.id) : undefined} title={`${r.name}${r.you ? ' (you)' : ''}`} end={r.role} testId="oa-team-row" />)}
      {people.isError && <p className="oa-note" role="alert">Door helpers did not load. <button type="button" className="oa-chip" onClick={() => void people.refetch()}>Try again</button></p>}
      {editor && <Link to={P3_PATHS.youTeamAdd} className="oa-pill" data-testid="oa-team-add">+ Add someone</Link>}
      {editor && <Li to={P3_PATHS.youTeamDoorInvite} title="Door link" end={MORE} testId="oa-team-door" />}
      {ctx.viewerRole === 'owner' && <Li to={P3_PATHS.youHandover} title="Hand the page over" end={MORE} testId="oa-team-handover" />}
      <Li to={P3_PATHS.youAccount} title="Leave this page" end={MORE} testId="oa-team-leave" />
      {editor && <Li to={P3_PATHS.youTeamAll} title="Invites and recent changes" end={MORE} testId="oa-team-all" />}
    </div>
  );
}
