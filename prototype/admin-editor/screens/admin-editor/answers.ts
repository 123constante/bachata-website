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

// Raffle: on for every upcoming date; the choices in the raffle box are kept, so tapping them works.
let raffleAudience = 'new_only';
type Night = { on?: boolean; role?: string | null; winners?: number };
type RaffleArgs = { p_series_id?: string; p_occurrence_id: string; p_enabled: boolean; p_role: string | null; p_count: number; p_audience: string };
const raffleNights: Record<string, Night> = {};
// The whole-event switch, kept per series so a tap sticks (as the server does); until one is tapped, the scene decides.
const raffleSeriesOn: Record<string, boolean> = {};
const seriesOn = (s: ReturnType<typeof sceneBySeries>) => raffleSeriesOn[s.seriesId] ?? (s.raffle?.on !== false);
// The one night's series: the scene whose dates hold this occurrence id.
const sceneOfOcc = (id: string) => SCENES.find((x) => x.dates.some((d) => `occ-${d.date}` === id)) ?? SCENES[0];
// A locked raffle refuses every change to its nights, as the server does (reason raffle_locked).
const setNight = (id: string, patch: Night) => {
  if (sceneOfOcc(id).raffle?.locked) return { ok: false, reason: 'raffle_locked' };
  raffleNights[id] = { ...raffleNights[id], ...patch };
  return { ok: true };
};
onRpc('organiser_raffle_nights_v1', (args) => {
  const s = sceneBySeries((args as RaffleArgs | undefined)?.p_series_id);
  return {
    ok: true,
    series_id: s.seriesId,
    can_edit: true,
    role: 'owner',
    series_raffle_enabled: seriesOn(s),
    series_raffle_locked: s.raffle?.locked === true,
    series_raffle_audience: raffleAudience,
    series_raffle_audience_admin_set: s.raffle?.audienceByAdmin === true,
    nights: s.dates.map((d) => {
      const set = raffleNights[`occ-${d.date}`] ?? {};
      const on = !d.cancelled && (set.on ?? seriesOn(s));
      return {
        occurrence_id: `occ-${d.date}`, date: d.date, chip: d.cancelled ? 'cancelled' : on ? 'open' : 'off', raffle_on: on, can_set: !d.cancelled,
        entries_count: d.raffle ?? 0, winner_role: set.role ?? null, winners_count: set.winners ?? 1,
      };
    }),
  };
});
onRpc('organiser_raffle_night_set_v1', (a) => setNight((a as RaffleArgs).p_occurrence_id, { on: (a as RaffleArgs).p_enabled }));
onRpc('organiser_raffle_night_role_set_v1', (a) => setNight((a as RaffleArgs).p_occurrence_id, { role: (a as RaffleArgs).p_role }));
onRpc('organiser_raffle_night_winners_set_v1', (a) => setNight((a as RaffleArgs).p_occurrence_id, { winners: (a as RaffleArgs).p_count }));
// The whole-event switch. A locked raffle refuses the write, as the server does; the drawing's lock is read from the scene.
onRpc('organiser_raffle_series_set_v1', (a) => {
  const s = sceneBySeries((a as RaffleArgs).p_series_id);
  if (s.raffle?.locked) return { ok: false, reason: 'raffle_locked' };
  raffleSeriesOn[s.seriesId] = (a as RaffleArgs).p_enabled;
  return { ok: true };
});
// Who can win: the Bachata Calendar set it on some events, and the organiser cannot change those (reason admin_set).
onRpc('organiser_raffle_audience_set_v1', (a) => {
  const s = sceneBySeries((a as RaffleArgs).p_series_id);
  if (s.raffle?.audienceByAdmin) return { ok: false, reason: 'admin_set' };
  raffleAudience = (a as RaffleArgs).p_audience;
  return { ok: true };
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
