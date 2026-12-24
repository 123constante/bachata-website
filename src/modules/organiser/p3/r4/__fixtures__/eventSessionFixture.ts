import type { QueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { parseEventWorkspace } from '../../../events/eventModel';
import { occurrenceProgrammeQueryKey } from '../../../shared/selfServeApi';
import { unclaimedKey } from '../../v2/ClassInvites';

/**
 * Data for the ev-s-* cases of the event fixture page (the session sheet and the night timeline that opens it: docs/briefs/ev-sessions-fixtures-a-frames.md).
 * Every case starts on Bachata Fridays (the night of Fri 11 Dec, or the "every" tab) and the taps in eventSessionTaps.json (real app controls)
 * bring up the frame. Frames that follow a save (ev-s-added, ev-s-not-running, ev-s-not-running-sheet, ev-s-removed) are walked through it:
 * sessionRpc answers the write locally and the reads after it return the state after the save. A read before any write stays pending, so nothing reaches a network.
 * Not covered: ev-s-empty (no case: the app disables Remove on the last session, so "remove three times" never empties the event, and it has no
 * "Nothing on the event yet" words). Words the app draws differently from the frames are listed in the commit body.
 */
export const SESSION_CASES = [
  'ev-s-add', 'ev-s-add-party', 'ev-s-add-performance', 'ev-s-add-masterclass', 'ev-s-added', 'ev-s-edit-class', 'ev-s-edit-class-invites',
  'ev-s-edit-party', 'ev-s-edit-every', 'ev-s-edit-rooms', 'ev-s-rooms-timeline', 'ev-s-not-running', 'ev-s-not-running-sheet', 'ev-s-removed',
] as const;
export type SessionCase = (typeof SESSION_CASES)[number];
export const isSessionCase = (c: string): c is SessionCase => (SESSION_CASES as readonly string[]).includes(c);

/** What eventFixture.tsx hands over (its own builders), so this file stays data only. */
export interface SessionCtx {
  BF: string; FRIDAYS: string[];
  workspaceOf: (id: string, name: string, format: 'recurring' | 'one_off', dates: string[], life: string) => unknown;
}

/** Where the page starts: the Every tab for the two every-date frames, the night of Fri 11 Dec for the rest. */
export const sessionStart = (c: SessionCase, ctx: Pick<SessionCtx, 'BF'>): string => (c === 'ev-s-edit-every' || c === 'ev-s-removed' ? `${ctx.BF}?tab=every` : ctx.BF);

const VENUE = 'fx-ses-venue';
const ROOMS = [{ id: 'fx-room-main', name: 'Main room' }, { id: 'fx-room-studio', name: 'Studio' }];
const twoRooms = (c: SessionCase) => c === 'ev-s-edit-rooms' || c === 'ev-s-rooms-timeline';
const who = (id: string, name: string, type = 'teacher') => ({ profile_id: id, display_name: name, profile_type: type, role: type === 'dj' ? 'djing' : 'teaching', level: null });
const item = (id: string, type: string, title: string, start: string, end: string, levels: string[], room: string, people: unknown[]) =>
  ({ item: { id, type, title, start_time: start, end_time: end, level_keys: levels, venue_room_id: room }, people });
/** The two-room night: Beginners class (Ana, Marco) in the Main room and Sensual class (Sofia) in the Studio 20:00-21:00, Social 21:00-02:00 with DJ Leo. */
const twoRoomProgram = (id: string) => [{ day: { id: `${id}-d` }, sections: [
  { section: { id: `${id}-sc`, kind: 'classes' }, items: [
    item('fx-it-beg', 'class', 'Beginners class', '20:00', '21:00', ['beginner'], ROOMS[0].id, [who('fx-p-ana', 'Ana')]),
    item('fx-it-sen', 'class', 'Sensual class', '20:00', '21:00', ['intermediate'], ROOMS[1].id, [who('fx-p-sofia', 'Sofia')]),
  ] },
  { section: { id: `${id}-sp`, kind: 'party' }, items: [item('fx-it-soc', 'party', 'Social', '21:00', '02:00', [], ROOMS[0].id, [who('fx-p-leo', 'DJ Leo', 'dj')])] },
] }];
const wireOf = (id: string, type: string, title: string, start: string, end: string, levels: string[], room: string, people: Array<[string, string]>) => ({
  session: { series_item_id: id, type, title, start_time: `${start}:00`, end_time: `${end}:00`, level_keys: levels, venue_room_id: room },
  line: { series_item_id: id, people: people.map(([pid, name]) => ({ profile_id: pid, display_name: name, role: pid === 'fx-p-leo' ? 'djing' : 'teaching' })) },
});

type Prog = { occurrenceId: string; version: number; sessions: Array<Record<string, unknown>>; sessionPeople: Array<Record<string, unknown>>; [k: string]: unknown };

/** Seeds one case's reads on top of the base cache (the base night, its invites and "Not claimed" are the existing ones). */
export function seedSession(qc: QueryClient, c: SessionCase, ctx: SessionCtx) {
  const occ = `${ctx.BF}-4`;
  // The class sheet reads its saved teachers in one go (TeacherRow): Sofia is not claimed, so her row says so and offers the WhatsApp invite.
  // One seed per teacher list a fixture class can hold.
  for (const ids of [['fx-p-sofia'], ['fx-p-sofia', 'fx-p-james']]) qc.setQueryData(unclaimedKey(occ, ids), [{ profile_id: 'fx-p-sofia', link_sent_at: null }]);
  // Real data: Marco is only a pending invite on the Beginners class, never one of its stored people (an invite adds no person until it is accepted).
  const noMarco = (people: Array<{ profile_id: string }>) => people.filter((p) => p.profile_id !== 'fx-p-marco');
  // Same for James on the Improvers class in the invites case: his invite is expired, so he is not a stored person.
  const noJames = c === 'ev-s-edit-class-invites';
  const dropJames = (people: Array<{ profile_id: string }>) => (noJames ? people.filter((p) => p.profile_id !== 'fx-p-james') : people);
  ctx.FRIDAYS.forEach((_, i) => {
    const key = occurrenceProgrammeQueryKey(`${ctx.BF}-${i}`);
    const p = qc.getQueryData<Prog>(key);
    if (p) qc.setQueryData(key, { ...p, sessionPeople: p.sessionPeople.map((l) => (l.series_item_id === 'fx-it-beg' ? { ...l, people: noMarco(l.people as Array<{ profile_id: string }>) } : l.series_item_id === 'fx-it-imp' ? { ...l, people: dropJames(l.people as Array<{ profile_id: string }>) } : l)) });
    const ids = twoRooms(c) ? ['fx-p-ana', 'fx-p-sofia'] : noJames ? ['fx-p-ana', 'fx-p-sofia'] : ['fx-p-ana', 'fx-p-sofia', 'fx-p-james'];
    qc.setQueryData(unclaimedKey(`${ctx.BF}-${i}`, ids), [{ profile_id: 'fx-p-sofia', link_sent_at: null }]);
    // The Every tab shows the invite that holds for every date: Marco's is forward.
    if (c === 'ev-s-edit-every') {
      const inv = qc.getQueryData<Array<Record<string, unknown>>>(['class-invites', `${ctx.BF}-${i}`]);
      if (inv) qc.setQueryData(['class-invites', `${ctx.BF}-${i}`], inv.map((x) => (x.display_name === 'Marco' ? { ...x, forward: true } : x)));
    }
  });
  const stripWs = (raw: { series: { program: Array<{ sections: Array<{ items: Array<{ item: { id: string }; people: Array<{ profile_id: string }> }> }> }> } }) => {
    for (const it of raw.series.program[0].sections[0].items) { if (it.item.id === 'fx-it-beg') it.people = noMarco(it.people); if (it.item.id === 'fx-it-imp') it.people = dropJames(it.people); }
  };
  if (!twoRooms(c)) {
    const raw = ctx.workspaceOf(ctx.BF, 'Bachata Fridays', 'recurring', ctx.FRIDAYS, 'live') as Parameters<typeof stripWs>[0];
    stripWs(raw);
    qc.setQueryData(eventWorkspaceQueryKey(ctx.BF), parseEventWorkspace(raw));
  }
  if (!twoRooms(c)) return;
  const list = [
    wireOf('fx-it-beg', 'class', 'Beginners class', '20:00', '21:00', ['beginner'], ROOMS[0].id, [['fx-p-ana', 'Ana']]),
    wireOf('fx-it-sen', 'class', 'Sensual class', '20:00', '21:00', ['intermediate'], ROOMS[1].id, [['fx-p-sofia', 'Sofia']]),
    wireOf('fx-it-soc', 'party', 'Social', '21:00', '02:00', [], ROOMS[0].id, [['fx-p-leo', 'DJ Leo']]),
  ];
  const prog = qc.getQueryData<Prog>(occurrenceProgrammeQueryKey(occ));
  if (prog) qc.setQueryData(occurrenceProgrammeQueryKey(occ), { ...prog, sessions: list.map((x) => x.session), sessionPeople: list.map((x) => x.line) });
  qc.setQueryData(['p3-venue-rooms', VENUE], ROOMS);
  const raw = ctx.workspaceOf(ctx.BF, 'Bachata Fridays', 'recurring', ctx.FRIDAYS, 'live') as { series: { program: unknown; series: { default_venue_id?: string } } };
  raw.series.program = twoRoomProgram(ctx.BF);
  stripWs(raw as unknown as Parameters<typeof stripWs>[0]);
  raw.series.series.default_venue_id = VENUE;
  qc.setQueryData(eventWorkspaceQueryKey(ctx.BF), parseEventWorkspace(raw));
}

export interface SessionRpcState { written: boolean }
export const newSessionState = (): SessionRpcState => ({ written: false });

/** The night's programme after the save a case walks through: ev-s-added gains a Class 8pm-9pm for this date only, the two not-running frames skip the Beginners class. */
function afterSave(c: SessionCase, prog: Prog): Prog {
  if (c === 'ev-s-added') {
    return { ...prog, version: prog.version + 1,
      sessions: [...prog.sessions, { added_session_id: 'fx-add-1', type: 'class', title: 'Class', start_time: '20:00:00', end_time: '21:00:00', level_keys: [] }],
      sessionPeople: [...prog.sessionPeople, { added_session_id: 'fx-add-1', people: [] }] };
  }
  return { ...prog, version: prog.version + 1, sessions: prog.sessions.map((s) => (s.series_item_id === 'fx-it-beg' ? { ...s, removed: true } : s)) };
}

/** Local answer to the writes of the four save cases, and to the reads after them. Null for anything else (the stub's default applies). */
export function sessionRpc(c: SessionCase, fn: string, args: unknown, state: SessionRpcState, qc: QueryClient, ctx: SessionCtx): { data: unknown; error: null } | null {
  const ok = (data: unknown) => ({ data, error: null });
  const occ = `${ctx.BF}-4`;
  if (c === 'ev-s-added' || c === 'ev-s-not-running' || c === 'ev-s-not-running-sheet') {
    if (fn === 'organiser_set_occurrence_programme_v1') {
      const prog = qc.getQueryData<Prog>(occurrenceProgrammeQueryKey(occ));
      if (!prog || state.written) return null;
      state.written = true;
      qc.setQueryData(occurrenceProgrammeQueryKey(occ), afterSave(c, prog));
      return ok({ ok: true, changed: true, version: prog.version + 1, sessions: [] });
    }
    if (fn === 'organiser_get_occurrence_programme_v1' && state.written) {
      const prog = qc.getQueryData<Prog>(occurrenceProgrammeQueryKey(occ));
      return prog ? ok({ occurrence_id: occ, series_id: ctx.BF, occurrence_date: ctx.FRIDAYS[4], version: prog.version, editable: true, not_editable_reason: null, sessions: prog.sessions, session_people: prog.sessionPeople }) : null;
    }
    return null;
  }
  if (c === 'ev-s-removed') {
    const kind = (args as { p_envelope?: { command?: { kind?: string } } })?.p_envelope?.command?.kind;
    if (fn === 'series_command_p5' && kind === 'series.set_program') { state.written = true; return ok({ ok: true, new_version: 8 }); }
    if (fn === 'admin_event_workspace_p5' && state.written) {
      const raw = ctx.workspaceOf(ctx.BF, 'Bachata Fridays', 'recurring', ctx.FRIDAYS, 'live') as { series: { program: Array<{ sections: Array<{ section: { kind: string } }> }> } };
      raw.series.program[0].sections = raw.series.program[0].sections.filter((s) => s.section.kind !== 'party');
      return ok(raw);
    }
  }
  return null;
}
