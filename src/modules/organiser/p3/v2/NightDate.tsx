import type { EventWorkspace } from '../../events/eventModel';
import type { WorkspaceDate } from '../../shared/seriesModel';

/** Slot for moving the night's date, drawn above the timeline. Renders nothing today; a later brief fills it. */
export function NightDate(_props: { ws: EventWorkspace; date: WorkspaceDate; soldCount: number; onOpenTickets?: () => void }) {
  return null;
}
