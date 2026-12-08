import { lazyWithRetry } from '@/lib/lazyWithRetry';

/** The rate list, lazy. One definition shared by NightsScreen and NightsOff (switch VITE_ENABLE_DANCER_RATE_AND_GROUP). */
export const RateList = lazyWithRetry(() => import('./RateList'));
