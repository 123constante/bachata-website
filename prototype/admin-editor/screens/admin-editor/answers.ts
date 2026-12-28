// MOCKUP ONLY. The database answers the REAL screens read, with made-up data (shared/rpc.ts registers them).
// Anything not answered here returns null (the harness default); a screen that needs more says so in the report.
import { onRpc } from '../../shared/rpc';
import { SCENES, sceneBySeries, workspaceRaw } from './data';

// The admin check the website asks (useIsAdmin): yes, for this drawing's admin session.
onRpc('admin_is_admin', () => true);

// The editor's one read: the event with its dates. Keyed by the series id in the route.
onRpc('admin_event_workspace_p5', (args) => {
  const seriesId = (args as { p_series_id?: string } | undefined)?.p_series_id;
  return workspaceRaw(sceneBySeries(seriesId));
});

// The organiser home: empty for an admin (today's behaviour, the gap in the spec: admin has no pages of their own).
onRpc('organiser_home_v1', () => ({ today: '', organisers: [] }));

// Raffle: every upcoming date open to set, raffle off.
onRpc('organiser_raffle_nights_v1', (args) => {
  const s = sceneBySeries((args as { p_series_id?: string } | undefined)?.p_series_id);
  return {
    ok: true,
    series_id: s.seriesId,
    can_edit: true,
    nights: s.dates.map((d) => ({ occurrence_id: `occ-${d.date}`, date: d.date, chip: d.cancelled ? 'cancelled' : 'open', raffle_on: false, can_set: !d.cancelled })),
  };
});

// One date's classes and parties: none yet.
onRpc('organiser_get_occurrence_programme_v1', (args) => {
  const id = (args as { p_occurrence_id?: string } | undefined)?.p_occurrence_id ?? '';
  const date = id.replace(/^occ-/, '');
  const s = SCENES.find((x) => x.dates.some((d) => d.date === date));
  return { occurrence_id: id, series_id: s?.seriesId ?? null, occurrence_date: date, version: 1, editable: true, sessions: [], session_people: [] };
});

// "When is it?" asks what a change of rule would take off (and would save): nothing comes off in the drawing.
onRpc('event_command_batch_p5', (args) => ({
  results: ((args as { p_items?: unknown[] } | undefined)?.p_items ?? []).map(() => ({ data: { will_remove: [], will_cancel_booked: [] } })),
}));

onRpc('organiser_series_history_v1', () => ({
  items: [
    { at: '2026-12-30T18:10:00Z', kind: 'occurrence.cancel', label: 'Cancelled a date', who: 'you', date: '2027-01-23', fields: [] },
    { at: '2026-12-20T09:00:00Z', kind: 'series.update', label: 'Changed the description', who: 'a co-host', date: null, fields: ['description'] },
    { at: '2026-11-01T12:00:00Z', kind: 'series.create', label: 'Event created', who: 'the Bachata team', date: null, fields: [] },
  ],
  has_more: false,
  next_before: null,
}));
