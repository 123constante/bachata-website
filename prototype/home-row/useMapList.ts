// One filter for list and map: the picked day narrows the events before the real hook sees them.
import { useMemo } from 'react';
import { useMapList as real, type UseMapListOptions } from '../../src/modules/home-map/useMapList';
import { calendarDays } from '@/modules/home-map/mapListDerivations';
import type { MapEvent } from '@/modules/home-map/mapTypes';
import { usePickedDay } from './day';

export * from '../../src/modules/home-map/useMapList';

export function useMapList(events: MapEvent[], opts: UseMapListOptions) {
  const [day] = usePickedDay();
  const shown = useMemo(() => (day ? events.filter((e) => e.instance_date === day) : events), [events, day]);
  const allDays = useMemo(() => calendarDays(events), [events]);
  return { ...real(shown, opts), allDays };
}
