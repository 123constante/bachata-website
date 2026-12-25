import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { useOrgSurface } from '@/modules/organiser/shell/surface';
import { Chip, ErrorState, SkeletonRows } from '@/modules/organiser/ui';
import { lifecycleTag } from '@/modules/organiser/shared/eventState';
import { rememberChoice, useOrganiserChoice } from '@/modules/organiser/switch/useOrganiserChoice';
import { fetchMyRoleIntent, fetchMyRoles, myRoleIntentQueryKey, myRolesQueryKey } from '@/modules/areas/home/rolesApi';
import { AREA_HREF, AREA_NAME } from '@/modules/areas/home/areaStatus';
import { otherPagesOf, roleWordOf, todosOf } from '@/modules/organiser/p3/model/strip';
import { L } from '@/modules/organiser/p3/model/labels';
import { AddProfileCard } from '@/modules/organiser/switch/AddProfileCard';
import { flags } from '@/lib/featureFlags';
import { COMING_SOON_LABEL, COMING_SOON_NAME, comingSoonRolesFor } from '@/components/account/profiles/switchR4Model';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';

/**
 * A row of chips, one per organiser, shown only when there are several (the
 * old /account listed them and let you pick one). Wraps, never scrolls sideways.
 */
export function OrganiserSwitcher({ organisers, selectedId, onChoose }: {
  organisers: HomeOrganiser[];
  selectedId: string | null;
  onChoose: (id: string) => void;
}) {
  if (organisers.length < 2) return null;
  return (
    <div role="group" aria-label="Choose an organiser" className="flex flex-wrap gap-[8px]" data-testid="org-switcher">
      {organisers.map((o) => (
        <Chip key={o.id} selected={o.id === selectedId} onToggle={() => onChoose(o.id)} testId={`org-switch-${o.id}`}>
          <span className="max-w-[14rem] truncate">{o.name}</span>
        </Chip>
      ))}
    </div>
  );
}

/** P3's mark on the page You shows. */
const SHOWING = 'Showing';

/**
 * The teacher, DJ and dancer pages the person holds (my_roles_v1), under the organiser pages. Never badged.
 * Round-4 (flag dashboardSwitchR4): Teacher / DJ are greyed Coming soon chips, shown ONLY when picked at
 * onboarding (switchR4Model, the sheet's one rule), never links; Dancer keeps its link; a held Teacher is a
 * link under flag teacherSwitchLink. Flag off: every held page is a link, as before.
 */
function OtherPages() {
  const r4 = flags.dashboardSwitchR4;
  const uid = useAuth().user?.id;
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles });
  const intent = useQuery({ queryKey: myRoleIntentQueryKey(uid), queryFn: fetchMyRoleIntent, enabled: r4 });
  // Flag teacherSwitchLink: a held Teacher is a live link (loading / failed roles: no rows held, today's list).
  const linkOn = flags.teacherSwitchLink;
  const soon = r4 ? comingSoonRolesFor(intent.data, roles.data, linkOn) : [];
  const held = otherPagesOf(roles.data);
  const links = r4 ? held.filter((r) => (r !== 'teacher' || linkOn) && r !== 'dj') : held;
  if (soon.length === 0 && links.length === 0) return null;
  return (
    <>
      <h3 className="wk-head">{L.strip.otherPages}</h3>
      <div className="nb-chips" data-testid="switch-other-pages">
        {soon.map((role) => (
          <span key={role} aria-disabled="true" data-testid={`switch-soon-${role}`} className="nb-chip wk-sw-soon">
            {COMING_SOON_NAME[role]}
            <small>{COMING_SOON_LABEL}</small>
          </span>
        ))}
        {links.map((role) => (
          <Link key={role} to={AREA_HREF[role]} data-testid={`switch-area-${role}`} className="nb-chip wk-go">
            {AREA_NAME[role]}
          </Link>
        ))}
      </div>
    </>
  );
}

/**
 * /account/o/switch (C35): the login's pages -- name, role, Live when live (D22: the one status mark).
 * Tap = choose, and Home opens on it.
 * Weekly layout (owner 2026-12-23). Same data, rules, words and test ids as before: centred title with the page
 * You shows as the small line, each page is a block (role, Live and Showing in its small line), the other pages
 * are round chips and "Add a page" is the dashed box.
 * No './week.css' import here (css order, see week.css).
 */
export default function SwitchPage() {
  const navigate = useNavigate();
  const { kind, hub, addPage } = useOrgSurface();
  const { user, home, organisers, selected } = useOrganiserChoice();
  const choose = (id: string) => {
    rememberChoice(user?.id, id);
    navigate(`${hub.to}?o=${encodeURIComponent(id)}`);
  };
  const r4 = flags.dashboardSwitchR4;
  const failed = (home.isError || (home.isPending && home.isPaused)) && !home.data;
  return (
    <main className="p3-main" data-testid="org-page-switch">
      <div className="ev2 ev2-look ev2-page evs-page wk wk-team wk-sw">
        <div className="evs-top">
          <Link className="evs-back" to={hub.to} data-testid="org-back">{'\u2039'} {hub.label}</Link>
          <span />
        </div>
        <div className="evs-date">
          <div className="evs-mid">
            <h1 className="evs-l1">Switch page</h1>
            {kind === 'p3' && selected && <div className="evs-l2" data-testid="switch-showing-name">{SHOWING} {selected.name}</div>}
          </div>
        </div>
        <div className="nb-root">
          {home.isPending && !home.isPaused ? (
            <SkeletonRows count={2} label="Loading your pages" testId="switch-loading" />
          ) : failed ? (
            <ErrorState
              title={home.isPaused ? <>You&rsquo;re offline</> : 'Your pages did not load'}
              onRetry={() => void home.refetch()}
              retrying={home.isFetching}
              testId="switch-error"
            />
          ) : (
            <div className="wk-sw-list" data-testid="switch-list">
              {organisers.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => choose(o.id)}
                  aria-current={o.id === selected?.id ? 'true' : undefined}
                  data-testid="switch-row"
                  className="nnt-block wk-block wk-sw-row"
                >
                  <span>
                    <b>{o.name}</b>
                    <small>
                      {roleWordOf(o.role)}
                      {o.lifecycle_status === 'live' && <> &middot; {lifecycleTag('live').label}</>}
                      {/* P3: Switch decides which page You, Team and the page editor show; say which one that is. */}
                      {kind === 'p3' && o.id === selected?.id && <> &middot; <span data-testid="switch-showing">{SHOWING}</span></>}
                    </small>
                  </span>
                  {/* P3: an OTHER organiser page with to-dos carries its count; the open page and a page with none carry nothing. */}
                  {kind === 'p3' && home.data && o.id !== selected?.id && todosOf(home.data, o.id) > 0 && (
                    <span className="wk-sw-todo" data-testid="switch-todo-badge" aria-label={L.strip.pageTodos(todosOf(home.data, o.id))}>
                      {todosOf(home.data, o.id)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
          {kind === 'p3' && <OtherPages />}
          <Link to={addPage} data-testid="switch-add-page" className="nb-add">+ Add a page</Link>
          {/* Round-4 (option B): the Add a profile card leaves this page for the sheet's + Add a profile. Flag off (R1): it stays, last on the page. */}
          {!r4 && kind === 'p3' && <AddProfileCard key={user?.id ?? 'signed-out'} userId={user?.id} organiserPages={organisers.length} addPage={addPage} />}
        </div>
      </div>
    </main>
  );
}
