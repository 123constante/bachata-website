/** Every row of a query, past the API's 100-row cap: `page(from, to)` is one `.range()` read. */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + 99);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 100) return rows;
  }
}
