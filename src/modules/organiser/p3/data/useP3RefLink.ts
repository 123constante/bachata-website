import { flags } from '@/lib/featureFlags';
import { withRefCode } from '../dash/shareLinks';
import { useP3ShareCode } from './useP3Data';

/** Night/page link -> same link with ?ref=<code> for owners/managers. Switch off, loading, error or no code: plain link, never waits. */
const PLAIN = (url: string): string => url;
export function useP3RefLink(pageId: string | null | undefined): (url: string) => string {
  // flags.refLinks is a build-time constant, so the hook order never changes within a session. Off = no query at all.
  if (!flags.refLinks) return PLAIN;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const q = useP3ShareCode(pageId ?? undefined);
  return (url) => withRefCode(url, q.data?.share_code, q.data?.disabled);
}
