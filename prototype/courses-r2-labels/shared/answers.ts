import { onRpc, onTable } from './rpc';
import { EVENTS, SOON, calendarRow } from './data';

onRpc('get_calendar_events_v2', (args) => {
  const a = args as { range_start: string; range_end: string };
  const from = a.range_start.slice(0, 10), to = a.range_end.slice(0, 10);
  return EVENTS.filter((e) => e.date >= from && e.date <= to).map(calendarRow);
});
onRpc('public_courses_starting_soon_v1', () => SOON);
onRpc('get_organiser_next_occurrences_v1', () => ['c2', 'w1', 'p1', 'cp1'].map((id) => {
  const e = EVENTS.find((x) => x.id === id)!;
  return { event_id: e.id, slug: null, name: e.name, poster_url: null, occurrence_id: `${e.id}-o`, next_start: `${e.date} 19:00:00+00` };
}));
onTable('organiser_profiles', () => []);
