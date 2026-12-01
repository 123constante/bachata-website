import { lazyWithRetry } from '@/lib/lazyWithRetry';

/** The 7-day after-party picker, lazy. One definition shared by NightsScreen, NightsOff and (W2b) Home (flag VITE_ENABLE_PARTY_WEEK). */
export const PartyWeekPicker = lazyWithRetry(() => import('./PartyWeekPicker'));
