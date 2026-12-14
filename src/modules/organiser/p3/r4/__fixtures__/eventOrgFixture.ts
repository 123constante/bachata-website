import type { QueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { parseEventWorkspace, type EventWorkspace } from '../../../events/eventModel';
import { organiserHomeQueryKey } from '../../../shared/selfServeApi';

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

export const ORG_LATIN = 'fx-org';
export const ORG_SUNDAY = 'fx-org-sunday';
export const ORG_MAMBO = 'fx-org-mambo';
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

const setLinked = (qc: QueryClient, c: OrgCase, ctx: OrgCtx, ids: string[]) => {
  const one = c === 'ev-o-oneoff-box';
  const sid = one ? ctx.WS : ctx.BF;
  const raw = ctx.workspaceOf(sid, one ? 'Winter social' : 'Bachata Fridays', one ? 'one_off' : 'recurring', one ? ['2026-12-19'] : ctx.FRIDAYS, 'live') as { series: { series: { organiser_ids: string[] } } };
  raw.series.series.organiser_ids = ids;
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
