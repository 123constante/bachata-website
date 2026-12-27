// MOCKUP ONLY: stands in for '@/hooks/useAuth'. Signing out only changes the screen; nothing is sent.
import { createContext, useSyncExternalStore, type ReactNode } from 'react';
import { EMAIL } from './data';

type U = { id: string; email: string; is_anonymous: boolean } | null;
const signedIn = (new URLSearchParams(location.search).get('case') ?? '').startsWith('claim');
let user: U = signedIn ? { id: 'made-up', email: EMAIL, is_anonymous: false } : null;
const listeners = new Set<() => void>();
const signOut = async () => { user = null; listeners.forEach((l) => l()); return 'signed-out' as const; };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const useAuth = () => ({ user: useSyncExternalStore(subscribe, () => user), session: null, isLoading: false, authStatus: 'ready' as const, signOut, retryAuth: () => undefined });
export const ProfileGateContext = createContext<unknown>(null);
export const AuthProvider = ({ children }: { children: ReactNode }) => children;
export const AUTH_RESOLVE_TIMEOUT_MS = 10_000;
