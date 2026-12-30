// Tickets sold on this festival, for the warning before Cancel. 0 until the sales have loaded: the warning
// then shows no count, and Cancel still works.
import type { EventWorkspace } from '../../events/eventModel';
import { useSeriesTypes, useSummary } from '../tickets/data';
import { soldForNight } from '../v2/SoldSheet';

export function useFestivalSales(ws: EventWorkspace): number {
  const orgId = ws.organiserIds?.[0];
  const types = useSeriesTypes(orgId, ws.series.id, true);
  const summary = useSummary(orgId, true);
  return soldForNight(types.data ?? [], summary.data, null);
}
