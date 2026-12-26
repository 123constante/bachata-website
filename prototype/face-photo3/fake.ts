// Prototype only. Made-up person, nothing is read or sent.
import { createContext, type ReactNode } from 'react';

const user = { id: 'made-up-user', email: 'maya@example.com', user_metadata: {} };
export const useAuth = () => ({ user, session: { user }, isLoading: false, authStatus: 'ready', signOut: async () => 'signed-out' as const, retryAuth: () => undefined });
export const ProfileGateContext = createContext(null);
export const AUTH_RESOLVE_TIMEOUT_MS = 8000;
export const AuthProvider = ({ children }: { children: ReactNode }) => children;

export const dancer = {
  profile_id: 'made-up-profile', user_id: user.id, display_name: 'Maya', first_name: 'Maya', surname: 'Reyes',
  hide_surname_publicly: true, based_city_id: 'made-up-city', city_name: 'London', dance_role: 'Follower',
  nationality: null, languages: [], bio: null, instagram: null, facebook: null, website_url: null, whatsapp: null,
  show_whatsapp_publicly: false, avatar_url: null, dance_started_year: null, favorite_styles: [], favorite_songs: [],
  achievements: [], achievements_dated: [], other_roles: [], buyer_roles: [], is_active: true, erase_requested_at: null,
  linked_from_admin: false, complete: false, strength: { pct: 55, next_step: 'photo', missing: ['photo'] },
};
export const myDancerEditKey = (id: string | null | undefined) => ['my-dancer-edit', id ?? null] as const;
export const fetchMyDancerEdit = async () => dancer;
export const useMyDancerEdit = () => ({ data: dancer, isLoading: false, isPending: false, isError: false, isSuccess: true, isFetching: false, error: null, refetch: async () => ({ data: dancer }) });
export const usePutMyDancerEdit = () => ({ mutateAsync: async () => dancer, mutate: () => undefined, isPending: false, reset: () => undefined });
export const resetDancerGate = () => undefined;
export const writeMyDancerEdit = () => undefined;
export const resetStrength70ForTests = () => undefined;

export const dancerAreaGateKey = (id: string | null | undefined) => ['made-up-gate', id ?? null] as const;
export const useDancerArea = () => ({ status: 'ready' as const, open: true, allowed: true });

/** A database client that answers "nothing" to everything. */
const nothing = (): unknown => new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (ok: (v: unknown) => void) => ok({ data: null, error: null })
    : k === 'getSession' ? async () => ({ data: { session: { user } }, error: null })
    : k === 'onAuthStateChange' ? () => ({ data: { subscription: { unsubscribe() {} } } })
    : nothing()),
  apply: () => nothing(),
});
export const supabase = nothing();
export const getSupabase = async () => supabase;
export default supabase;
