// DRAWING ONLY: a made-up signed-in person in place of the real sign-in.
import { createContext, type ReactNode } from 'react';

const user = { id: 'drawing-user', email: 'sam@example.com', created_at: new Date().toISOString(), user_metadata: {}, app_metadata: {} };
const value = { user, session: null, isLoading: false, loading: false, authStatus: 'resolved', retryAuth: () => {}, signOut: async () => 'signed-out' };
export const AUTH_RESOLVE_TIMEOUT_MS = 6000;
export const useAuth = () => value;
export const ProfileGateContext = createContext<unknown>(null);
export const useProfileGate = () => null;
export const AuthProvider = ({ children }: { children: ReactNode }) => children;
