import { useMemo } from 'react';
import { flags } from '@/lib/featureFlags';
import { usePeopleBadges } from '@/modules/person-page/badges';
import { LoadFailedBox } from '@/modules/person-page/restore/StateBoxes';
import { DjsWall } from '@/modules/person-page/wall/lists';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { PeopleChips } from '@/modules/people-directory/PeopleChips';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { resolvePageCity } from '@/lib/pageCity';
import { useCity } from '@/contexts/CityContext';
import EmptyCityNote, { cityHasNoRows, SHOWING_EVERYONE } from '@/components/listing/EmptyCityNote';

type DJCard = {
  id: string;
  display_name: string | null;
  dj_name: string | null;
  first_name: string | null;
  surname: string | null;
  photo_url: string | string[] | null;
  bio: string | null;
  genres: string[] | null;
  nationality: string | null;
  nationality_code?: string | null;
  city_id: string | null;
  city_name: string | null;
  city_slug: string | null;
  person_entity_id: string | null;
  has_upcoming_gig?: boolean | null;
  next_gig_date?: string | null;
};

const DJs = () => {
  // The page's city: the /city/:slug URL, else the visitor's stored city.
  const { slug: urlSlug } = useParams<{ slug?: string }>();
  const { citySlug } = useCity();
  const city = resolvePageCity(urlSlug ?? citySlug);
  useSeo(buildSeoForRoute('djs', { cityDisplay: city.name }));
  const { data: djs = [], isLoading, isError, isPaused, refetch } = useQuery({
    queryKey: ['dj-profiles-directory'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_public_djs_v1', {
        p_city_id: null,
        p_limit: 200,
      });
      if (error) throw error;
      return ((data ?? []) as unknown) as DJCard[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const failed = djs.length === 0 && (isError || isPaused);
  const teacherPagesOpen = flags.teacherDetail;
  const { badges, isError: badgesFailed } = usePeopleBadges(useMemo(() => djs.map((d) => d.id), [djs]));

  const hero = {
    emoji: '\u{1F3A7}',
    titleWhite: 'Bachata',
    titleOrange: 'DJs',
    subtitle: 'Discover the DJs behind the music — sensual, traditional, and everything in between.',
  };

  // Global list: when nobody is in the page city, say so and offer "Tell us".
  const cityNote = !isLoading && !failed && cityHasNoRows(djs, city, (d) => d.city_name) ? (
    <div className="max-w-6xl mx-auto px-4 mb-3">
      <EmptyCityNote cityName={city.name} citySlug={city.slug} footnote={djs.length > 0 ? SHOWING_EVERYONE : undefined} />
    </div>
  ) : null;

  // Today's hero stays, the face wall replaces the grid.
  return (
    <GlobalLayout showSubheader={false} gradientPalette="dj" hero={hero}>
      <PeopleChips />
      {cityNote}
      {failed
        ? <div className="px-4"><LoadFailedBox onRetry={() => void refetch()} /></div>
        : <DjsWall djs={djs} isLoading={isLoading} badges={badges} badgesFailed={badgesFailed} teacherPagesOpen={teacherPagesOpen} />}
    </GlobalLayout>
  );
};

export default DJs;
