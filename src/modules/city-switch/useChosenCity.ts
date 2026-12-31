import { useSyncExternalStore } from 'react';
import { useCity } from '@/contexts/CityContext';

const never = () => () => {};

/**
 * The saved city, for pages whose server HTML cannot know it (bare /parties): null on the first
 * render so hydration matches, then the pick.
 */
export function useChosenCity(): string | null {
  const saved = useCity().savedCitySlug ?? null;
  const mounted = useSyncExternalStore(never, () => true, () => false);
  return mounted ? saved : null;
}
