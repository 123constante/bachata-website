import { RotateCw } from 'lucide-react';
// No './controls' import (for its focusRing): that is one more first-load request on /parties and /classes.

/** The one answer to "did this list fail?": null while loading, on success, and when a refetch
 *  failed over rows we still hold. A read paused with no signal never errors, so it is asked too. */
export const loadFailure = (q: { data?: unknown; isError?: boolean; fetchStatus?: string }): 'offline' | 'error' | null => {
  if (q.data !== undefined) return null;
  if (q.fetchStatus === 'paused') return 'offline';
  if (!q.isError) return null;
  return typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error';
};

/** Error state with a retry action. Distinct from the empty state so a failed
 *  load reads as "something broke, try again", not "nothing on". */
export function RetryNotice({ onRetry, message, failure }: { onRetry?: () => void; message?: string; failure?: 'offline' | 'error' | null }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <p className="text-sm text-muted-foreground">{message ?? (failure === 'offline' ? 'No signal' : <>We couldn&rsquo;t load events just now.</>)}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-bold text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}
