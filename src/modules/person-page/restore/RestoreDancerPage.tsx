import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { hrefFor } from '@/lib/searchEntities';
import { fetchPublicExtras } from '@/modules/dancer-app/api/rpc';
import { NAMELESS_SHARE_TITLE, type PublicPageV2Data } from '@/modules/dancer-app/public-page/model';
import type { DancerPublicViewModel } from '@/modules/profile/dancerPublicProfile';
import { publicName } from '../facts';
import { roleTabs } from '../frame/roleTabsModel';
import { shareUrlFor } from '../frame/share';
import { usePersonSnapshot } from '../usePersonRoles';
import type { PersonRole } from '../personRoles';
import { DancerCards } from './DancerCards';
import { Header, Tabs } from './Header';
import { JoinBox } from './JoinBox';
import { LoadFailedBox, NotFoundBox } from './StateBoxes';
import { TopRow } from './TopRow';
import { rt } from './tokens';

export type RestoreDancerStatus = 'loading' | 'missing' | 'failed' | 'ready';

/** DancerProfile's query error -> the box: "Dancer not found." thrown = missing (J8); anything else = failed (S15). */
export const restoreStatus = (loading: boolean, error: unknown, hasView: boolean): RestoreDancerStatus => {
  if (loading) return 'loading';
  if (error) return error instanceof Error && error.message === 'Dancer not found.' ? 'missing' : 'failed';
  return hasView ? 'ready' : 'missing';
};

/** The bio / languages / WhatsApp read for this page (B3, S16): the loader's when it made one, else our own. null = hide those rows. */
function useExtras(id: string | undefined, loader: PublicPageV2Data | null, enabled: boolean) {
  const own = !loader?.extrasOk;
  const q = useQuery({
    queryKey: ['restore-dancer-extras', id],
    queryFn: () => fetchPublicExtras(id as string),
    enabled: enabled && own && !!id,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  if (!own) return loader!.extras;
  return q.data ?? null;
}

const tabStyle = (current: boolean) => ({
  flex: 1, minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 10,
  fontSize: 13, fontWeight: 600, textDecoration: 'none',
  ...(current ? { background: 'rgba(255,255,255,0.12)', color: rt.ink } : { color: rt.mute }),
}) as const;

/**
 * Role tabs plus the live Team tab (S6: shown when the person has a team, as live). Without a team this is
 * restore/Header.tsx Tabs unchanged; with one, the same look with Team last (template/model.ts tabsOf rule:
 * two tabs or more). A failed Team read is no team (S17).
 */
function RoleAndTeamTabs({ roles, slug, team }: { roles: readonly PersonRole[]; slug: string | null | undefined; team: { id: string } | null }) {
  if (!team?.id) return <Tabs roles={roles} current="dancer" slug={slug} />;
  const found = roleTabs(roles, 'dancer', slug) ?? [{ role: 'dancer' as const, label: 'Dancer', href: '', current: true }];
  const all = [...found.map((t) => ({ key: t.role, label: t.label, href: t.href, current: t.current })), { key: 'team', label: 'Team', href: hrefFor('organiser', team.id), current: false }];
  return (
    <nav aria-label="Roles" data-testid="restore-tabs" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 14, background: 'rgba(255,255,255,0.05)', border: `1px solid ${rt.rule}`, fontFamily: rt.fonts.body }}>
      {all.map((t) =>
        t.current ? (
          <span key={t.key} aria-current="page" style={tabStyle(true)}>{t.label}</span>
        ) : (
          <Link key={t.key} to={t.href} style={tabStyle(false)}>{t.label}</Link>
        ),
      )}
    </nav>
  );
}

function Skeleton() {
  const sk = (h: number) => <div style={{ height: h, borderRadius: 10, background: 'rgba(255,255,255,0.08)' }} className="animate-pulse" />;
  return (
    <div aria-busy="true" data-testid="restore-loading" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {sk(52)}
      {sk(220)}
      {sk(110)}
    </div>
  );
}

type Props = {
  id: string | undefined;
  slug: string | null | undefined;
  status: RestoreDancerStatus;
  view: DancerPublicViewModel | null;
  /** The route loader's extras (unchanged meaning, B3); null when the loader made no read. */
  loaderPage: PublicPageV2Data | null;
  onRetry: () => void;
};

/**
 * /dancers/:id with flags.dancerRestore && flags.personTemplate (mockup docs/design/dancer-restore-mockup.html.md):
 * TopRow, Header, tabs, cards, JoinBox, and the loading / not-found / failed states. Side reads (extras,
 * roles, Team) that fail hide only their part (S16, S17).
 */
export function RestoreDancerPage({ id, slug, status, view, loaderPage, onRetry }: Props) {
  const { pathname } = useLocation();
  const ready = status === 'ready' && !!view;
  const extras = useExtras(id, loaderPage, ready);
  const person = usePersonSnapshot(ready ? id : undefined);
  const snap = person.snapshot;
  const name = publicName(view?.displayName) ?? null;
  const breadcrumbs = buildBreadcrumbs('dancer.detail', { entityName: name ?? undefined, isLoading: status === 'loading' });
  return (
    <GlobalLayout breadcrumbs={breadcrumbs} backHref="/dancers" showSubheader={false} fitContent gradientPalette="person">
      <div data-testid="restore-dancer-page" style={{ background: '#0B1426', color: rt.ink, fontFamily: rt.fonts.body, fontSize: 13, lineHeight: '18.85px' }}>
        <div className="mx-auto" style={{ maxWidth: 480, padding: '0 12px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {status === 'missing' ? null : (
            <TopRow backHref="/dancers" shareUrl={shareUrlFor('dancer', slug, { pathname })} shareTitle={name ? `${name} on Bachata Calendar` : NAMELESS_SHARE_TITLE} />
          )}
          {status === 'loading' ? <Skeleton /> : null}
          {status === 'missing' ? <NotFoundBox role="dancer" /> : null}
          {status === 'failed' ? <LoadFailedBox onRetry={onRetry} /> : null}
          {ready ? (
            <>
              <Header name={view.displayName} photo={view.avatarUrl} nationality={view.nationality} city={view.city} />
              {person.answered ? <RoleAndTeamTabs roles={snap?.heldRoles ?? snap?.roles ?? ['dancer']} slug={slug} team={snap?.organisers?.[0] ?? null} /> : null}
              <DancerCards view={view} extras={extras} />
            </>
          ) : null}
          {ready || status === 'failed' ? <JoinBox /> : null}
        </div>
      </div>
    </GlobalLayout>
  );
}
