import { withPublicNames } from '@/lib/publicDancerNames';
import { fetchDancerDirectoryHiddenIds, withoutHiddenDancers } from '@/lib/dancerDirectoryHiddenIds';
import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Heart, Music, Star, Sparkles, Users, UserCheck, UserPlus, Camera } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePeopleBadges } from '@/modules/person-page/badges';
import { DancersWall, MEDIA_BOOKING_HREF } from '@/modules/person-page/wall/lists';
import { HOME_ANNOUNCE_HREF } from '@/lib/homeAnnounceBanner';
import { flags } from '@/lib/featureFlags';
import { onlyDancers } from '@/components/dancers/dancerListModel';
import GlobalLayout from '@/components/layout/GlobalLayout';
import { LoadFailedBox } from '@/modules/person-page/restore/StateBoxes';
import { PeopleChips } from '@/modules/people-directory/PeopleChips';
import CommunityPage from '@/modules/community-page/CommunityPage';
import { useSeo, buildSeoForRoute } from '@/lib/seo';
import { ScrollReveal } from '@/components/ScrollReveal';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { renderPublicName } from '@/lib/publicName';
import { useCity } from '@/contexts/CityContext';
import { resolvePageCity } from '@/lib/pageCity';
import EmptyCityNote, { cityHasNoRows, SHOWING_EVERYONE } from '@/components/listing/EmptyCityNote';

type Dancer = {
  id: string;
  display_name: string | null;
  first_name: string | null;
  surname: string | null;
  favorite_styles: string[] | null;
  dance_started_year: number | null;
  avatar_url: string | null;
  looking_for_partner: boolean | null;
  cities: { name: string } | null;
  nationality: string | null;
  dance_role: string | null;
};

const DancersLegacy = () => {
  // The page's city: the /city/:slug URL, else the visitor's stored city.
  const { slug: urlSlug } = useParams<{ slug?: string }>();
  const { citySlug } = useCity();
  const city = resolvePageCity(urlSlug ?? citySlug);
  useSeo(buildSeoForRoute('dancers', { cityDisplay: city.name }));
  const navigate = useNavigate();
  const { toast } = useToast();
  const [dancers, setDancers] = useState<Dancer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const teacherPagesOpen = flags.teacherDetail;
  const dancerIds = useMemo(() => dancers.map((d) => d.id), [dancers]);
  const { badges, isLoading: badgesLoading, isError: badgesFailed } = usePeopleBadges(dancerIds);
  // A failed badges read must never empty the page ("No dancers yet" would be false):
  // show every row unfiltered, without role labels (review C1). Only when there is nothing
  // to filter by: a failed background refetch keeps the cached badges, so it keeps the filter.
  // Round 2 R3: a read that SUCCEEDED with an empty map while there are dancer rows is a
  // broken/empty payload, not "nobody dances", so it shows unfiltered too (an errored read is
  // never loading, so this one condition covers both).
  const shownDancers = useMemo(
    () => (!badgesLoading && badges.size === 0 && dancers.length > 0 ? dancers : onlyDancers(dancers, badges)),
    [dancers, badges, badgesLoading],
  );

  useEffect(() => {
    const fetchDancers = async () => {
      try {
        const [{ data, error }, hiddenIds] = await Promise.all([
          supabase
            .from('dancer_profiles')
            .select('id, first_name, avatar_url, nationality, dance_role, cities!based_city_id(name), dancing_role_details(favorite_styles, dance_started_year, looking_for_partner)')
            .or('is_active.is.null,is_active.eq.true')
            // No photo, not listed: the photo is the minimum, and unclaimed auto stubs have none.
            .not('avatar_url', 'is', null)
            .neq('avatar_url', '')
            .order('created_at', { ascending: false }),
          fetchDancerDirectoryHiddenIds(supabase),
        ]);

        if (error) throw error;
        const masked = await withPublicNames(withoutHiddenDancers(data || [], hiddenIds));
        setDancers(masked.map((row) => ({
          ...row,
          favorite_styles: row.dancing_role_details?.favorite_styles ?? null,
          dance_started_year: row.dancing_role_details?.dance_started_year ?? null,
          looking_for_partner: row.dancing_role_details?.looking_for_partner ?? null,
        })));
      } catch (error: any) {
        setFailed(true);
        toast({
          title: 'Error loading dancers',
          description: error.message,
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchDancers();
  }, [toast, attempt]);

  // Same resolver the detail page and its loader use. Without it the listing
  // showed "Dancer" for every card whose name lives in `display_name`, so the
  // list and the profile it linked to disagreed about who the person was.
  const getDisplayName = (dancer: Dancer) => renderPublicName(dancer, 'Dancer');

  return (
    <GlobalLayout
      showSubheader={false}
      hero={{
        emoji: '💃',
        titleWhite: 'Meet',
        titleOrange: 'Dancers',
        floatingIcons: [Users, Star, Heart, Music, Sparkles, UserCheck],
        largeTitle: true,
      }}
    >
      <PeopleChips />
      {/* Hero Widgets */}
      <div className='relative z-10 px-4 -mt-6 mb-16'>
          {/* Hero Widgets - 2 small cards */}
          <ScrollReveal animation="scale" delay={0.6}>
            <div className="flex flex-wrap justify-center gap-3 md:gap-4 mt-8">
              {/* Create A Profile Widget */}
              <motion.div
                onClick={() => navigate(HOME_ANNOUNCE_HREF)}
                className="cursor-pointer p-4 md:p-5 bg-gradient-to-br from-surface/80 to-surface/40 backdrop-blur-sm rounded-2xl border border-festival-pink/30 shadow-lg w-[140px] md:w-[160px]"
                whileHover={{ 
                  scale: 1.05, 
                  boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
                }}
                whileTap={{ scale: 0.95 }}
              >
                <UserPlus className="w-7 h-7 md:w-9 md:h-9 mb-2 text-festival-pink" aria-hidden="true" />
                <h3 className="font-bold text-xs md:text-sm text-foreground">Create a Profile</h3>
              </motion.div>

              {/* Book Media Widget */}
              <motion.div
                onClick={() => navigate(MEDIA_BOOKING_HREF)}
                className="cursor-pointer p-4 md:p-5 bg-gradient-to-br from-blue-500/20 to-cyan-500/10 backdrop-blur-sm rounded-2xl border border-blue-500/30 shadow-lg w-[140px] md:w-[160px]"
                whileHover={{ 
                  scale: 1.05, 
                  boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
                }}
                whileTap={{ scale: 0.95 }}
              >
                <Camera className="w-7 h-7 md:w-9 md:h-9 mb-2 text-blue-400" aria-hidden="true" />
                <h3 className="font-bold text-xs md:text-sm text-foreground">Book a Photoshoot</h3>
              </motion.div>
            </div>
          </ScrollReveal>

      </div>

      {/* Browse Dancers Directory */}
      {!isLoading && !failed && cityHasNoRows(shownDancers, city, (d) => d.cities?.name) && (
        <div className="px-4 mb-3">
          <EmptyCityNote cityName={city.name} citySlug={city.slug} footnote={shownDancers.length > 0 ? SHOWING_EVERYONE : undefined} />
        </div>
      )}
      {failed
        ? <div className="px-4"><LoadFailedBox onRetry={() => { setFailed(false); setIsLoading(true); setAttempt((n) => n + 1); }} /></div>
        : <DancersWall dancers={shownDancers} getName={getDisplayName} isLoading={isLoading || badgesLoading} badges={badges} badgesFailed={badgesFailed} teacherPagesOpen={teacherPagesOpen} />}

      {/* Footer */}
    </GlobalLayout>
  );
};

// Thin switch so each page keeps its own hook order (flag read once per build).
const Dancers = () => (flags.communityPage ? <CommunityPage /> : <DancersLegacy />);

export default Dancers;

