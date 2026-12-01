import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { ArrowLeft, MapPin } from 'lucide-react';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { flags } from '@/lib/featureFlags';
import { useProfileProgramAppearances } from '@/hooks/useProfileProgramAppearances';
import { RoleChip } from '../wall/RoleChip';
import { AmbassadorBadge } from '@/modules/ambassador/link/AmbassadorBadge';
import { FOCUS_RING, HUB, WALL, WALL_FADE } from '../wall/tokens';
import type { PersonBadge } from '../badges';
import type { PersonSnapshot } from '../reads';
import { FactsStrip } from './FactsStrip';
import { HubFace } from './HubFace';
import { hubModel, readDancerOwnLanguages, type HubDjRow } from './model';
import { NextEventButton } from './NextEventButton';
import { RoleCard } from './RoleCard';

const NO_LANGUAGES: string[] = [];

/** Back to where the visitor came from when that was this site, else the dancers wall. */
export function goBackTarget(referrer: string, origin: string, historyLength: number): 'history' | '/dancers' {
  try {
    return referrer && new URL(referrer).origin === origin && historyLength > 1 ? 'history' : '/dancers';
  } catch {
    return '/dancers';
  }
}

/**
 * This person's row in the wall's badges answer, when the visitor came from the wall (it is in the
 * query cache then; no request is made). Direct loads have none on the server or the client, so the
 * server and first client render still match.
 */
export function wallBadgeOf(qc: QueryClient, id: string): PersonBadge | null {
  for (const [, data] of qc.getQueriesData<Map<string, PersonBadge>>({ queryKey: ['people-badges'] })) {
    const row = data instanceof Map ? data.get(id) : undefined;
    if (row) return row;
  }
  return null;
}

/**
 * /people/:id with flags.personHub ON. No read of its own: the dancer and DJ rows are the loader's
 * (dehydrated under the same keys as /dancers/:id and /djs/:id), the gig list is the DJ page's own
 * timeline read, fetched after mount like there (so server and first client render match).
 */
export default function PersonHub({ person }: { person: PersonSnapshot }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDj = person.roles.includes('dj');
  const timeline = useProfileProgramAppearances('dj', mounted && isDj ? person.id : undefined, 1000);
  // A failed read counts as "no gigs", so a wall-hinted button never stays a box that cannot work.
  const appearances = timeline.isError ? [] : timeline.data;
  const dancerRow = qc.getQueryData(['dancer-profile', person.id]);
  const dj = (qc.getQueryData(['dj-profile', person.id]) as HubDjRow | undefined) ?? null;
  const [wallBadge] = useState(() => wallBadgeOf(qc, person.id));

  // flags.hubDancerFields: the dancer's own languages (a failed read = none; the hub still renders).
  const dancerFields = flags.hubDancerFields && person.roles.includes('dancer');
  const extras = useQuery({
    queryKey: ['hub-dancer-extras', person.id],
    queryFn: () => readDancerOwnLanguages(person.id),
    enabled: dancerFields && mounted,
    staleTime: 5 * 60 * 1000,
  });
  const ownLanguages = dancerFields ? extras.data ?? NO_LANGUAGES : undefined;

  const m = useMemo(
    () => hubModel({ person, dancerRow, dj, appearances, wallBadge, ownLanguages, opts: { teacherPagesOpen: flags.teacherDetail } }),
    [person, dancerRow, dj, appearances, wallBadge, ownLanguages],
  );

  const goBack = () => {
    const to = goBackTarget(document.referrer, window.location.origin, window.history.length);
    if (to === 'history') navigate(-1);
    else navigate(to);
  };

  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs('person.detail', { entityName: person.name ?? undefined })} showSubheader={false}>
      <div data-testid="person-hub" data-lead={m.lead} style={{ ...WALL_FADE, minHeight: HUB.groundMinHeight, color: WALL.text }}>
        <div className="mx-auto w-full max-w-xl px-3 pb-16 pt-3">
          <button
            type="button"
            onClick={goBack}
            data-testid="hub-back"
            className={`-ml-1 inline-flex items-center gap-1 rounded-md px-1 font-bold ${FOCUS_RING}`}
            style={{ minHeight: HUB.tap, minWidth: HUB.tap, color: WALL.text, fontSize: HUB.body }}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            Back
          </button>

          <section className="mt-1 p-4" style={{ background: WALL.card, border: `1px solid ${WALL.line}`, borderRadius: HUB.headerRadius }}>
            <div className="flex items-center gap-4">
              <HubFace photo={m.photo} name={m.initialsFrom} lead={m.lead} flagCode={m.flagCode} />
              <div className="min-w-0 flex-1">
                <h1
                  data-testid="hub-name"
                  className="break-words"
                  style={{ fontSize: HUB.name, lineHeight: `${HUB.nameLine}px`, fontWeight: 800, overflowWrap: 'anywhere' }}
                >
                  {m.heading}
                </h1>
                {m.subName ? (
                  <div data-testid="hub-subname" className="break-words" style={{ color: WALL.muted, fontSize: HUB.sub }}>{m.subName}</div>
                ) : null}
                {m.city ? (
                  <div data-testid="hub-city" className="mt-1 inline-flex items-center gap-1" style={{ fontSize: HUB.body }}>
                    <MapPin className="h-4 w-4 shrink-0" style={{ color: WALL.muted }} aria-hidden="true" />
                    {m.city}
                  </div>
                ) : null}
                <AmbassadorBadge profileId={person.id} />
                {m.tags.length > 0 ? (
                  <div data-testid="hub-chips" className="mt-2 flex flex-wrap gap-1">
                    {m.tags.map((t) => <RoleChip key={t.role} role={t.role} label={t.label} />)}
                  </div>
                ) : null}
              </div>
            </div>
            <FactsStrip facts={m.facts} styles={m.styles} achievements={m.achievements} />
            <NextEventButton gig={m.nextGig} />
          </section>

          <h2
            className="mx-1 mb-2 mt-5 font-extrabold uppercase"
            style={{ fontSize: HUB.sectionLabel, letterSpacing: 1.5, color: WALL.muted }}
          >
            {m.cardsHeading}
          </h2>
          <div className="grid gap-3">
            {m.cards.map((c) => <RoleCard key={c.role === 'organiser' ? c.href : c.role} card={c} personId={person.id} />)}
          </div>
        </div>
      </div>
    </GlobalLayout>
  );
}
