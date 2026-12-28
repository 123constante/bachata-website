import { splitLineNames } from '@/lib/tubeLineColour';
import { resolveTransportMode } from '@/lib/transportMode';
import { stationTypeOf } from '@/lib/venueFacts';

export interface VenueStation {
  station: string;
  lines: string[];
  walkMinutes: number | null;
  mode: string | null;
  /** 'Underground', 'Rail', ...; '' when the saved lines and mode do not say. */
  type: string;
}

/** Every saved station (`venues.transport_json.nearest_stations`), nearest first: walks, then rides, no minutes last in each. */
export function venueStations(raw: unknown): VenueStation[] {
  const list = (raw as { nearest_stations?: unknown } | null | undefined)?.nearest_stations;
  if (!Array.isArray(list)) return [];
  const rides = (s: VenueStation) => (resolveTransportMode(s.mode).isWalk ? 0 : 1);
  return list
    .map((s) => {
      const lines = (Array.isArray(s?.line_names) ? s.line_names : []).filter((l: unknown): l is string => typeof l === 'string' && l.length > 0).flatMap(splitLineNames);
      const minutes = s?.walking_distance_minutes;
      const mode = typeof s?.mode === 'string' ? s.mode : null;
      return {
        station: typeof s?.station === 'string' ? s.station.trim() : '',
        lines,
        // The event page's reader turns a missing number into 0.
        walkMinutes: typeof minutes === 'number' && minutes > 0 ? minutes : null,
        mode,
        type: stationTypeOf(lines, mode),
      };
    })
    .filter((s) => s.station)
    .sort((a, b) => rides(a) - rides(b) || (a.walkMinutes ?? 999) - (b.walkMinutes ?? 999));
}

/** "Lantern Cross, Underground, about 4 min walk". Parts nobody saved are left out. */
export function stationLine(s: VenueStation): string {
  const about = s.walkMinutes ? `about ${s.walkMinutes} min ${resolveTransportMode(s.mode).isWalk ? 'walk' : 'away'}` : '';
  return [s.station, s.type, about].filter(Boolean).join(', ');
}

export function transportNotes(raw: unknown): string | null {
  const notes = (raw as { notes?: unknown } | null | undefined)?.notes;
  return typeof notes === 'string' ? notes.trim() || null : null;
}
