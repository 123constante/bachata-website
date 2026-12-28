/**
 * The site search RPC the CI checks probe, and pure helpers over its payload.
 *
 * Production browsers call search_public_v7 (typed search: src/lib/searchRpc.ts and
 * src/hooks/useSearchResults.ts with flags.searchV7 on) and search_public_v8 (the
 * Explore filters). Read from the API logs 2026-12-28: no browser calls anything older.
 * When the app moves on, change LIVE_SEARCH_FN here and every check follows.
 */
export const LIVE_SEARCH_FN = 'search_public_v7';

/** The RPC's own section ceiling: asking for more is silently a no-op. */
export const SEARCH_SECTION_CAP = 50;

const PERSON_ROLES = new Set(['teacher', 'dj', 'dancer']);

/**
 * Faults in a `people` section. v7 folds the old teachers / djs / dancers arrays into one
 * row per person, so "which section" is now "which roles": a row with no known role would
 * have been in no section at all, and a repeated id is the duplicate v7 exists to end.
 */
export function peopleFaults(people) {
  const faults = [];
  const seen = new Set();
  for (const p of people) {
    if (!Array.isArray(p.roles) || p.roles.length === 0 || !p.roles.every((r) => PERSON_ROLES.has(r))) {
      faults.push(`person ${p.id} has bad roles ${JSON.stringify(p.roles)}`);
    }
    if (seen.has(p.id)) faults.push(`person ${p.id} is listed twice`);
    seen.add(p.id);
  }
  return faults;
}

/**
 * Search-recall probes: { style, ids } where each id is a listed teacher holding that
 * favourite style with the style absent from their own name. Rarest style first, because a
 * common one fills the capped section and proves nothing.
 *
 * TEACHERS only, on purpose: search hides a dancer-only person whose profile is
 * unfinished, so a dancer probe could go missing on healthy data.
 */
export function buildRecallProbes(teachers, details) {
  const names = new Map(
    teachers.map((t) => [
      t.entity_id,
      [t.first_name, t.surname, t.display_name].filter(Boolean).join(' ').toLowerCase(),
    ]),
  );
  const byStyle = new Map();
  for (const d of details) {
    const name = names.get(d.person_id);
    if (name === undefined) continue;
    for (const raw of d.favorite_styles ?? []) {
      const style = String(raw ?? '').trim().toLowerCase();
      if (!style || name.includes(style)) continue;
      if (!byStyle.has(style)) byStyle.set(style, new Set());
      byStyle.get(style).add(d.person_id);
    }
  }
  return [...byStyle]
    .map(([style, ids]) => ({ style, ids: [...ids] }))
    .sort((a, b) => a.ids.length - b.ids.length || a.style.localeCompare(b.style));
}

/**
 * 'clipped' -- the section came back full, so an absence proves nothing.
 * 'missing' -- room to spare and a probe person is not there: recall is broken.
 */
export function classifyRecall(people, ids) {
  const got = new Set(people.map((p) => p.id));
  if (ids.every((id) => got.has(id))) return 'found';
  return people.length >= SEARCH_SECTION_CAP ? 'clipped' : 'missing';
}

/** Search venue rows absent from the public directory, i.e. a venue search should not show. */
export function venuesOutsideDirectory(searchVenues, directory) {
  const listed = new Set(directory.map((v) => v.id));
  return searchVenues.filter((v) => !listed.has(v.id));
}
