import { useCallback } from 'react';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { P3_PATHS } from './paths';

/** Where a "New event" button goes. A known admin gets the create flow with no page, so "Who is it
 *  for?" asks; everyone else (and a pending or failed admin check) keeps the page they are on. */
export function useNewEventPath(): (pageId: string | null | undefined) => string {
  const { isAdmin } = useIsAdmin();
  return useCallback((pageId) => (isAdmin ? P3_PATHS.create : P3_PATHS.createFor(pageId)), [isAdmin]);
}
