import { fakeBatchSave } from '../../src/lib/__tests__/helpers/fakeBatch';

/**
 * Test fake for the `*_batch_*` reads and saves: answers each item by asking the test's own fake for the
 * single function, then wraps the answers as the database does (in order, one ok/error per item).
 * So a test keeps describing what ONE read returns.
 */
type Answer = { data: unknown; error: unknown };
type Fake = (fn: string, args: Record<string, unknown>) => unknown;
type Spec = { single: string | ((item: unknown) => string); /** a save: answers `{ok, undone, results}` */ save?: boolean; items: (args: Record<string, unknown>) => unknown[]; args: (item: unknown, all: Record<string, unknown>) => Record<string, unknown>; echo: (item: unknown) => Record<string, unknown>; pick?: (data: unknown) => unknown };

const byId = (single: string, list: string, param: string): Spec => ({
  single, items: (a) => a[list] as unknown[], args: (id) => ({ [param]: id }), echo: (id) => ({ id }),
});

export const BATCHES: Record<string, Spec> = {
  admin_organiser_ownership_batch_v1: byId('organiser_ownership_v1', 'p_organiser_ids', 'p_organiser_id'),
  admin_organiser_invites_batch_v1: byId('admin_list_organiser_invites_v1', 'p_organiser_ids', 'p_organiser_id'),
  organiser_raffle_nights_batch_v1: byId('organiser_raffle_nights_v1', 'p_series_ids', 'p_series_id'),
  get_party_chat_unread_batch_v1: byId('get_party_chat_unread_v1', 'p_chat_ids', 'p_chat_id'),
  organiser_occurrence_programmes_batch_v1: byId('organiser_get_occurrence_programme_v1', 'p_occurrence_ids', 'p_occurrence_id'),
  // No single twin in the app any more: the rule comes off the series in the workspace.
  organiser_series_repeat_rules_batch_v1: {
    ...byId('admin_event_workspace_p5', 'p_series_ids', 'p_series_id'),
    pick: (d) => ({ recurrence_rule: (d as { series?: { recurrence_rule?: unknown } } | null)?.series?.recurrence_rule ?? null }),
  },
  ticket_door_counts_batch_v1: {
    single: 'ticket_door_list_v3', items: (a) => a.p_nights as unknown[],
    args: (n) => { const x = n as { event_series_id: string; occurrence_id: string }; return { p_event_series_id: x.event_series_id, p_occurrence_id: x.occurrence_id }; },
    echo: (n) => n as Record<string, unknown>,
  },
  organiser_night_refund_summary_batch_v1: {
    single: 'organiser_night_refund_summary_v1', items: (a) => a.p_nights as unknown[],
    args: (n) => { const x = n as { event_series_id: string; occurrence_id: string }; return { p_event_series_id: x.event_series_id, p_occurrence_id: x.occurrence_id }; },
    echo: (n) => n as Record<string, unknown>,
  },
  organiser_date_commands_batch_v1: {
    save: true,
    single: (e) => ((e as { command: { kind: string } }).command.kind === 'series.add_date' ? 'series_command_p5' : 'occurrence_command_p5'),
    items: (a) => a.p_envelopes as unknown[], args: (e) => ({ p_envelope: e }),
    echo: (e) => { const x = e as { target_id: string; idempotency_key: string }; return { target_id: x.target_id, idempotency_key: x.idempotency_key }; },
  },
  organiser_set_occurrence_programmes_batch_v1: {
    save: true, single: 'organiser_set_occurrence_programme_v1', items: (a) => a.p_items as unknown[],
    args: (i) => { const x = i as { occurrence_id: string; version: number; sessions: unknown }; return { p_occurrence_id: x.occurrence_id, p_expected_version: x.version, p_sessions: x.sessions }; },
    echo: (i) => ({ occurrence_id: (i as { occurrence_id: string }).occurrence_id }),
  },
  ticket_types_set_status_batch_v1: {
    save: true, single: 'ticket_type_set_status_v1', items: (a) => a.p_ids as unknown[],
    args: (id, a) => ({ p_id: id, p_status: a.p_status }), echo: (id) => ({ id }),
  },
  event_view_batch_p5: {
    single: 'event_view_p5', items: (a) => a.p_targets as unknown[],
    args: (t, a) => ({ p_target: t, p_viewer: a.p_viewer }), echo: (target) => ({ target }),
  },
};

export async function answerBatch(fn: string, args: Record<string, unknown>, single: Fake): Promise<Answer> {
  const spec = BATCHES[fn];
  const singleOf = (item: unknown) => (typeof spec.single === 'string' ? spec.single : spec.single(item));
  if (spec.save) {
    const items = spec.items(args);
    const answer = await fakeBatchSave(items, args.p_all_or_nothing !== false, async (item) => (await single(singleOf(item), spec.args(item, args))) as Answer);
    return { data: { ...answer.data, results: answer.data.results.map((r, i) => ({ ...spec.echo(items[i]), ...r })) }, error: null };
  }
  const data = await Promise.all(spec.items(args).map(async (item) => {
    try {
      const r = (await single(singleOf(item), spec.args(item, args))) as Answer;
      return r.error ? { ...spec.echo(item), ok: false, error: r.error } : { ...spec.echo(item), ok: true, data: spec.pick ? spec.pick(r.data) : r.data };
    } catch (e) {
      return { ...spec.echo(item), ok: false, error: { message: (e as Error).message } };
    }
  }));
  return { data, error: null };
}

/** Wrap a single-read fake so it also answers the batch forms. Other calls pass through untouched. */
export const withBatches = (single: (...a: never[]) => unknown) =>
  (fn: string, ...rest: unknown[]) => {
    const one = single as unknown as (...a: unknown[]) => unknown;
    return BATCHES[fn] ? answerBatch(fn, rest[0] as Record<string, unknown>, (f, a) => one(f, a)) : one(fn, ...rest);
  };
