import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { getViewerSession } from '@/lib/viewerSession';
import { flags } from '@/lib/featureFlags';
import { refCodeForTracking } from '@/lib/refCode';
import { referrerHostForTracking } from '@/lib/entryReferrer';

export function useRecordEventView(
  eventId: string | null | undefined,
  source: string = 'public_event_page',
  occurrenceId?: string | null,
): void {
  useEffect(() => {
    // Event view tracking is disabled during Phase 1 IO optimization.
    // Re-enable once analytics are moved to external storage (Phase 2).
    if (!flags.enableEventTracking) return;

    if (!eventId) return;

    // Skip automated/headless agents. The build-time prerenderer (Playwright /
    // Puppeteer set navigator.webdriver) holds event pages open well past the 3s
    // timer, which would otherwise log ~one fake view per prerendered page nightly.
    if (typeof navigator !== 'undefined' && navigator.webdriver) return;

    const sessionId = getViewerSession();
    if (!sessionId) return;

    // 3s delay filters bounced visits and most automated fetchers that do not
    // execute timers long enough to reach this point.
    const timer = setTimeout(() => {
      const refCode = refCodeForTracking();
      const referrerHost = flags.referrerCapture ? referrerHostForTracking() : null;
      void supabase
        .rpc('record_event_view_v1', {
          p_event_id: eventId,
          p_viewer_session_id: sessionId,
          p_source: source,
          p_user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
          ...(occurrenceId ? { p_occurrence_id: occurrenceId } : {}),
          ...(refCode ? { p_ref_code: refCode } : {}),
          ...(referrerHost ? { p_referrer_host: referrerHost } : {}),
        })
        .then(() => undefined, () => undefined);
    }, 3000);

    return () => clearTimeout(timer);
  }, [eventId, source, occurrenceId]);
}
