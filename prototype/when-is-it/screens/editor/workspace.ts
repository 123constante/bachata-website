// MOCKUP ONLY. Made-up event workspace for the real EditorV2 page, built from one scene in data.ts.
// Shapes follow src/modules/organiser/events/eventModel.ts (EventWorkspace) and shared/seriesModel.ts (WorkspaceDate).
// Nothing here is a real person or event. Nothing is sent: the page reads these values in memory.
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import type { WorkspaceDate } from '@/modules/organiser/shared/seriesModel';
import { TODAY } from '../../shared/dates';
import type { Scene } from './data';

const dateRow = (iso: string, status: string, booked: boolean): WorkspaceDate => ({
  id: `d-${iso}`,
  occurrence_date: iso,
  lifecycle_status: status,
  version: 1,
  has_override: false,
  override_keys: [],
  session_overrides_count: 0,
  added_sessions_count: 0,
  materialised_start_utc: null,
  added_by_hand: false,
  removable: true,
  tickets_sold: booked ? 3 : 0,
  going: 0,
  guest_list: 0,
  block_no: null,
});

export function workspaceFor(scene: Scene): EventWorkspace {
  const cancelledDates = new Set(scene.cancelled.map((c) => c.date));
  const rows = [
    ...scene.last.map((d) => dateRow(d, 'scheduled', false)),
    ...scene.coming.map((d) => dateRow(d, cancelledDates.has(d) ? 'cancelled' : 'scheduled', scene.booked.includes(d))),
  ];
  // Weekly and monthly: the rule the sheet shows. Picked dates: no rule (the one-date-at-a-time path).
  const rule = scene.answer === 'week'
    ? { mode: 'weekly', interval: 1, weekdays: [scene.wd ?? 6], end: { kind: 'none' } }
    : scene.answer === 'month'
      ? { mode: 'monthly', interval: 1, weekday: scene.wd ?? 6, nths: scene.nths ?? [], end: { kind: 'none' } }
      : null;
  const upcoming = scene.coming.filter((d) => !cancelledDates.has(d)).length;
  return {
    series: {
      id: 'demo-series',
      version: 1,
      format: 'recurring',
      name: 'Example Saturday Social',
      lifecycle_status: scene.paused ? 'paused' : 'live',
      recurrence_rule: rule,
      default_venue_id: null,
      default_city_id: null,
      default_description: 'A Saturday social. Made-up event for the drawing.',
      default_cover_image_url: null,
      default_ticket_url: null,
      default_local_start_time: '20:00',
      default_duration: null,
      passes: null,
      payment_methods: null,
      default_start_date: scene.coming[0] ?? TODAY,
      created_at: null,
    },
    hasSessions: false,
    firstSessionStart: null,
    dates: rows,
    extra_coming: scene.answer === 'pick' ? scene.coming.length : undefined,
    extra_cap: 10,
    musicStyles: ['Bachata'],
    gallery: [],
    videoUrls: [],
    endedOn: null,
    pausedOn: scene.paused ? TODAY : null,
    backOn: null,
    removed_dates: [],
    hasMore: false,
    total: rows.length,
    level: null,
    program: [],
    organiserIds: [],
    groupChatUrl: null,
    classCount: upcoming,
    lastClassDate: scene.last[scene.last.length - 1] ?? null,
    dateCounts: { upcoming, past: scene.last.length, cancelled: cancelledDates.size },
    nextBefore: null,
  } as unknown as EventWorkspace;
}
