import { type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Link } from 'react-router-dom';
import { useOrgSurface } from '@/modules/organiser/shell/surface';
import { EmptyState, ErrorState, SkeletonRows, initials } from '@/modules/organiser/ui';
import { lifecycleTag } from '@/modules/organiser/shared/eventState';
import { PROFILE_WIZARD_PATH, requiredLeftText, useProfileProgress } from '@/modules/organiser/shared/profileProgress';
import type { ProfileEntity } from '@/modules/organiser/page/profileForm';
import { useOwnPage } from '@/modules/organiser/page/useOwnPage';
import { NO_PAGE_ADD } from '@/modules/organiser/shared/teamRules';
import { graceStatusFrom, onboardingLeft, toFinish } from '@/modules/organiser/p3/onboarding/graceModel';
import { fetchOnboardingStatus, onboardingStatusKey } from '@/modules/organiser/p3/onboarding/statusQuery';
import { p3StartReview } from '@/modules/organiser/p3/shell/paths';
import { pageLinkOf, shareText } from '@/modules/organiser/p3/dash/shareLinks';
import { FIELD_KEYS } from '@/modules/organiser/edit-in-place/fieldRules';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';

/**
 * C15: while something is left, ONE line (no second checklist here). R1: my_profile_progress_v1's
 * required_left (the ring and the go-live lock), opening the wizard. P3: onboarding's things left,
 * the same count and words as Home's banner and the You row, opening onboarding's Review.
 * Weekly layout (owner 2026-12-23): the line is a round chip that is a link.
 */
export function RequiredLine({ organiserId }: { organiserId: string }) {
  return useOrgSurface().kind === 'p3' ? <P3RequiredLine organiserId={organiserId} /> : <R1RequiredLine organiserId={organiserId} />;
}

const LINE = 'nb-chip wk-go wk-pg-need';

/** P3: the count Home's banner and the You row show (graceModel, one read), opening onboarding's Review. */
function P3RequiredLine({ organiserId }: { organiserId: string }) {
  const { user } = useAuth();
  const status = useQuery({ queryKey: onboardingStatusKey(user?.id), queryFn: fetchOnboardingStatus, enabled: !!user?.id, staleTime: 60_000, retry: false });
  const left = onboardingLeft(status.data ? graceStatusFrom(status.data, organiserId) : null);
  if (left <= 0) return null;
  return (
    <div className="nb-chips">
      <Link to={p3StartReview(organiserId)} data-testid="page-required-line" className={LINE}>{toFinish(left)}</Link>
    </div>
  );
}

function R1RequiredLine({ organiserId }: { organiserId: string }) {
  const progress = useProfileProgress(organiserId);
  const left = progress.data?.requiredLeft ?? 0;
  if (left <= 0) return null;
  return (
    <div className="nb-chips">
      <Link to={PROFILE_WIZARD_PATH} data-testid="page-required-line" className={LINE}>Required to publish: {requiredLeftText(left)}</Link>
    </div>
  );
}

/**
 * /account/o/page (C27, tap-to-edit), and P3's /you/page. The public organiser page's facts
 * (photo, name, city, about, links, contact, team), each opening the EXISTING
 * edit-in-place sheet; the layer's ONE Save stays disabled until a value
 * differs and an untouched save sends nothing. A save lands on Done "Saved"
 * (C28b, D29). No review card and no status copy: a Live pill is the only
 * status mark (D22).
 *
 * Weekly layout (owner 2026-12-23). Same slots, links and test ids as before: the page name is
 * the centred title with "Organiser page" as the small line; the photo carries its pencil; name,
 * city, year started, category and about are round chips (the whole chip opens the sheet); the
 * about text is a note; links and contact are blocks; Team is a round chip. A live page gets the
 * sticky "Share my page" button (the same share as the You screen), hidden while there are
 * unsaved changes so the layer's Save bar is the only bar.
 * No './week.css' import here (css order, see week.css).
 */
export default function PageScreen() {
  const { home, selected, entity, bridge, layer } = useOwnPage();
  const { kind, paths, hub, addPage } = useOrgSurface();
  // P3: Team is the ONE Team link below the facts; R1 also keeps its Team card.
  const p3 = kind === 'p3';
  const live = selected?.lifecycle_status === 'live';

  // The stored row with any unsaved draft laid over it (the layer's overlay).
  const row = (entity.data ?? null) as ProfileEntity | null;
  const name = bridge?.overlay.name ?? row?.name ?? '';
  const avatar = (bridge?.overlay.avatar_url !== undefined ? bridge.overlay.avatar_url : row?.avatar_url) ?? null;
  const bio = ((bridge?.overlay.bio !== undefined ? bridge.overlay.bio : row?.bio) ?? '').trim();
  const unsaved = !!bridge && FIELD_KEYS.some((f) => bridge.mark(f) !== undefined);

  let body: ReactNode;
  if (home.isPending || (selected && entity.isPending)) body = <SkeletonRows count={4} label="Loading your page" testId="page-loading" />;
  else if ((home.isError && !home.data) || entity.isError) {
    body = <ErrorState title="Your page did not load" onRetry={() => void (entity.isError ? entity.refetch() : home.refetch())} retrying={home.isFetching || entity.isFetching} testId="page-load-error" />;
  } else if (!selected) {
    // P3: the You tab's 0-page copy, pointing at P3 Add a page (find, claim, ask to join). R1 Home has the add.
    body = kind === 'p3'
      ? <EmptyState title={NO_PAGE_ADD.title} body={NO_PAGE_ADD.body} action={<Link to={addPage} className="inline-flex min-h-[44px] items-center font-semibold underline" data-testid="page-add-page-link">{NO_PAGE_ADD.action}</Link>} testId="page-no-organiser" />
      : <EmptyState title="You don&rsquo;t run a page yet" body={`Add a page from ${hub.label}, then edit it here.`} testId="page-no-organiser" />;
  } else if (!entity.data) {
    body = <EmptyState title="This page is not available" body={`You may no longer help run it. Pick another page from ${hub.label}.`} testId="page-missing" />;
  } else {
    body = (
      <div data-testid="page-rows">
        <RequiredLine organiserId={selected.id} />
        {/* "Complete your page" (the same card and one-tap Save as the public page). Only for a
            live page: a page that is not public has no card (brief rule 5). */}
        {bridge && live && <div className="pd-light wk-pg-done" data-testid="page-complete-card">{bridge.slot('card')}</div>}
        {bridge ? (
          <div data-testid="page-facts">
            <div className="wk-pg-face" data-testid="page-photo">
              {avatar ? <img src={avatar} alt={name} loading="eager" /> : <span aria-hidden="true" className="wk-pg-ini">{initials(name || '?')}</span>}
              {bridge.slot('photo')}
            </div>
            <div className="wk-pg-chips">
              <span className="wk-pg-chip">Name{bridge.slot('name')}</span>
              {bridge.slot('meta')}
              <span className="wk-pg-chip">About{bridge.slot('about')}</span>
            </div>
            <div className="nb-why wk-say wk-pg-about" data-testid="page-about">
              {bio ? <p>{bio}</p> : bridge.slot('about-empty')}
            </div>
            <div className="nnt-block wk-block wk-pg-card">{bridge.slot('links')}</div>
            <div className="nnt-block wk-block wk-pg-card">{bridge.slot('contact')}</div>
            {!p3 && bridge.slot('team')}
          </div>
        ) : (
          <SkeletonRows count={4} label="Loading your page" testId="page-loading" />
        )}
        <div className="nb-chips wk-pg-more">
          <Link to={paths.team} className="nb-chip wk-go" data-testid="page-team-link">Team</Link>
        </div>
      </div>
    );
  }

  const share = () => { if (selected) void shareText(selected.name, selected.name, pageLinkOf(window.location.origin, selected.id)); };

  return (
    <main className="p3-main" data-testid="org-page-page">
      <div className="ev2 ev2-look ev2-page evs-page wk wk-page">
        <div className="evs-top">
          <Link className="evs-back" to={hub.to} data-testid="org-back">{'\u2039'} {hub.label}</Link>
          {live ? <span className="evs-pill" data-testid="page-live-chip">{lifecycleTag('live').label}</span> : <span />}
        </div>
        <div className="evs-date">
          <div className="evs-mid">
            <h1 className="evs-l1" data-testid="page-name">{name || selected?.name || 'Your page'}</h1>
            <div className="evs-l2">Organiser page</div>
          </div>
        </div>
        <div className="nb-root">{body}</div>
        {live && selected && !!entity.data && !unsaved && (
          <div className="evs-foot">
            <div className="evs-btns wk-one">
              <button type="button" className="evs-btn evs-share" onClick={share} data-testid="page-share">Share my page</button>
            </div>
          </div>
        )}
      </div>
      {layer}
    </main>
  );
}
