/**
 * Test fake for the `*_batch_*` reads: answers each item by asking the test's own fake for the
 * single function, then wraps the answers as the database does (in order, one ok/error per item).
 * So a test keeps describing what ONE read returns.
 */
type Answer = { data: unknown; error: unknown };
type Fake = (fn: string, args: Record<string, unknown>) => unknown;
type Spec = { single: string; items: (args: Record<string, unknown>) => unknown[]; args: (item: unknown, all: Record<string, unknown>) => Record<string, unknown>; echo: (item: unknown) => Record<string, unknown>; pick?: (data: unknown) => unknown };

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
  event_view_batch_p5: {
    single: 'event_view_p5', items: (a) => a.p_targets as unknown[],
    args: (t, a) => ({ p_target: t, p_viewer: a.p_viewer }), echo: (target) => ({ target }),
  },
};

export async function answerBatch(fn: string, args: Record<string, unknown>, single: Fake): Promise<Answer> {
  const spec = BATCHES[fn];
  const data = await Promise.all(spec.items(args).map(async (item) => {
    try {
      const r = (await single(spec.single, spec.args(item, args))) as Answer;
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
