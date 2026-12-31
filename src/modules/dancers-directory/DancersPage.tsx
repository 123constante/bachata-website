// /dancers: reads the directory once, turns it into the screen's props and keeps the city, the way back from sign-up
// and the visitor's own line. The look is all in DancersScreen.
import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useCity } from '@/contexts/CityContext';
import { useAuth } from '@/hooks/useAuth';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { buildSignInHref, stashPendingReturnTo } from '@/lib/authRouting';
import { flags } from '@/lib/featureFlags';
import { HOME_ANNOUNCE_HREF } from '@/lib/homeAnnounceBanner';
import { resolvePageCity } from '@/lib/pageCity';
import { emitProfileView } from '@/lib/profileViewEmit';
import { buildSeoForRoute, useSeo } from '@/lib/seo';
import { ListedSlot } from '@/modules/community-page/ListedSlot';
import { peopleChipRows } from '@/modules/people-directory/PeopleChips';
import { DancersScreen, type DancersScreenProps } from './DancersScreen';
import { directoryView, fetchDirectory, type CityRow } from './directoryData';

const LONDON = 'london-gb';
const SEE_WHO = '/tonight?see=who';
const PLANS_TAB = '/dancers?tab=plans';
const BACK_TO = { page: '/dancers', partner: SEE_WHO, plans: PLANS_TAB } as const;
const joinHref = (back: string) => `${buildSignInHref(back, 'signup')}&userType=dancer`;
const CARD_IDS = ['teachers', 'djs', 'organisers'];

const fetchCities = async (): Promise<CityRow[]> => {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('cities').select('id, name, slug').eq('is_active', true).order('name');
  if (error) throw error;
  return data ?? [];
};

export default function DancersPage() {
  const { slug: urlSlug } = useParams<{ slug?: string }>();
  const { citySlug, savedCitySlug, setCitySlug } = useCity();
  // The same choice as the home page's city button.
  const asked = resolvePageCity(urlSlug ?? savedCitySlug ?? citySlug);
  const { user, isLoading: authLoading } = useAuth();
  const userId = user && !user.is_anonymous ? user.id : null;

  // ?tab=plans: back from a sign-up tapped on the Plans tab. Read once, then gone from the address.
  const [search, setSearch] = useSearchParams();
  const [start, setStart] = useState<DancersScreenProps['start']>(() => (search.get('tab') === 'plans' ? { group: 'plans' } : undefined));
  useEffect(() => {
    if (!search.has('tab')) return;
    const rest = new URLSearchParams(search);
    rest.delete('tab');
    setSearch(rest, { replace: true });
  }, [search, setSearch]);

  const cities = useQuery({ queryKey: ['dancers-directory-cities'], queryFn: fetchCities, staleTime: 10 * 60 * 1000 });
  // A switched-off or unknown city shows London, as Tonight does; its own dancers are under Other cities.
  const city = cities.data?.find((c) => c.slug === asked.querySlug) ?? cities.data?.find((c) => c.slug === LONDON) ?? null;
  const name = city?.name ?? asked.name;
  useSeo(buildSeoForRoute('dancers', { cityDisplay: name }));

  const list = useQuery({
    queryKey: ['dancers-directory', city?.id, userId],
    queryFn: () => fetchDirectory(city!.id),
    enabled: city !== null && !authLoading,
    staleTime: 5 * 60 * 1000,
  });
  const view = useMemo(() => (list.data && city ? directoryView(list.data, city.id, cities.data ?? []) : null), [list.data, city, cities.data]);

  // Paused = no signal: the read is waiting, not running.
  const failed = cities.isError || list.isError || (cities.isSuccess && !city) || cities.fetchStatus === 'paused' || list.fetchStatus === 'paused';
  const state = view ? (view.dancers.length ? 'ok' : 'empty') : failed ? 'failed' : 'loading';

  return (
    <DancersScreen
      key={name}
      state={state}
      city={name}
      cities={view?.cities ?? []}
      dancers={view?.dancers ?? []}
      others={view?.others ?? []}
      festival={view?.festival ?? null}
      signedIn={userId !== null}
      counts={view?.counts ?? { tonight: 0, festival: 0 }}
      mine={<ListedSlot dancers={list.data?.dancers ?? null} reread={async () => (await list.refetch({ throwOnError: true })).data?.dancers ?? []} />}
      cards={peopleChipRows('/dancers', { organisers: flags.organisersDirectory })
        .filter((r) => CARD_IDS.includes(r.id))
        .sort((a, b) => CARD_IDS.indexOf(a.id) - CARD_IDS.indexOf(b.id))
        .map((r) => ({ id: r.id, title: r.label, href: r.href }))}
      joinHref={joinHref(BACK_TO.page)}
      gateHrefs={{ partner: joinHref(BACK_TO.partner), plans: joinHref(BACK_TO.plans) }}
      onJoin={(from) => stashPendingReturnTo(BACK_TO[from])}
      onOpenDancer={(id) => emitProfileView({ personId: id, profileType: 'dancer', context: 'listing:dancers' })}
      partnerHref={SEE_WHO}
      inviteUrl={`${typeof window === 'undefined' ? '' : window.location.origin}${HOME_ANNOUNCE_HREF}`}
      start={start}
      onPickCity={(slug) => { setStart(undefined); setCitySlug(slug); }}
      onRetry={() => { void (city ? list.refetch() : cities.refetch()); }}
    />
  );
}
