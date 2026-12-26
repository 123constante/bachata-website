import { useEffect } from 'react';
import { emitProfileView } from '@/lib/profileViewEmit';

/**
 * Count every open of a profile page (shared link, search, typed URL, Back), not just link taps.
 * Pass undefined until the profile has loaded. The server dedupes per person + browser session +
 * UTC day, so this is a no-op after a link-tap emit. hunt_w3_b65_fixed
 */
export function useProfilePageView(
  profileId: string | null | undefined,
  profileType: 'dancer' | 'teacher' | 'dj' | 'organiser' | 'vendor',
): void {
  useEffect(() => {
    if (!profileId) return;
    // Telemetry never takes the page down with it.
    try {
      emitProfileView({ personId: profileId, profileType, context: 'profile-page' });
    } catch {
      // Not counted.
    }
  }, [profileId, profileType]);
}
