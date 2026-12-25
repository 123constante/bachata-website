import type { WallClock } from '@/lib/time/wallClock';
import { useEventPageQuery } from '@/modules/event-page/useEventPageQuery';
import type { EventWorkspace } from '../../events/eventModel';
import { publicPageOf } from '../data/eventPage';
import { festivalDays } from './festivalDays';

/**
 * Every day of a festival, or null for any other event (`firstDay` null). The workspace read carries no end, so the last day
 * comes from the public read; without a public page (or while loading / on error) only the first day is known.
 */
export function useFestivalDays(ws: EventWorkspace, firstDay: string | null | undefined): string[] | null {
  const pub = !!firstDay && !!publicPageOf(ws).href;
  const read = useEventPageQuery(pub ? ws.series.id : null);
  const endsAt: WallClock | string | null = pub && !read.isError ? read.data?.occurrenceEffective?.endsAt ?? null : null;
  return firstDay ? festivalDays(firstDay, endsAt) : null;
}
