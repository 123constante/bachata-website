import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { WhenIsItSheet } from '@/modules/organiser/p3/v2/WhenIsItSheet';

/** The event page's own "When is it?" sheet, opened from Home or My events: the event is read first, then the sheet is drawn. */
export default function WhenPromptSheet({ seriesId, today, onClose }: { seriesId: string; today: string; onClose: () => void }) {
  const q = useEventWorkspace(seriesId);
  const { isAdmin } = useIsAdmin();
  if (q.data) return <WhenIsItSheet ws={q.data} today={today} viewer={isAdmin ? 'admin' : 'organiser'} onClose={onClose} />;
  return (
    <V2Sheet open title="When is your next one?" onClose={onClose} closeWord="Close" className="cn1 vf">
      <div className="nb-root vf-body">
        {q.isError ? (
          <>
            <p className="vf-err" role="alert">We could not load your dates.</p>
            <button type="button" className="cn1-ghost" onClick={() => void q.refetch()}>Try again</button>
          </>
        ) : <p className="vf-help" role="status">Loading your dates&hellip;</p>}
      </div>
    </V2Sheet>
  );
}
