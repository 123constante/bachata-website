// Drawing only: these stand in for the app's own reads. Nothing leaves the page.
import type { ReactNode } from 'react';
import { createContext } from 'react';
import { current } from './cases';

const user = { id: 'made-up', email: 'ana@example.com', user_metadata: {}, app_metadata: {} };
export const useAuth = () => ({ user, session: { user }, loading: false, status: 'signed_in', signOut: async () => 'signed-out' });
export const AuthProvider = ({ children }: { children: ReactNode }) => <>{children}</>;
export const ProfileGateContext = createContext(null);
export const useThingsLeft = () => current.c.left;
export const useTicketCard = () => ({ view: current.c.view, retry: () => undefined });
export const useMyNights = () => ({ on: true, isLoading: false, isError: false, retry: () => undefined, todayKey: '2026-12-01', nights: { upcoming: [], past: current.c.past }, goingCount: 0 });
