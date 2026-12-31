import { useSyncExternalStore } from 'react';
import { useCity } from '@/contexts/CityContext';

const never = () => () => {};

/**
 * The saved city, for pages whose server HTML cannot know it (bare /parties): null on the first
 * render so hydration matches, then the pick.
 */
export function useChosenCity(): string | null {
  // Classes and Parties also render on their own (no provider, as in prerender tests): no saved city then.
  let saved: string | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- useCity is one useContext: always called
    saved = useCity().savedCitySlug ?? null;
  } catch { /* no CityProvider */ }
  const mounted = useSyncExternalStore(never, () => true, () => false);
  return mounted ? saved : null;
}
