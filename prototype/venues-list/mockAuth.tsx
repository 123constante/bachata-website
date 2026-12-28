// DRAWING ONLY: the real module with a signed-out visitor, so the real header draws as it does signed out.
export * from '../../src/hooks/useAuth';

const value = { user: null, session: null, isLoading: false, authStatus: 'ready' as const, signOut: async () => ({ error: null }), retryAuth: () => {} };
export const useAuth = () => value as never;
