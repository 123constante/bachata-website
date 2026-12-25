import { useMemo } from 'react';
import { useEventPermissions } from '@/hooks/useEventPermissions';
import { buildEventPageModel, isHiddenEvent } from '@/modules/event-page/buildEventPageModel';
import { useEventPageQuery } from '@/modules/event-page/useEventPageQuery';
import { useFestivalDetailQuery } from '@/modules/event-page/useFestivalDetailQuery';
import { sniffIsFestival } from '@/modules/event-page/festivalEventQuery';

export const useEventPage = (eventId?: string | null, occurrenceId?: string | null) => {
  const query = useEventPageQuery(eventId, occurrenceId);
  // Published: nobody's rights change what the page shows, so nothing is asked (buildEventPageModel).
  const hidden = Boolean(query.data) && isHiddenEvent(query.data!.event);
  const { canEdit, isLoading: permissionLoading } = useEventPermissions(eventId ?? undefined, query.data?.event.createdBy ?? undefined, hidden);
  const awaitingPermission = hidden && !canEdit && permissionLoading;

  // Always call get_public_festival_detail_v2 -- the RPC runs for every
  // published event, not just festivals. The isFestival gate lives in sniffIsFestival
  // (shared with the /event/:id server loader so SSR prefetches exactly what
  // the client renders -- full rationale in festivalEventQuery.ts).
  const festivalQuery = useFestivalDetailQuery(eventId, Boolean(eventId));
  const isFestival = sniffIsFestival(query.data, festivalQuery.data);

  const pageModel = useMemo(() => {
    const model = buildEventPageModel({
      snapshot: query.data ?? null,
      canEdit,
      isLoading: query.isLoading || awaitingPermission,
      hasError: Boolean(query.error),
    });

    // The snapshot RPC builds lineup per-occurrence. If the event has no
    // calendar_occurrences (occurrence_effective=null), the lineup is empty.
    // Fall back to the event-level lineup from the festival detail query,
    // which reads event_program_people across all program items for the event.
    if (!model.lineup.hasAny && festivalQuery.data?.lineup && !isFestival) {
      const fl = festivalQuery.data.lineup;
      const groups = (
        [
          { key: 'teachers' as const, label: 'Teachers', items: fl.teachers },
          { key: 'djs' as const, label: 'DJs', items: fl.djs },
          { key: 'videographers' as const, label: 'Videographers', items: fl.videographers },
          { key: 'vendors' as const, label: 'Vendors', items: fl.vendors },
        ] as typeof model.lineup.groups
      ).filter((g) => g.items.length > 0);
      if (groups.length > 0) {
        return { ...model, lineup: { groups, hasAny: true } };
      }
    }

    return model;
  }, [canEdit, awaitingPermission, query.data, query.error, query.isLoading, festivalQuery.data, isFestival]);

  return {
    snapshot: query.data ?? null,
    pageModel,
    festivalDetail: festivalQuery.data ?? null,
    isFestival,
    // For standard events, expose the meta_data.program schedule as a fallback for the timeline.
    // Festivals use FestivalProgramSection instead.
    eventSchedule: !isFestival ? (festivalQuery.data?.schedule ?? null) : null,
    error: query.error ?? null,
    isLoading: query.isLoading || awaitingPermission,
  };
};
