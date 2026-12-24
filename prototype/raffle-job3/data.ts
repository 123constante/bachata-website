// Made-up data only for the raffle job 3 drawing. No real people or numbers.
import type { ReactNode } from 'react';
import { QueryClient } from '@tanstack/react-query';

/** One drawn case: its words for the index page, the address the real site chrome sees, and the screen. */
export interface Case { label: string; path: string; el: () => ReactNode }

export const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false, refetchOnWindowFocus: false } } });

export const SERIES = 'drawing-series';
export const PARTY = 'Made-up Bachata Fridays';
