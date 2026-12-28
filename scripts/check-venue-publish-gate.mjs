#!/usr/bin/env node
/**
 * CI contract check for the canonical venue publish-state visibility gate.
 *
 * Calls public.check_venue_publish_gate_contract_v1() and exits non-zero if any
 * venue-as-destination read path it lists (the RPC returns them as `checked`) has drifted
 * off the canonical predicate public.venue_is_public(publish_state) — statically
 * (incl. both search gates, IN/ANY/reversed/IS-DISTINCT literal forms) and
 * behaviourally (executes each read path and asserts the gate holds).
 *
 * KNOWN GAP (2026-09-10 M2 repoint): the Website's live directory read is now
 * get_public_venues_list_v4, not v3 -- the static target list above still
 * names only v3, which no caller reaches anymore. v4 carries the same
 * `WHERE public.venue_is_public(v.publish_state)` predicate as v3 today, but a
 * future v4-only drift would ship with this gate still green. Pre-acknowledged
 * as deferred follow-up debt in the admin migration that shipped v4
 * (20260909180000); not closed here.
 *
 * LIVE SEARCH LEG (2026-12-28): the RPC's own target list lives in the admin repo and
 * names a retired search. So this script also asks the live one (LIVE_SEARCH_FN) as anon:
 * every venue it returns for a set of broad words must be public (in get_public_venues_list_v4,
 * or readable through get_public_venue_by_venues_id). It sees a leaked draft only if one of those words matches
 * it (4 of the 11 drafts did on 2026-12-28); the static read of the search body still
 * needs the admin RPC to name the live function.
 *
 * The guard's behavioural leg executes search + the directory RPC; a
 * cold backend could transiently hit the anon 3s statement_timeout (57014). That
 * is infra flakiness, not gate drift, so we retry once before failing.
 *
 * The guard may also return `notes` describing reduced behavioural coverage
 * (no draft to test, blank/unmatchable draft name, admin caller). Those are
 * surfaced prominently but do not fail the check.
 *
 * Local:  node scripts/check-venue-publish-gate.mjs      (reads .env)
 * CI:     env vars supplied as repo secrets:
 *           VITE_SUPABASE_URL
 *           VITE_SUPABASE_PUBLISHABLE_KEY
 *
 * See admin migration 20260627120000_venue_is_public_predicate_and_gate_v1 and
 * .github/workflows/db-contract-check.yml.
 */
import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { rpcWithRetry, exitTransient } from './lib/rpc-retry.mjs';
import { LIVE_SEARCH_FN, SEARCH_SECTION_CAP, venuesOutsideDirectory } from './lib/live-search.mjs';

function loadEnv() {
  const env = { ...process.env };
  if (fs.existsSync('.env')) {
    const file = fs.readFileSync('.env', 'utf8');
    for (const raw of file.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx < 0) continue;
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).replace(/^"|"$/g, '');
      if (env[k] === undefined) env[k] = v;
    }
  }
  return env;
}

const env = loadEnv();
const url = env.VITE_SUPABASE_URL || env.SUPABASE_URL;
const key =
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  env.SUPABASE_PUBLISHABLE_KEY ||
  env.SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY');
  process.exit(2);
}

const sb = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// A transient/timeout failure (the anon 3s statement_timeout, surfaced as code
// 57014 / "canceling statement due to statement timeout", or a network blip) is
// infra noise, not gate drift — retry once. Kept narrow on purpose: a bare
// "timeout" substring would over-match genuine errors.
function isTransient(err) {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '57014' ||
    msg.includes('statement timeout') ||
    msg.includes('canceling statement') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('network')
  );
}

const callGuard = () => sb.rpc('check_venue_publish_gate_contract_v1');

let { data, error } = await callGuard();
if (error && isTransient(error)) {
  console.error(`Transient error (${error.code || '?'}: ${error.message}); retrying once in 2s...`);
  await new Promise((r) => setTimeout(r, 2000));
  ({ data, error } = await callGuard());
}

if (error) {
  console.error('RPC failed:', error.message);
  process.exit(2);
}

console.log(JSON.stringify(data, null, 2));

if (!data?.ok) {
  const errs = Array.isArray(data?.errors) ? data.errors : [];
  console.error(`\nFAIL: venue publish-gate drift detected (${errs.length} issue(s)).`);
  for (const e of errs) console.error(`  - ${e}`);
  process.exit(1);
}

const VENUE_WORDS = ['road', 'street', 'london', 'bar', 'studio'];
let directory;
const outside = [];
const found = new Map();
try {
  directory = await rpcWithRetry(sb, 'get_public_venues_list_v4');
  for (const word of VENUE_WORDS) {
    const res = await rpcWithRetry(sb, LIVE_SEARCH_FN, { p_query: word, p_section_limit: SEARCH_SECTION_CAP });
    for (const v of res.venues) found.set(v.id, v);
  }
  // The API caps a list at 100 rows, so absence from the list is only a suspicion: the
  // gated single-venue read decides (null = not public).
  for (const v of venuesOutsideDirectory([...found.values()], directory)) {
    if ((await rpcWithRetry(sb, 'get_public_venue_by_venues_id', { p_venue_id: v.id })) === null) outside.push(v);
  }
} catch (e) {
  exitTransient(e, 'venue publish-gate (live search)');
  console.error(`live search leg failed: ${e.message}`);
  process.exit(2);
}
if (found.size === 0) {
  console.error(`\nFAIL: ${LIVE_SEARCH_FN} returned no venue for any of ${VENUE_WORDS.join(', ')} -- the venue gate was not tested.`);
  process.exit(1);
}
if (outside.length) {
  console.error(`\nFAIL: ${LIVE_SEARCH_FN} returned ${outside.length} venue(s) that are not public:`);
  for (const v of outside) console.error(`  - ${v.id}`);
  process.exit(1);
}
console.log(`\nLive search: ${found.size} venue(s) from ${LIVE_SEARCH_FN}, all public (directory lists ${directory.length}).`);

const notes = Array.isArray(data?.notes) ? data.notes : [];
if (notes.length) {
  console.warn(`\nCoverage notes (${notes.length}) — gate verified statically; some behavioural checks were not exercised:`);
  for (const n of notes) console.warn(`  - ${n}`);
  console.log('\nOK: every venue-as-destination read path gates via venue_is_public() (see coverage notes above).');
} else {
  console.log('\nOK: every venue-as-destination read path gates via venue_is_public().');
}
process.exit(0);
