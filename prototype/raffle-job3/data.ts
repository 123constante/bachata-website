// Made-up data only for the raffle job 3 drawing. No real people or numbers.
import type { ReactNode } from 'react';
import { QueryClient } from '@tanstack/react-query';

/** One drawn case: its words for the index page, the address the real site chrome sees, and the screen. */
export interface Case { label: string; path: string; el: () => ReactNode }

export const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false, refetchOnWindowFocus: false } } });

export const SERIES = 'drawing-series';
export const PARTY = 'Made-up Bachata Fridays';

/** A made-up photo: a drawn face held in the address itself, so no real person and no image host. */
export const face = (name: string): string => {
  const hue = [...name].reduce((h, c) => h + c.charCodeAt(0) * 7, 0) % 360;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="hsl(${hue} 55% 45%)"/><circle cx="20" cy="16" r="8" fill="#f3d2b5"/><path d="M5 40c2-18 28-18 30 0z" fill="#f3d2b5"/></svg>`)}`;
};
