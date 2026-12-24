/**
 * The live `*_batch_v1` save functions (admin PR 3705), for tests: each item goes through `one` (the single function's
 * fake, which answers `{ data, error }`), and the answer has the server's exact shape. All or nothing: one refusal and
 * nothing is saved. A `one` that rejects is a lost connection, so the whole call rejects.
 */
type One = { data?: unknown; error?: unknown };
export async function fakeBatchSave(items: readonly unknown[], allOrNothing: boolean, one: (item: never) => Promise<One> | One) {
  const out: { ok: boolean; saved: boolean; data?: unknown; error?: unknown }[] = [];
  for (const item of items) {
    const { data, error } = await one(item as never);
    const ok = !error && (data as { ok?: unknown } | null)?.ok !== false;
    out.push(error ? { ok, saved: ok, error } : { ok, saved: ok, data });
  }
  const failed = out.some((o) => !o.ok);
  const undone = failed && allOrNothing;
  return { data: { ok: !failed, undone, results: undone ? out.map((o) => (o.ok ? { ok: true, saved: false } : o)) : out }, error: null };
}
