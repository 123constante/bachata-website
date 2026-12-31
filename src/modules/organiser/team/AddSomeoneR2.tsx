import { useState } from 'react';
import { flags } from '@/lib/featureFlags';
import '@/modules/organiser/p3/r4/team-look.css';
import { Link, useNavigate } from 'react-router-dom';
import { ONE_PERSON_LINK } from '@/modules/organiser/shared/singleUseLink';
import { ADD_ROLE_REASON, TEAM_FULL_REASON, shortName } from '@/modules/organiser/shared/teamModel';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { goDone } from '@/modules/organiser/flows/doneState';
import { useOrgSurface } from '@/modules/organiser/shell/surface';
import { AnnounceRegion, ErrorState, PrimaryButton, SearchField, SkeletonRows } from '@/modules/organiser/ui';
import { Avatar } from '@/modules/organiser/team/Avatar';
import { AddConfirm } from '@/modules/organiser/team/AddConfirm';
import { useAddSomeone } from '@/modules/organiser/team/useAddSomeone';
import { PageNameCaption } from '@/modules/organiser/team/p3TeamBits';

const ADD_R2_COPY = {
  manager: 'Can edit your events and team.',
  door: 'Scans tickets on one night. Access ends at noon the next day.',
} as const;

const chipCls = (on: boolean) => `min-h-[44px] flex-1 rounded-[12px] px-3 text-[16px] font-bold ${on ? 'bg-[var(--fg)] text-[var(--bg)]' : 'bg-[var(--card2)] text-[var(--fg)]'}`;
const bigBtn = 'flex h-[52px] w-full items-center justify-center rounded-[12px] bg-[var(--fg)] text-[16px] font-bold text-[var(--bg)]';

/** Flag organiserTeamR2: one Add screen. Role chips (Manager | Door); Manager = WhatsApp link + search. */
export default function AddSomeoneR2() {
  const { Shell, paths, doneBack, kind } = useOrgSurface();
  const navigate = useNavigate();
  const [role, setRole] = useState<'manager' | 'door'>('manager');
  const [query, setQuery] = useState('');
  const a = useAddSomeone({ query, searching: role === 'manager' });
  const { ctx, organiser, pageName, allowed, full, serverFull, error, linkError, refused, message, confirming, results } = a;
  const namePage = kind === 'p3' && ctx.organisers.length >= 2;
  const confirmAdd = () => a.add((name) => goDone(navigate, { title: 'Added', message: `${shortName(name)} is a Manager${namePage ? ` of ${pageName}` : ''}`, seriesId: null }, doneBack, paths.done));
  const readOnly = (testId: string) => (
    <p className="text-[14px] text-[var(--mut)]" data-testid={testId}>{ADD_ROLE_REASON} <Link to={paths.team} className="inline-flex min-h-[44px] items-center underline">Back to the team</Link></p>
  );

  return (
    <Shell title="Add someone" back={{ to: paths.team, label: 'Team' }} testId="org-page-team-add">
      <div className={flags.organiserLookYou ? 'flex flex-col gap-3 p-3 team-look' : 'flex flex-col gap-3 p-3'}>
        <PageNameCaption name={organiser?.name} show={namePage} />
        <AnnounceRegion message={message} />
        {ctx.loading ? (
          <SkeletonRows count={3} label="Loading" testId="add-loading" />
        ) : ctx.failed ? (
          <ErrorState title="This did not load" onRetry={ctx.retry} testId="add-load-error" />
        ) : !organiser ? (
          <p className="text-[14px] text-[var(--mut)]" data-testid="add-no-page">Choose a page on Team first. <Link to={paths.team} className="underline">Go to Team</Link></p>
        ) : !allowed ? readOnly('add-read-only') : (
          <>
            <div className="flex gap-2" role="radiogroup" aria-label="Role">
              {(['manager', 'door'] as const).map((r) => (
                <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => setRole(r)} className={chipCls(role === r)} data-testid={`role-chip-${r}`}>{r === 'manager' ? 'Manager' : 'Door'}</button>
              ))}
            </div>
            <p className="text-[14px] text-[var(--mut)]" data-testid="add-role-help">{role === 'manager' ? ADD_R2_COPY.manager : ADD_R2_COPY.door}</p>
            {role === 'door' ? (
              <Link to={P3_PATHS.youTeamDoorInvite} className={bigBtn} data-testid="add-choose-night">Choose the night</Link>
            ) : refused ? readOnly('add-refused') : (
              <>
                <PrimaryButton loading={a.minting} loadingLabel="Making link" onClick={a.whatsapp} testId="add-whatsapp">Invite by WhatsApp link</PrimaryButton>
                <button type="button" onClick={a.copy} className="min-h-[44px] text-[15px] font-semibold text-[var(--mut)] underline" data-testid="add-copy-link">Copy link instead</button>
                <p className="text-[14px] text-[var(--mut)]" data-testid="add-one-person">{ONE_PERSON_LINK}</p>
                {linkError && <p role="alert" className="text-[14px] text-[var(--danger)]" data-testid="add-link-error">{linkError}</p>}
                <SearchField value={query} onChange={setQuery} aria-label="Search dancers by name" placeholder="Search by name" testId="add-search" />
                {full && !(serverFull && error) && <p className="text-[14px] text-[var(--mut)]" data-testid="add-full">{TEAM_FULL_REASON}</p>}
                {error && <p role="alert" className="text-[14px] text-[var(--danger)]" data-testid="add-error">{error}</p>}
                {a.searched && (
                  <ul className="flex flex-col" data-testid="add-results" aria-busy={a.fetching}>
                    {a.searchError && (
                      <li role="alert" className="flex items-center gap-3 text-[14px] text-[var(--mut)]" data-testid="add-search-error">
                        <span className="min-w-0 flex-1">{a.searchError}</span>
                        <button type="button" onClick={a.searchAgain} className="min-h-[44px] min-w-[44px] shrink-0 rounded-[12px] bg-[var(--card2)] px-[12px] text-[15px] font-semibold text-[var(--fg)]" data-testid="add-search-retry">Retry</button>
                      </li>
                    )}
                    {results?.map((p) => (
                      <li key={p.profileId}>
                        <button type="button" disabled={full || a.adding} onClick={() => a.confirm({ profileId: p.profileId, name: p.name })} data-testid="add-result" className="flex min-h-[56px] w-full items-center gap-3 px-1 py-2 text-left disabled:opacity-60">
                          <Avatar name={p.name} photoUrl={p.photoUrl} size={40} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] text-[var(--fg)]">{p.name}</span>
                            {p.city && <span className="block truncate text-[13px] text-[var(--mut)]">{p.city}</span>}
                          </span>
                        </button>
                      </li>
                    ))}
                    {results?.length === 0 && <li className="text-[14px] text-[var(--mut)]" data-testid="add-no-results">No one found. Use the invite link above.</li>}
                  </ul>
                )}
                <AddConfirm person={confirming} pageName={organiser.name} pending={a.adding} full={full} onAdd={confirmAdd} onCancel={() => a.confirm(null)} />
              </>
            )}
          </>
        )}
      </div>
    </Shell>
  );
}
