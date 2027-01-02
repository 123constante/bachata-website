// MOCKUP ONLY: the real module with a made-up signed-in person, so the real header and bell draw as they do signed in.
export * from '../../src/hooks/useAuth';
import { FAKE_USER_ID } from '../../src/modules/dancer-app/api/fixtures';

const user = { id: FAKE_USER_ID, email: 'sam@example.invalid', is_anonymous: false };
const value = { user, session: null, isLoading: false, authStatus: 'ready' as const, signOut: async () => ({ error: null }), retryAuth: () => {} };
const out = { ...value, user: null, authStatus: 'ready' as const };
export const useAuth = () => ((window as { __signedOut?: boolean }).__signedOut ? out : value) as never;
