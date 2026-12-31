// DRAWING ONLY: the real module with a made-up signed-in person, so the real header draws as it does signed in.
export * from '../../src/hooks/useAuth';

const user = { id: '00000000-0000-4000-8000-000000000001', email: 'sam@example.invalid', is_anonymous: false };
const value = { user, session: null, isLoading: false, authStatus: 'ready' as const, signOut: async () => ({ error: null }), retryAuth: () => {} };
export const useAuth = () => value as never;
