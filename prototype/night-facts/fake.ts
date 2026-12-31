// MOCKUP ONLY. Made-up answers for the dancer app's frame (vite.config.mjs hands this file to that one file):
// who is signed in, and their profile. Nothing is sent anywhere.
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

/** A made-up dancer whose profile is finished, so the frame shows every tab. */
export const dancer: MyDancerEdit = {
  profile_id: 'made-up-profile', user_id: 'made-up-user', display_name: 'Maya', first_name: 'Maya', surname: 'Reyes',
  hide_surname_publicly: true, based_city_id: 'made-up-city', city_name: 'London', dance_role: 'Follower', nationality: null,
  languages: [], bio: 'Made-up dancer.', instagram: null, facebook: null, website_url: null, whatsapp: null, show_whatsapp_publicly: false,
  avatar_url: null, dance_started_year: 2021, favorite_styles: ['Sensual'], favorite_songs: [], achievements: [], achievements_dated: [],
  other_roles: [], buyer_roles: [], is_active: true, erase_requested_at: null, linked_from_admin: false, complete: true,
  strength: { pct: 100, next_step: null, missing: [] },
} as unknown as MyDancerEdit;

export const useAuth = () => ({ user: { id: 'made-up-user', is_anonymous: false }, loading: false, session: null });
export const fetchMyDancerEdit = (): Promise<MyDancerEdit> => Promise.resolve(dancer);
