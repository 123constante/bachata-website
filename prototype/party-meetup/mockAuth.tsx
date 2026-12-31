// Mockup only: stands in for the sign-in hook. The demo bar flips signedIn before it redraws.
export * from '../../src/hooks/useAuth';
import { FAKE_USER_ID } from '../../src/modules/dancer-app/api/fixtures';

export const authState = { signedIn: true };
const user = { id: FAKE_USER_ID, email: 'sam@example.invalid', is_anonymous: false };
const base = { session: null, isLoading: false, authStatus: 'ready' as const, signOut: async () => ({ error: null }), retryAuth: () => {} };
const inValue = { ...base, user };
const outValue = { ...base, user: null };
export const useAuth = () => (authState.signedIn ? inValue : outValue) as never;
