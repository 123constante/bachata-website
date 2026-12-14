import type { QueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { parseEventWorkspace, type EventWorkspace } from '../../../events/eventModel';
import { organiserHomeQueryKey } from '../../../shared/selfServeApi';
import { unclaimedKey } from '../../v2/ClassInvites';

/**
 * Data for the ev-o-* cases of the event fixture page (the Organisers box on the event page: docs/briefs/ev-organisers-fixtures-frames.md).
 * Each case starts from a normal page (the Bachata Fridays "every" tab, or Winter social for the one-off) and the taps in eventOrgTaps.json
 * (real app controls) bring up the frame. ev-o-saved is walked through the save: orgRpc answers series.set_organisers locally and writes the
 * state after it (workspace organiser ids, their names) into the cache. A read stays pending, so nothing reaches a network.
 * Pages: "Latin Nights London" is the viewer's page that runs the event, "Sunday Social Crew" another page they run (not linked),
 * "Mambo Collective" a page they do NOT run (linked by someone else).
 * Not covered: nothing whole. Words the app draws differently from the frames are listed in the commit body.
 */
export const ORG_CASES = ['ev-o-box', 'ev-o-mine', 'ev-o-added', 'ev-o-other-off', 'ev-o-two-pages', 'ev-o-ask-team', 'ev-o-saved', 'ev-o-oneoff-box'] as const;
export type OrgCase = (typeof ORG_CASES)[number];
export const isOrgCase = (c: string): c is OrgCase => (ORG_CASES as readonly string[]).includes(c);

const ORG_LATIN = 'fx-org';
const ORG_SUNDAY = 'fx-org-sunday';
const ORG_MAMBO = 'fx-org-mambo';
const NAMES: Record<string, string> = { [ORG_LATIN]: 'Latin Nights London', [ORG_SUNDAY]: 'Sunday Social Crew', [ORG_MAMBO]: 'Mambo Collective' };

/** What eventFixture.tsx hands over (its own builders), so this file stays data only. */
export interface OrgCtx {
  BF: string; WS: string; FRIDAYS: string[]; userId: string | undefined;
  workspaceOf: (id: string, name: string, format: 'recurring' | 'one_off', dates: string[], life: string) => unknown;
}

/** The pages linked to the event at the start: the frames with a page the viewer does not run (Mambo) start with two. */
const linkedAtStart = (c: OrgCase): string[] => (c === 'ev-o-other-off' || c === 'ev-o-two-pages' ? [ORG_LATIN, ORG_MAMBO] : [ORG_LATIN]);

/** Where the page starts: the one-off case on its event page, the rest on the every tab. */
export const orgStart = (c: OrgCase, ctx: Pick<OrgCtx, 'BF' | 'WS'>): string => (c === 'ev-o-oneoff-box' ? ctx.WS : `${ctx.BF}?tab=every`);

/** The two-room night the ev-o-other-off and ev-o-two-pages pictures start from. Venue rooms "Main room" and "Studio". */
const VENUE = 'fx-org-venue';
const ROOMS = [{ id: 'fx-room-main', name: 'Main room' }, { id: 'fx-room-studio', name: 'Studio' }];
const twoRooms = (c: OrgCase) => c === 'ev-o-other-off' || c === 'ev-o-two-pages';
const who = (id: string, name: string, type = 'teacher') => ({ profile_id: id, display_name: name, profile_type: type, role: type === 'dj' ? 'djing' : 'teaching', level: null });
const item = (id: string, type: string, title: string, start: string, end: string, levels: string[], room: string, people: unknown[]) =>
  ({ item: { id, type, title, start_time: start, end_time: end, level_keys: levels, venue_room_id: room }, people });
/** Beginners class (Ana, Marco) and Sensual class (Sofia) 20:00-21:00 in different rooms, Social 21:00-02:00 with DJ Leo. No James. */
const twoRoomProgram = (id: string) => [{ day: { id: `${id}-d` }, sections: [
  { section: { id: `${id}-sc`, kind: 'classes' }, items: [
    item('fx-it-beg', 'class', 'Beginners class', '20:00', '21:00', ['beginner'], ROOMS[0].id, [who('fx-p-ana', 'Ana'), who('fx-p-marco', 'Marco')]),
    item('fx-it-sen', 'class', 'Sensual class', '20:00', '21:00', ['intermediate'], ROOMS[1].id, [who('fx-p-sofia', 'Sofia')]),
  ] },
  { section: { id: `${id}-sp`, kind: 'party' }, items: [item('fx-it-soc', 'party', 'Social', '21:00', '02:00', [], ROOMS[0].id, [who('fx-p-leo', 'DJ Leo', 'dj')])] },
] }];

const setLinked = (qc: QueryClient, c: OrgCase, ctx: OrgCtx, ids: string[]) => {
  const one = c === 'ev-o-oneoff-box';
  const sid = one ? ctx.WS : ctx.BF;
  const raw = ctx.workspaceOf(sid, one ? 'Winter social' : 'Bachata Fridays', one ? 'one_off' : 'recurring', one ? ['2026-12-19'] : ctx.FRIDAYS, 'live') as { series: { program: unknown; series: { organiser_ids: string[]; default_venue_id?: string } } };
  raw.series.series.organiser_ids = ids;
  if (twoRooms(c)) { raw.series.program = twoRoomProgram(sid); raw.series.series.default_venue_id = VENUE; }
  qc.setQueryData<EventWorkspace>(eventWorkspaceQueryKey(sid), parseEventWorkspace(raw));
  qc.setQueryData(['org-organiser-pages', ...ids], ids.map((id) => ({ id, name: NAMES[id], avatarUrl: null })));
};

/** Seeds one case's reads on top of the base cache: the viewer's own pages (home read), the linked pages and their names. */
export function seedOrg(qc: QueryClient, c: OrgCase, ctx: OrgCtx) {
  const home = qc.getQueryData<{ organisers: Array<Record<string, unknown>> }>(organiserHomeQueryKey(ctx.userId));
  if (home) {
    const runs = home.organisers[0];
    const page = (id: string, series: unknown[]) => ({ ...runs, id, name: NAMES[id], slug: id, role: 'owner', lifecycle_status: 'live', series });
    qc.setQueryData(organiserHomeQueryKey(ctx.userId), { ...home, organisers: [page(ORG_LATIN, runs.series as unknown[]), page(ORG_SUNDAY, [])] });
  }
  if (twoRooms(c)) {
    qc.setQueryData(['p3-venue-rooms', VENUE], ROOMS);
    // The two-room night has no James, so the base fixture's unclaimed key is missed: seed the one for its teachers, every Friday.
    ctx.FRIDAYS.forEach((_, i) => qc.setQueryData(unclaimedKey(`${ctx.BF}-${i}`, ['fx-p-ana', 'fx-p-marco', 'fx-p-sofia']), [{ profile_id: 'fx-p-sofia', link_sent_at: null }]));
  }
  setLinked(qc, c, ctx, linkedAtStart(c));
}

/** The pages linked after a save (ev-o-saved). */
export interface OrgRpcState { linked: string[] | null }
export const newOrgState = (): OrgRpcState => ({ linked: null });

/** Local answer to series.set_organisers: success, and the state after it is written into the cache. Null for anything else. */
export function orgRpc(c: OrgCase, fn: string, args: unknown, state: OrgRpcState, qc: QueryClient, ctx: OrgCtx): { data: unknown; error: null } | null {
  if (fn !== 'series_command_p5') return null;
  const cmd = (args as { p_envelope?: { command?: { kind?: string; payload?: { organiser_ids?: string[] } } } })?.p_envelope?.command;
  if (cmd?.kind !== 'series.set_organisers') return null;
  state.linked = cmd.payload?.organiser_ids ?? [];
  setLinked(qc, c, ctx, state.linked);
  return { data: { ok: true, new_version: 8 }, error: null };
}
