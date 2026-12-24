/**
 * One round trip for many single reads. Every caller keeps its own React Query key and error:
 * the loads asked for in the same tick travel in one `*_batch_*` call, and each gets back its own
 * data or its own error. A failed batch fails every load in it, as the single calls would.
 */
type BatchItem = { ok?: unknown; data?: unknown; error?: unknown };
type Answer = { data: unknown; error: unknown };
type Waiting = { key: unknown; resolve: (v: unknown) => void; reject: (e: unknown) => void };

/** One item of a batch SAVE's answer. `saved` is false for an item that was fine but rolled back with the rest. */
export interface BatchSaveItem { ok: boolean; saved: boolean; data: unknown; error: unknown }

/** The `results` of a batch save, one per item sent and in that order. Throws when the answer does not match the ask. */
export function readBatchSave(answer: unknown, sent: number): BatchSaveItem[] {
  const results = (answer as { results?: unknown } | null)?.results;
  if (!Array.isArray(results) || results.length !== sent) throw new Error('batch answer did not match the ask');
  return results.map((r: { ok?: unknown; saved?: unknown; data?: unknown; error?: unknown } | null) => (
    { ok: r?.ok === true, saved: r?.saved === true, data: r?.data ?? null, error: r?.error ?? null }));
}

/** `cap` is the server's per-call limit; `send` gets distinct keys and answers in the same order. */
export function batchLoader<K>(cap: number, send: (keys: K[]) => PromiseLike<Answer>): (key: K) => Promise<unknown> {
  let queue: Waiting[] = [];

  const run = async (ids: string[], byId: Map<string, Waiting[]>) => {
    try {
      const { data, error } = await send(ids.map((id) => byId.get(id)![0].key as K));
      if (error) throw error;
      if (!Array.isArray(data) || data.length !== ids.length) throw new Error('batch answer did not match the ask');
      ids.forEach((id, i) => {
        const item = data[i] as BatchItem;
        byId.get(id)!.forEach((w) => (item?.ok === true ? w.resolve(item.data) : w.reject(item?.error)));
      });
    } catch (e) {
      ids.forEach((id) => byId.get(id)!.forEach((w) => w.reject(e)));
    }
  };

  const flush = () => {
    const byId = new Map<string, Waiting[]>();
    for (const w of queue) {
      const id = JSON.stringify(w.key);
      byId.set(id, [...(byId.get(id) ?? []), w]);
    }
    queue = [];
    const ids = [...byId.keys()];
    for (let i = 0; i < ids.length; i += cap) void run(ids.slice(i, i + cap), byId);
  };

  return (key) => new Promise((resolve, reject) => {
    if (!queue.length) queueMicrotask(flush);
    queue.push({ key, resolve, reject });
  });
}
