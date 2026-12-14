import type { QueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { parseEventWorkspace } from '../../../events/eventModel';
import { occurrenceProgrammeQueryKey } from '../../../shared/selfServeApi';
import { raffleNightsQueryKey } from '../../events/raffle/raffleApi';
import { unclaimedKey } from '../../v2/ClassInvites';

/**
 * Data for the ev-d-* cases of the event fixture page (the date screens: list, a date, its sheets, past dates, repeats).
 * Each case starts from a normal page and the taps in eventDatesTaps.json (real app controls) bring up the frame. A frame that
 * follows a save (changed, changed-list, undo-ask, date-saved, repeats-saved) is seeded as the state after the save: data or router state, never a server.
 * Two cases are walked through their save (datesRpc answers it, never a server): ev-d-date-saved (the date write, then the workspace read with the new date)
 * and ev-d-undone (seeded changed like ev-d-undo-ask; the undo write, then the reads after it, answer the undone state).
 */
export const DATE_CASES = [
  'ev-d-list', 'ev-d-date', 'ev-d-date-later', 'ev-d-every', 'ev-d-past-date', 'ev-d-past-events', 'ev-d-scope-sheet', 'ev-d-changed', 'ev-d-changed-list',
  'ev-d-undo-ask', 'ev-d-undone', 'ev-d-one-date-page', 'ev-d-date-sheet', 'ev-d-date-empty', 'ev-d-date-saved', 'ev-d-repeats', 'ev-d-repeats-warn', 'ev-d-repeats-saved',
] as const;
export type DateCase = (typeof DATE_CASES)[number];
export const isDateCase = (c: string): c is DateCase => (DATE_CASES as readonly string[]).includes(c);

/** What eventFixture.tsx hands over (its own builders), so this file stays data only. */
export interface DatesCtx {
  BF: string; WS: string; FRIDAYS: string[]; RULE: unknown;
  homeRow: (id: string, name: string, life: string, dates: string[]) => Record<string, unknown>;
  workspaceOf: (id: string, name: string, format: 'recurring' | 'one_off', dates: string[], life: string) => unknown;
  rows: { sun: unknown; xmas: unknown; past: unknown };
  seedNight: (qc: QueryClient, sid: string, i: number) => void;
}

const CHANGED: ReadonlySet<DateCase> = new Set(['ev-d-changed', 'ev-d-changed-list', 'ev-d-undo-ask', 'ev-d-undone']);
const ONE: ReadonlySet<DateCase> = new Set(['ev-d-one-date-page', 'ev-d-date-sheet', 'ev-d-date-empty', 'ev-d-date-saved']);
/** The Mondays of the repeats-saved frame (the page reads "Weekly on <weekday of the picked date>"). */
const MONDAYS = ['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11'];

/** Where the page starts: a page case lands on its event page, everything else on My events (the taps go from there). */
export function datesStart(c: DateCase, ctx: Pick<DatesCtx, 'BF' | 'WS'>): string | null {
  if (c === 'ev-d-repeats-saved') return `${ctx.BF}?tab=every`;
  return null;
}
/** Router state the list arrives with (the Finished block of an event that was just ended). */
export const datesState = (c: DateCase, bf: string): Record<string, string> | undefined => (c === 'ev-d-past-events' ? { p3Finished: bf } : undefined);

/** The My events rows of a case. */
export function datesRows(c: DateCase, ctx: DatesCtx): unknown[] {
  const bfDates = c === 'ev-d-repeats-saved' ? MONDAYS : ctx.FRIDAYS;
  const bf = ctx.homeRow(ctx.BF, 'Bachata Fridays', c === 'ev-d-past-events' ? 'ended' : 'live', bfDates);
  if (CHANGED.has(c)) bf.next_dates = (bf.next_dates as Array<Record<string, unknown>>).map((n) => (n.occurrence_date === '2026-12-11' ? { ...n, has_own_changes: true } : n));
  if (ONE.has(c)) return [bf, ctx.rows.sun, ctx.homeRow(ctx.WS, 'Winter social', 'live', ['2026-12-19'])];
  return [bf, ctx.rows.sun, ctx.rows.xmas, ctx.rows.past];
}

/** Seeds one case's reads on top of the base cache. */
export function seedDates(qc: QueryClient, c: DateCase, ctx: DatesCtx) {
  const { BF, WS } = ctx;
  ctx.seedNight(qc, BF, 5);
  // The series' nights as the raffle read lists them: three past (Dec 4 has a winner), two coming.
  const night = (i: number, over: Record<string, unknown>) => ({ occurrenceId: `${BF}-${i}`, date: ctx.FRIDAYS[i], startLocal: '20:00', cutoffTime: '02:00', chip: 'open', raffleOn: true, entries: 12, locked: false, winner: null, canSet: true, refuseReason: null, ...over });
  qc.setQueryData(raffleNightsQueryKey(BF), { kind: 'ok', read: {
    seriesId: BF, canEdit: true, role: 'owner', viewOnlyReason: null, seriesEnabled: true, adminLocked: false, audience: 'new_only', audienceAdminSet: false,
    nights: [
      night(1, { chip: 'past', entries: 0 }), night(2, { chip: 'past', entries: 0 }),
      night(3, { chip: 'drawn', locked: true, winner: { firstName: 'Ana', drawnAt: '2026-12-05T01:00:00Z', entriesAtDraw: 12 } }),
      night(4, {}), night(5, {}),
    ],
  } });
  // The past date sheet's count (Sold 38, Came in 31).
  qc.setQueryData(['organiser-past-night-count', BF, `${BF}-3`], { cameIn: 31, ticketsSold: 38 });
  if (CHANGED.has(c)) {
    // After the save: Fri 11 Dec has its own programme (the Beginners class at Improver level).
    const prog = qc.getQueryData<{ sessions: Array<Record<string, unknown>> }>(occurrenceProgrammeQueryKey(`${BF}-4`));
    if (prog) qc.setQueryData(occurrenceProgrammeQueryKey(`${BF}-4`), { ...prog, sessions: prog.sessions.map((s) => (s.series_item_id === 'fx-it-beg' ? { ...s, level_keys: ['improver'] } : s)) });
  }
  if (c === 'ev-d-date-saved') {
    // The page starts on the one date of 19 Dec (the normal seed); the save is answered by datesRpc, which returns 9 Jan.
    // raffleNewDate: the raffle night follows the saved date (the tile reads its entries by date: 12, not a dash).
    const raffle = qc.getQueryData<{ kind: string; read: { nights: Array<Record<string, unknown>> } }>(raffleNightsQueryKey(WS));
    if (raffle) qc.setQueryData(raffleNightsQueryKey(WS), { ...raffle, read: { ...raffle.read, nights: raffle.read.nights.map((n) => ({ ...n, date: '2027-01-09' })) } });
  }
  // Sofia's "Not claimed" tag on every Monday date (seedNight seeds it only for the Fridays' nights).
  if (c === 'ev-d-repeats-saved') MONDAYS.forEach((_, i) => qc.setQueryData(unclaimedKey(`${BF}-${i}`, ['fx-p-ana', 'fx-p-marco', 'fx-p-sofia', 'fx-p-james']), [{ profile_id: 'fx-p-sofia', link_sent_at: null }]));
  // withoutMarco: Marco is only a pending invite here, never a session person of the Beginners class (a real invite adds no session person).
  if (c === 'ev-d-scope-sheet') {
    const noMarco = (people: Array<{ profile_id: string }>) => people.filter((p) => p.profile_id !== 'fx-p-marco');
    for (const i of [4, 5]) {
      const prog = qc.getQueryData<{ sessionPeople: Array<{ series_item_id: string; people: Array<{ profile_id: string }> }> }>(occurrenceProgrammeQueryKey(`${BF}-${i}`));
      if (prog) qc.setQueryData(occurrenceProgrammeQueryKey(`${BF}-${i}`), { ...prog, sessionPeople: prog.sessionPeople.map((l) => (l.series_item_id === 'fx-it-beg' ? { ...l, people: noMarco(l.people) } : l)) });
      // The "Not claimed" key is built from the teacher ids, so it follows the new list (seedNight seeded the old one with Marco).
      qc.setQueryData(unclaimedKey(`${BF}-${i}`, ['fx-p-ana', 'fx-p-sofia', 'fx-p-james']), [{ profile_id: 'fx-p-sofia', link_sent_at: null }]);
    }
  }
  const patch = (fn: (raw: { series: { series: Record<string, unknown> }; occurrences: Array<Record<string, unknown>> }) => void, dates: string[]) => {
    const raw = ctx.workspaceOf(BF, 'Bachata Fridays', 'recurring', dates, 'live') as Parameters<typeof fn>[0];
    fn(raw);
    qc.setQueryData(eventWorkspaceQueryKey(BF), parseEventWorkspace(raw));
  };
  if (c === 'ev-d-scope-sheet') patch((raw) => {
    const prog = (raw.series as unknown as { program: Array<{ sections: Array<{ items: Array<{ item: { id: string }; people: Array<{ profile_id: string }> }> }> }> }).program;
    for (const it of prog[0].sections[0].items) if (it.item.id === 'fx-it-beg') it.people = it.people.filter((p) => p.profile_id !== 'fx-p-marco');
  }, ctx.FRIDAYS);
  if (CHANGED.has(c)) patch((raw) => { raw.occurrences[4] = { ...raw.occurrences[4], has_override: true, session_overrides_count: 1 }; }, ctx.FRIDAYS);
  // Fri 18 Dec has its own changes: a new repeat would remove it.
  if (c === 'ev-d-repeats-warn') patch((raw) => { raw.occurrences[5] = { ...raw.occurrences[5], has_override: true, override_keys: ['venue_id'] }; }, ctx.FRIDAYS);
  if (c === 'ev-d-repeats-saved') patch((raw) => { raw.series.series.recurrence_rule = { ...(ctx.RULE as object), weekdays: [1] }; raw.series.series.default_start_date = MONDAYS[0]; }, MONDAYS);
}

/** What the fake client keeps between calls: whether the case's write has happened yet. */
export interface DatesRpcState { written: boolean }
const NEW_DATE = '2027-01-09';

/**
 * Local answers for the two walked-through cases (ev-d-date-saved, ev-d-undone). Returns the rpc result, or null to let the stub's default apply.
 * A write answers success and flips state.written; the reads after it return the new state. Nothing reaches a server.
 */
export function datesRpc(c: DateCase, fn: string, state: DatesRpcState, qc: QueryClient, ctx: DatesCtx): { data: unknown; error: null } | null {
  const ok = (data: unknown) => ({ data, error: null });
  const isWrite = fn === 'series_command_p5' || fn === 'occurrence_command_p5' || fn === 'organiser_set_occurrence_programme_v1';
  if (c === 'ev-d-date-saved') {
    if (isWrite) { state.written = true; return ok({ ok: true, new_version: 8 }); }
    if (fn === 'admin_event_workspace_p5' && state.written) return ok(ctx.workspaceOf(ctx.WS, 'Winter social', 'one_off', [NEW_DATE], 'live'));
    return null;
  }
  if (c !== 'ev-d-undone') return null;
  if (fn === 'organiser_set_occurrence_programme_v1') { state.written = true; return ok({ ok: true, changed: true, version: 2, sessions: [] }); }
  if (isWrite) { state.written = true; return ok({ ok: true, new_version: 8 }); }
  const occ = `${ctx.BF}-4`;
  if (fn === 'organiser_get_occurrence_programme_v1') {
    const prog = qc.getQueryData<{ sessions: Array<Record<string, unknown>>; sessionPeople: unknown[]; version: number }>(occurrenceProgrammeQueryKey(occ));
    if (!prog) return null;
    const sessions = state.written ? prog.sessions.map((s) => (s.series_item_id === 'fx-it-beg' ? { ...s, level_keys: ['beginner'] } : s)) : prog.sessions;
    return ok({ occurrence_id: occ, series_id: ctx.BF, occurrence_date: ctx.FRIDAYS[4], version: prog.version, editable: true, not_editable_reason: null, sessions, session_people: prog.sessionPeople });
  }
  if (fn === 'event_view_p5') return ok({ event: {}, occurrence: { id: occ, date: ctx.FRIDAYS[4], version: 1, lifecycle_status: 'scheduled' }, schedule: { local_start_time: '20:00', local_end_time: '02:00' }, program: [], added_sessions: [] });
  if (fn === 'admin_event_workspace_p5' && state.written) return ok(ctx.workspaceOf(ctx.BF, 'Bachata Fridays', 'recurring', ctx.FRIDAYS, 'live'));
  return null;
}
