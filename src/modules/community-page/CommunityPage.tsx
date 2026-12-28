// Meet the Community (flag communityPage, /dancers). Spec: the locked mockup
// docs/design/community-locked-mockup.html.md; values live in community.css.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { useCity } from '@/contexts/CityContext';
import { resolvePageCity } from '@/lib/pageCity';
import { flags } from '@/lib/featureFlags';
import { HOME_ANNOUNCE_HREF } from '@/lib/homeAnnounceBanner';
import { emitProfileView } from '@/lib/profileViewEmit';
import { usePeopleBadges } from '@/modules/person-page/badges';
import { optimizedImageUrl, srcWidthFor } from '@/lib/imageCdn';
import { fetchDirectoryOrganisers } from '@/lib/organiserDirectoryList';
import {
  fetchCommunityProfiles, mergePeople, organiserRows, profileRows, roleLine, roleText, sortCommunity, stripCards,
  type CommunityPerson, type StripCard,
} from './communityModel';
import './community.css';
import { ListedSlot } from './ListedSlot';

const NUDGE_KEY = 'cm-strip-nudged';

function Face({ person, size }: { person: Pick<CommunityPerson, 'name' | 'photo'>; size: number }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="cm-ph" aria-hidden="true">
      {person.photo && !broken ? (
        <img src={optimizedImageUrl(person.photo, srcWidthFor(size))} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
      ) : (person.name.trim().charAt(0) || '?').toUpperCase()}
    </span>
  );
}

function Strip({ cards }: { cards: StripCard[] }) {
  const car = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(0);

  // One-time swipe nudge (once per visit to the site); a touch cancels it; none under reduced motion.
  useEffect(() => {
    const el = car.current;
    if (!el || cards.length < 2) return;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seen = false;
    try { seen = sessionStorage.getItem(NUDGE_KEY) === '1'; } catch { /* storage blocked: nudge once per mount */ }
    if (reduce || seen) return;
    let stopped = false;
    const stop = () => { stopped = true; };
    el.addEventListener('touchstart', stop, { passive: true });
    el.addEventListener('pointerdown', stop, { passive: true });
    let back: ReturnType<typeof setTimeout> | undefined;
    const go = setTimeout(() => {
      if (stopped) return;
      try { sessionStorage.setItem(NUDGE_KEY, '1'); } catch { /* ignore */ }
      el.scrollTo?.({ left: 64, behavior: 'smooth' });
      back = setTimeout(() => { if (!stopped) el.scrollTo?.({ left: 0, behavior: 'smooth' }); }, 750);
    }, 1400);
    return () => {
      clearTimeout(go); if (back) clearTimeout(back);
      el.removeEventListener('touchstart', stop); el.removeEventListener('pointerdown', stop);
    };
  }, [cards.length]);

  const onScroll = () => {
    const el = car.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setOn(max > 0 ? Math.round((el.scrollLeft / max) * (cards.length - 1)) : 0);
  };

  return (
    <>
      <div className="cm-car" ref={car} onScroll={onScroll} data-testid="community-strip">
        {cards.map((c) => (
          <Link key={c.id} to={c.href} className={c.id === 'teachers' ? 'cm-fc t' : 'cm-fc'}
            aria-label={`Open the ${c.title} directory`} data-testid="community-strip-card">
            <span className="cm-faces cm-fx">
              {c.faces.map((p) => <Face key={p.key} person={p} size={34} />)}
            </span>
            <h3>{c.title}</h3>
            <p>{c.blurb}</p>
            <span className="cm-fbtn">Open directory</span>
          </Link>
        ))}
      </div>
      {cards.length > 1 && (
        <div className="cm-dots" aria-hidden="true">
          {cards.map((c, i) => <i key={c.id} className={i === on ? 'on' : undefined} />)}
        </div>
      )}
    </>
  );
}

function Cell({ p }: { p: CommunityPerson }) {
  const roles = roleText(p.roles);
  const line = roleLine(p.roles);
  return (
    <Link to={p.href} className="cm-card" data-testid="community-cell"
      aria-label={roles ? `${p.name}, ${roles}` : p.name}
      onClick={() => emitProfileView({ personId: p.id, profileType: p.viewType, context: 'listing:community' })}>
      <Face person={p} size={68} />
      <span className={line.dancerOnly ? 'cm-nm cm-nm-dancer' : 'cm-nm'}>{p.name}</span>
      <span className={line.dancerOnly ? 'cm-rl cm-rl-dancer' : 'cm-rl'}>{line.text}</span>
    </Link>
  );
}

/** Rings spin only for cells on screen: an IntersectionObserver toggles .is-visible (no observer = all run). */
function Grid({ people }: { people: CommunityPerson[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cells = Array.from(ref.current?.querySelectorAll<HTMLElement>('.cm-card') ?? []);
    if (typeof IntersectionObserver === 'undefined') { cells.forEach((c) => c.classList.add('is-visible')); return; }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) e.target.classList.toggle('is-visible', e.isIntersecting);
    });
    cells.forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, [people]);
  return (
    <div className="cm-grid" data-testid="community-grid" ref={ref}>
      {people.map((p) => <Cell key={p.key} p={p} />)}
    </div>
  );
}

const ICONS: Array<[string, string, string]> = [['8%', '12%', '\u2726'], ['20%', '46%', '\u2606'], ['74%', '18%', '\u266B'], ['86%', '56%', '\u2726']];
const TWINKLES: Array<[string, string, string]> = [['24%', '18px', '\u2726'], ['70%', '10px', '\u2726'], ['16%', '70px', '\u2727'], ['78%', '64px', '\u2727']];

const SKELETON = Array.from({ length: 8 }, (_, i) => i);

export default function CommunityPage() {
  const { slug: urlSlug } = useParams<{ slug?: string }>();
  const { citySlug } = useCity();
  const city = resolvePageCity(urlSlug ?? citySlug);
  useSeo(buildSeoForRoute('dancers', { cityDisplay: city.name }));
  const { pathname } = useLocation();
  const open = { organisers: flags.organisersDirectory };
  const teacherPagesOpen = flags.teacherDetail;

  const profiles = useQuery({ queryKey: ['community-profiles'], queryFn: fetchCommunityProfiles, staleTime: 5 * 60 * 1000 });
  // Same query key and read as /organisers, so the two pages share one cache entry.
  const orgs = useQuery({ queryKey: ['entities-organisers'], queryFn: fetchDirectoryOrganisers, enabled: open.organisers });

  const dancerIds = useMemo(
    () => (Array.isArray(profiles.data) ? (profiles.data as Array<{ role?: unknown; profile_id?: unknown }>)
      .filter((r) => r?.role === 'dancer' && typeof r.profile_id === 'string').map((r) => r.profile_id as string) : []),
    [profiles.data],
  );
  const { badges, isLoading: badgesLoading } = usePeopleBadges(dancerIds);
  // Same rule as /dancers: only people with the Dancer role. An empty badges read shows all (never a false empty page).
  const isDancer = useMemo(
    () => (!badgesLoading && badges.size === 0 ? undefined : (id: string) => !!badges.get(id)?.roles.includes('dancer')),
    [badges, badgesLoading],
  );
  const people = useMemo(
    () => sortCommunity(mergePeople([
      ...profileRows(profiles.data, { teacherPagesOpen, isDancer }),
      ...(open.organisers ? organiserRows(orgs.data) : []),
    ])),
    [profiles.data, orgs.data, teacherPagesOpen, open.organisers, isDancer],
  );
  const loading = profiles.isLoading || (open.organisers && orgs.isLoading) || (dancerIds.length > 0 && badgesLoading);
  const failed = !loading && profiles.isError;
  const cards = useMemo(() => stripCards(pathname, open, people), [pathname, open.organisers, people]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <GlobalLayout showSubheader={false} gradientPalette="dj" breadcrumbs={buildBreadcrumbs('dancers')}>
      <div className="cm-page" data-testid="community-page">
        <main className="cm-wrap">
          <div className="cm-hero">
            {ICONS.map(([l, t, g]) => <span key={l + t} className="cm-ic" style={{ left: l, top: t }} aria-hidden="true">{g}</span>)}
            <div className="cm-ballwrap" aria-hidden="true">
              <div className="cm-ball" />
              {TWINKLES.map(([l, t, g]) => <span key={l + t} className="cm-tw" style={{ left: l, top: t }}>{g}</span>)}
            </div>
            <h1 className="cm-h1">Meet the <b>Community</b></h1>
            <p className="cm-subt">Bachata dancers, DJs, teachers and organisers</p>
          </div>

          <ListedSlot>
            <div className="cm-ctas">
              <Link className="cm-btn cm-btn-or" to={HOME_ANNOUNCE_HREF}>Create your free profile</Link>
            </div>
          </ListedSlot>

          {!failed && (loading || cards.length > 0) && (
            <div className="cm-strip">{loading ? null : <Strip cards={cards} />}</div>
          )}

          {loading ? (
            <div className="cm-grid cm-skel" aria-busy="true" aria-label="Loading the community" data-testid="community-loading">
              {SKELETON.map((i) => (
                <div key={i} className="cm-card"><span className="cm-ph" /><span className="cm-bar" /></div>
              ))}
            </div>
          ) : failed ? (
            <div className="cm-empty" role="alert" data-testid="community-error">
              <p>We could not load the community.</p>
              <button type="button" className="cm-btn cm-btn-or" onClick={() => { void profiles.refetch(); }}>Retry</button>
            </div>
          ) : people.length === 0 ? (
            <div className="cm-empty" data-testid="community-empty">
              <p>No one is listed yet. Make a profile and be the first.</p>
              <Link className="cm-btn cm-btn-or" to={HOME_ANNOUNCE_HREF}>Create your free profile</Link>
            </div>
          ) : (
            <Grid people={people} />
          )}
        </main>
      </div>
    </GlobalLayout>
  );
}
