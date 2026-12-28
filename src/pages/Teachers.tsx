import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useSeo } from '@/lib/seo';
import { flags } from '@/lib/featureFlags';
import { buildSignInHref } from '@/lib/authRouting';
import { buildCityPath } from '@/lib/cityPath';
import { AREA_PATHS } from '@/lib/areaPaths';
import { emitProfileView } from '@/lib/profileViewEmit';
import ListingRequestForm from '@/components/ListingRequestForm';
import { listingFormCopy, teacherListingLink } from '@/components/listingRequestCopy';
import { peopleChipRows } from '@/modules/people-directory/PeopleChips';
import { TeachersScreen, type CityChoice, type DirectoryCard, type TeachersScreenProps } from '@/modules/teachers-directory/TeachersScreen';
import { loadOtherTeachers, loadTeachers, styleOrderFor } from '@/modules/teachers-directory/teachersList';
import { offCityNote } from '@/modules/teachers-directory/otherCities';
import { teachersListSeo } from '@/modules/teachers-directory/teachersSeo';
import { ADD_TEACHING_HREF, journeyOn } from '@/modules/teacher-way-in/journeyDoor';
import { TEACH_PATH } from '@/modules/teacher-way-in/paths';
import {
  DEFAULT_TEACHERS_CITY, resolveTeachersCity, teachersCityCopy, teachersPath, type CityRow,
} from '@/modules/teachers-directory/teachersCity';

const DETAILS_PATH = `${AREA_PATHS.teacher}/details`;
const CARD_IDS = ['dancers', 'djs', 'organisers'];

// One sorted answer per visit: a refetch must not reorder the faces on screen.
const ONCE = { staleTime: Infinity, gcTime: 30 * 60 * 1000, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;

const Teachers = () => {
  const navigate = useNavigate();
  const { key: entryKey } = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const { slug } = useParams<{ slug: string }>();
  const wantedSlug = (slug ?? '').toLowerCase() || DEFAULT_TEACHERS_CITY.slug;
  const isDefault = wantedSlug === DEFAULT_TEACHERS_CITY.slug;

  const citiesQuery = useQuery({
    queryKey: ['teachers-directory-active-cities'],
    queryFn: async () => {
      const { data, error } = await supabase.from('cities').select('name, slug').eq('is_active', true).order('name');
      if (error) throw error;
      return (data ?? []) as CityRow[];
    },
    staleTime: 10 * 60 * 1000,
  });
  // London never waits for, or fails with, the city list.
  const activeCities = citiesQuery.data ?? (isDefault ? [DEFAULT_TEACHERS_CITY] : undefined);
  const isActiveSlug = !!activeCities?.some((c) => c.slug === wantedSlug);

  // Only for a slug that is not active: its name, so the note can say "Madrid".
  const requestedQuery = useQuery({
    queryKey: ['teachers-directory-city-name', wantedSlug],
    enabled: !!activeCities && !isActiveSlug,
    queryFn: async () => {
      const { data, error } = await supabase.from('cities').select('name, slug').eq('slug', wantedSlug).limit(1);
      if (error) throw error;
      return ((data ?? [])[0] ?? null) as CityRow | null;
    },
    staleTime: 10 * 60 * 1000,
  });

  const view = activeCities && (isActiveSlug || !requestedQuery.isLoading)
    ? resolveTeachersCity(wantedSlug, activeCities, requestedQuery.data ?? null)
    : null;
  const listSlug = view?.listSlug ?? wantedSlug;
  const cityName = view?.cityName ?? DEFAULT_TEACHERS_CITY.name;

  const teachersQuery = useQuery({ queryKey: ['teachers-directory-list', listSlug], queryFn: () => loadTeachers(listSlug), ...ONCE,
    // A list whose styles did not arrive is read again on the next visit.
    staleTime: (q) => (q.state.data?.stylesMissing ? 0 : Infinity) });
  const otherOn = !!view && view.listSlug === DEFAULT_TEACHERS_CITY.slug;
  const otherQuery = useQuery({ queryKey: ['teachers-directory-other-cities'], queryFn: loadOtherTeachers, enabled: otherOn, ...ONCE });

  const teachers = teachersQuery.data?.teachers ?? [];
  // The asked-for city first (the sort is stable, so the rest stay city then name).
  const others = otherOn ? [...(otherQuery.data ?? [])].sort((a, b) => Number(b.citySlug === wantedSlug) - Number(a.citySlug === wantedSlug)) : [];
  const offCityHasTeachers = view?.mode === 'inactive' && others.some((t) => t.citySlug === wantedSlug);

  let state: TeachersScreenProps['state'] = 'loading';
  if ((!view && citiesQuery.isError) || (requestedQuery.isError && requestedQuery.data === undefined) || (teachersQuery.isError && !teachersQuery.data)) state = 'failed';
  else if (view && teachersQuery.data) {
    if (view.mode !== 'active') state = 'notlive';
    else state = teachers.length ? 'ok' : 'empty';
  }

  useSeo(teachersListSeo(view ? teachersCityCopy(view, null).seo : { cityDisplay: cityName, entitySlug: listSlug, canonicalPath: teachersPath(listSlug) }));

  const open = flags.organisersDirectory;
  const cards: DirectoryCard[] = peopleChipRows('/teachers', { organisers: open })
    .filter((r) => CARD_IDS.includes(r.id))
    .map((r) => ({ id: r.id, title: r.label, href: r.href }));
  const cities: CityChoice[] = citiesQuery.data ?? [DEFAULT_TEACHERS_CITY];
  const askedName = view && view.mode !== 'active' ? view.requestedName : null;
  const formCity = view ? (view.mode === 'unknown' ? null : view.requestedName) : null;

  return (
    <TeachersScreen
      state={state}
      city={cityName}
      requestedCity={askedName ?? undefined}
      offNote={offCityHasTeachers && askedName ? offCityNote(askedName) : undefined}
      teachers={teachers}
      otherTeachers={others}
      otherFailed={otherOn && otherQuery.isError && !otherQuery.data}
      cities={cities}
      cards={cards}
      styleOrder={styleOrderFor(teachers)}
      showJoin={!user && !authLoading}
      joinHref={flags.teacherWayIn ? TEACH_PATH : buildSignInHref(DETAILS_PATH, 'signup')}
      addStylesHref={user && journeyOn() ? ADD_TEACHING_HREF : flags.teacherWayIn ? TEACH_PATH : user ? DETAILS_PATH : buildSignInHref(DETAILS_PATH)}
      classesHref={buildCityPath(listSlug, 'classes')}
      notListedLink={flags.teacherWayIn ? <Link to={TEACH_PATH} className="cm-btn cm-btn-or" style={{ width: '100%' }}>I&rsquo;m not listed</Link> : undefined}
      listingForm={<ListingRequestForm section="teachers_directory" copy={listingFormCopy('teacher', formCity)} linkRule={teacherListingLink} />}
      memoryKey={`${entryKey}|${wantedSlug}`}
      resetKey={wantedSlug}
      onOpenTeacher={(id) => emitProfileView({ personId: id, profileType: 'teacher', context: 'listing:teachers' })}
      onPickCity={(s) => { if (s !== view?.listSlug || view.mode !== 'active') navigate(teachersPath(s)); }}
      onRetry={() => {
        if (citiesQuery.isError) void citiesQuery.refetch();
        if (requestedQuery.isError) void requestedQuery.refetch();
        if (teachersQuery.isError) void teachersQuery.refetch();
      }}
      onRetryOther={() => void otherQuery.refetch()}
    />
  );
};

export default Teachers;
