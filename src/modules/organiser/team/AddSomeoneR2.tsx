import { useRef, useState } from 'react';
import { flags } from '@/lib/featureFlags';
import '@/modules/organiser/p3/r4/team-look.css';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ORGANISER_HOME_KEY } from '@/modules/organiser/shared/selfServeApi';
import { TEAM_COPY, selfServeErrorCode, teamErrorMessage } from '@/modules/organiser/shared/selfServeErrors';
import { ONE_PERSON_LINK } from '@/modules/organiser/shared/singleUseLink';
import { SAVE_TIMEOUT_MS, withTimeout } from '@/modules/organiser/shared/venueAdd';
import { invalidateTeam } from '@/modules/organiser/shared/teamCache';
import { addTeamMemberByProfile, searchTeamPeople } from '@/modules/organiser/shared/teamRpcApi';
import { ADD_ROLE_REASON, TEAM_FULL_REASON, shortName, teamIsFull } from '@/modules/organiser/shared/teamModel';
import { SEARCH_LIMIT, parsePeople, searchTerm } from '@/modules/organiser/edit-in-place/teamPickerModel';
import { inviteLink } from '@/modules/organiser/p3/r4/r4TeamR2Api';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { goDone } from '@/modules/organiser/flows/doneState';
import { useOrgSurface } from '@/modules/organiser/shell/surface';
import { AnnounceRegion, ErrorState, PrimaryButton, SearchField, SkeletonRows, useAnnounce, useDebounced } from '@/modules/organiser/ui';
import { Avatar } from '@/modules/organiser/team/Avatar';
import { AddConfirm } from '@/modules/organiser/team/AddConfirm';
import { addErrorMessage } from '@/modules/organiser/team/teamErrors';
import { useTeamContext } from '@/modules/organiser/team/useTeamContext';
import { PageNameCaption } from '@/modules/organiser/team/p3TeamBits';
// The Weekly frame's own css. week.css is NOT imported here: TeamFlow imports this file statically, and the
// one built css file must keep week.css after onelook.css (AT BUILD: load week.css on this screen, after it).
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';

const ADD_R2_COPY = {
  manager: 'Can edit your events and team.',
  door: 'Scans tickets on one night. Access ends at noon the next day.',
  tooMany: 'You have 10 links waiting. Wait until someone uses one or one expires.',
  linkFail: 'Could not make a link. Try again.',
} as const;

/** The invite-link failure as one plain line; null = the server refused this person (non-owner). */
function linkErrorLine(err: unknown): string | null {
  const msg = String((err as { message?: unknown } | null)?.message ?? err ?? '').toLowerCase();
  if (msg.includes('too_many_open_links')) return ADD_R2_COPY.tooMany;
  if (/not_owner|not_authori|forbidden|permission|owner_only/.test(msg)) return null;
  return ADD_R2_COPY.linkFail;
}

const chipCls = (on: boolean) => `min-h-[44px] flex-1 rounded-[12px] px-3 text-[16px] font-bold ${on ? 'bg-[var(--fg)] text-[var(--bg)]' : 'bg-[var(--card2)] text-[var(--fg)]'}`;
const bigBtn = 'flex h-[52px] w-full items-center justify-center rounded-[12px] bg-[var(--fg)] text-[16px] font-bold text-[var(--bg)]';

/** Flag organiserTeamR2: one Add screen. Role chips (Manager | Door); Manager = WhatsApp link + search. */
export default function AddSomeoneR2() {
  const ctx = useTeamContext();
  const { Shell, paths, doneBack, kind } = useOrgSurface();
  const { organiser, members, viewerRole } = ctx;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [role, setRole] = useState<'manager' | 'door'>('manager');
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const [confirming, setConfirming] = useState<{ profileId: string; name: string } | null>(null);
  const [serverFull, setServerFull] = useState(false);
  const [message, announce] = useAnnounce();

  const term = searchTerm(useDebounced(query));
  const namePage = kind === 'p3' && ctx.organisers.length >= 2;
  const pageName = organiser?.name ?? '';
  const full = teamIsFull(members.length, serverFull);
  const allowed = viewerRole === 'owner' || viewerRole === 'manager';
  const memberIds = new Set(members.flatMap((m) => (m.profileId ? [m.userId, m.profileId] : [m.userId])));

  const search = useQuery({
    queryKey: ['organiser-team-search', organiser?.id, term],
    queryFn: async () => parsePeople(await searchTeamPeople(organiser!.id, term!, SEARCH_LIMIT)),
    enabled: !!organiser && allowed && role === 'manager' && !!term,
  });
  const add = useMutation({
    mutationFn: (p: { profileId: string; name: string }) => addTeamMemberByProfile(organiser!.id, p.profileId, 'manager', null),
    onSuccess: () => {
      invalidateTeam(queryClient, organiser!.id);
      void queryClient.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    },
    onError: (err) => {
      if (selfServeErrorCode(err) === 'team_full') setServerFull(true);
      setConfirming(null);
      setError(addErrorMessage(err, 'wall'));
    },
  });
  // A link works for one person, so every share or copy makes its own. Offline it fails at once, never parked.
  // The ref, not isPending, stops a double tap: isPending turns true a tick after the tap.
  const minting = useRef(false);
  // Only "Link copied" times out. A "Copy this link" line stays until the next copy that works.
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>();
  const mint = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const { token } = await withTimeout(inviteLink(organiser!.id, 'manager'), SAVE_TIMEOUT_MS);
      void invalidateTeam(queryClient, organiser!.id); // the Team list is cached: it must show the new link
      return `${window.location.origin}/invite/${token}`;
    },
    onError: (e) => { const line = linkErrorLine(e); if (line === null) setRefused(true); else setLinkError(line); },
    onSettled: () => { minting.current = false; },
  });
  const whatsapp = () => {
    if (minting.current) return;
    minting.current = true;
    setLinkError(null);
    const wa = (u: string) => `https://wa.me/?text=${encodeURIComponent(`Join me on ${pageName} on Bachata Calendar: ${u}`)}`;
    // Open the tab inside the tap: phone browsers block a window opened after an await.
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    mint.mutate(undefined, {
      onSuccess: (u) => { if (tab) tab.location.href = wa(u); else window.location.href = wa(u); },
      onError: () => tab?.close(),
    });
  };
  const copy = () => {
    if (minting.current) return; // a double tap must not use up two links
    minting.current = true;
    setLinkError(null);
    mint.mutate(undefined, {
      onSuccess: async (u) => {
        let copied = true;
        try { await navigator.clipboard.writeText(u); } catch { copied = false; }
        clearTimeout(copiedTimer.current);
        announce(copied ? 'Link copied' : `Copy this link: ${u}`);
        if (copied) copiedTimer.current = setTimeout(() => announce(''), 3000);
      },
    });
  };

  const results = (search.data ?? []).filter((p) => !memberIds.has(p.profileId));
  const confirmAdd = () => {
    if (!confirming || full || add.isPending) return;
    add.mutate(confirming, { onSuccess: (_r, p) => goDone(navigate, { title: 'Added', message: `${shortName(p.name)} is a Manager${namePage ? ` of ${pageName}` : ''}`, seriesId: null }, doneBack, paths.done) });
  };
  const capped = (e: unknown) => teamErrorMessage(e) === TEAM_COPY.lookup_cap;
  const readOnly = (testId: string) => (
    <p className="text-[14px] text-[var(--mut)]" data-testid={testId}>{ADD_ROLE_REASON} <Link to={paths.team} className="inline-flex min-h-[44px] items-center underline">Back to the team</Link></p>
  );

  // The old surface (/account/o) keeps the old screen, unchanged.
  if (kind !== 'p3') return (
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
                <PrimaryButton loading={mint.isPending} loadingLabel="Making link" onClick={whatsapp} testId="add-whatsapp">Invite by WhatsApp link</PrimaryButton>
                <button type="button" onClick={copy} className="min-h-[44px] text-[15px] font-semibold text-[var(--mut)] underline" data-testid="add-copy-link">Copy link instead</button>
                <p className="text-[14px] text-[var(--mut)]" data-testid="add-one-person">{ONE_PERSON_LINK}</p>
                {linkError && <p role="alert" className="text-[14px] text-[var(--danger)]" data-testid="add-link-error">{linkError}</p>}
                <SearchField value={query} onChange={setQuery} aria-label="Search dancers by name" placeholder="Search by name" testId="add-search" />
                {full && !(serverFull && error) && <p className="text-[14px] text-[var(--mut)]" data-testid="add-full">{TEAM_FULL_REASON}</p>}
                {error && <p role="alert" className="text-[14px] text-[var(--danger)]" data-testid="add-error">{error}</p>}
                {term && (
                  <ul className="flex flex-col" data-testid="add-results" aria-busy={search.isFetching}>
                    {search.isError && (
                      <li role="alert" className="flex items-center gap-3 text-[14px] text-[var(--mut)]" data-testid="add-search-error">
                        <span className="min-w-0 flex-1">{capped(search.error) ? TEAM_COPY.lookup_cap : 'We could not search just now.'}</span>
                        <button type="button" onClick={() => void search.refetch()} className="min-h-[44px] min-w-[44px] shrink-0 rounded-[12px] bg-[var(--card2)] px-[12px] text-[15px] font-semibold text-[var(--fg)]" data-testid="add-search-retry">Retry</button>
                      </li>
                    )}
                    {results.map((p) => (
                      <li key={p.profileId}>
                        <button type="button" disabled={full || add.isPending} onClick={() => { if (!serverFull) setError(null); setConfirming({ profileId: p.profileId, name: p.name }); }} data-testid="add-result" className="flex min-h-[56px] w-full items-center gap-3 px-1 py-2 text-left disabled:opacity-60">
                          <Avatar name={p.name} photoUrl={p.photoUrl} size={40} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] text-[var(--fg)]">{p.name}</span>
                            {p.city && <span className="block truncate text-[13px] text-[var(--mut)]">{p.city}</span>}
                          </span>
                        </button>
                      </li>
                    ))}
                    {search.data && results.length === 0 && <li className="text-[14px] text-[var(--mut)]" data-testid="add-no-results">No one found. Use the invite link above.</li>}
                  </ul>
                )}
                <AddConfirm person={confirming} pageName={organiser.name} pending={add.isPending} full={full} onAdd={confirmAdd} onCancel={() => setConfirming(null)} />
              </>
            )}
          </>
        )}
      </div>
    </Shell>
  );

  // Weekly layout (owner 2026-12-23): centred title with the page name as the small line, the role as two round
  // chips (dark = picked), the search box, found people as blocks, and the two link buttons in the bottom bar.
  const backWord = (testId: string, line: string, word: string) => (
    <p className="nb-why wk-say" data-testid={testId}>{line} <Link to={paths.team} className="wk-door-word">{word}</Link></p>
  );
  const ready = !ctx.loading && !ctx.failed && !!organiser && allowed;
  const asManager = ready && role === 'manager' && !refused;
  return (
    <main className="p3-main" data-testid="org-page-team-add">
      <div className="ev2 ev2-look ev2-page evs-page wk wk-team">
        <div className="evs-top">
          <Link className="evs-back" to={paths.team} data-testid="p3-edit-back">{'\u2039'} Team</Link>
          <span />
        </div>
        <div className="evs-date">
          <div className="evs-mid">
            <h1 className="evs-l1">Add someone</h1>
            {pageName && <div className="evs-l2" data-testid="p3-team-page-name">{pageName}</div>}
          </div>
        </div>
        <div className="nb-root">
          <AnnounceRegion message={message} />
          {ctx.loading ? (
            <SkeletonRows count={3} label="Loading" testId="add-loading" />
          ) : ctx.failed ? (
            <ErrorState title="This did not load" onRetry={ctx.retry} testId="add-load-error" />
          ) : !organiser ? backWord('add-no-page', 'Choose a page on Team first.', 'Go to Team')
            : !allowed ? backWord('add-read-only', ADD_ROLE_REASON, 'Back to the team') : (
              <>
                <div className="nb-chips" role="radiogroup" aria-label="Role">
                  {(['manager', 'door'] as const).map((r) => (
                    <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => setRole(r)} className="nb-chip" data-testid={`role-chip-${r}`}>{r === 'manager' ? 'Manager' : 'Door'}</button>
                  ))}
                </div>
                <p className="nb-why wk-say" data-testid="add-role-help">{role === 'manager' ? ADD_R2_COPY.manager : ADD_R2_COPY.door}</p>
                {role === 'door' ? null : refused ? backWord('add-refused', ADD_ROLE_REASON, 'Back to the team') : (
                  <>
                    {/* the same words the screen reader hears, shown: live says "Link copied" out loud only */}
                    {message && <p className="nb-why wk-say wk-ta-said" aria-hidden="true" data-testid="add-said">{message}</p>}
                    {linkError && <p role="alert" className="nb-why wk-say wk-problem" data-testid="add-link-error">{linkError}</p>}
                    <label className="wk-ta-field">
                      <span>Search by name</span>
                      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search dancers by name" enterKeyHint="search" autoComplete="off" data-testid="add-search" />
                    </label>
                    {full && !(serverFull && error) && <p className="nb-why wk-say" data-testid="add-full">{TEAM_FULL_REASON}</p>}
                    {error && <p role="alert" className="nb-why wk-say wk-problem" data-testid="add-error">{error}</p>}
                    {term && (
                      <ul className="wk-ta-list" data-testid="add-results" aria-busy={search.isFetching}>
                        {search.isError && (
                          <li role="alert" className="nb-why wk-say" data-testid="add-search-error">
                            {capped(search.error) ? TEAM_COPY.lookup_cap : 'We could not search just now.'}{' '}
                            <button type="button" onClick={() => void search.refetch()} className="wk-door-word" data-testid="add-search-retry">Retry</button>
                          </li>
                        )}
                        {results.map((p) => (
                          <li key={p.profileId}>
                            <button type="button" disabled={full || add.isPending} onClick={() => { if (!serverFull) setError(null); setConfirming({ profileId: p.profileId, name: p.name }); }} data-testid="add-result" className="nnt-block wk-block wk-ta-row">
                              <Avatar name={p.name} photoUrl={p.photoUrl} size={40} />
                              <span>
                                <b>{p.name}</b>
                                {p.city && <small>{p.city}</small>}
                              </span>
                            </button>
                          </li>
                        ))}
                        {search.data && results.length === 0 && <li className="nb-why wk-say" data-testid="add-no-results">No one found. Use the invite link below.</li>}
                      </ul>
                    )}
                    <AddConfirm person={confirming} pageName={organiser.name} pending={add.isPending} full={full} onAdd={confirmAdd} onCancel={() => setConfirming(null)} />
                  </>
                )}
              </>
            )}
        </div>
        {ready && role === 'door' && (
          <div className="evs-foot">
            <div className="evs-btns wk-one">
              <Link to={P3_PATHS.youTeamDoorInvite} className="evs-btn evs-share" data-testid="add-choose-night">Choose the night</Link>
            </div>
          </div>
        )}
        {asManager && (
          <div className="evs-foot">
            <p className="nb-why wk-say" data-testid="add-one-person">{ONE_PERSON_LINK}</p>
            <div className="evs-btns">
              <button type="button" className="evs-btn evs-see" onClick={copy} data-testid="add-copy-link">Copy link instead</button>
              <button type="button" className="evs-btn evs-share" onClick={whatsapp} disabled={mint.isPending} aria-busy={mint.isPending} data-testid="add-whatsapp">{mint.isPending ? 'Making link' : 'Invite by WhatsApp link'}</button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
