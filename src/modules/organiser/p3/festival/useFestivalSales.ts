// Tickets sold on this festival, for the warning before Cancel.
import type { EventWorkspace } from '../../events/eventModel';
import { useSeriesTypes, useSummary } from '../tickets/data';
import { soldForNight } from '../v2/SoldSheet';

export function useFestivalSales(ws: EventWorkspace): { sold: number; checking: boolean } {
  const orgId = ws.organiserIds?.[0];
  const types = useSeriesTypes(orgId, ws.series.id, true);
  const summary = useSummary(orgId, true);
  return { sold: soldForNight(types.data ?? [], summary.data, null), checking: !!orgId && (types.isPending || summary.isPending) };
}
