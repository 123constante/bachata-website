#!/usr/bin/env node
/**
 * CI contract check: the self-serve permission model and the two ambassador
 * gates are healthy on prod.
 *
 * Why here (P599): the admin repo's drift workflow that ran this is switched
 * off, so a red self-serve invariant went unseen. The checks themselves live in
 * the database (admin repo migrations); this script only calls them.
 *
 * Each RPC returns jsonb with `healthy`; the whole payload is printed on a
 * violation so the failing *_violations / sample_* / *_checks field is named.
 *
 * Exit codes: 0 all healthy; 1 at least one reports not healthy; 2 cannot run
 * (creds, HTTP error, network, unreadable body, bad flag). 1 outranks 2.
 *
 * Local:  node scripts/check-self-serve-contract.mjs        (reads .env)
 * Canary: node scripts/check-self-serve-contract.mjs --self-test
 * CI:     db-contract-check.yml, VITE_SUPABASE_URL + VITE_SUPABASE_PUBLISHABLE_KEY.
 */
import { readEnvFiles, firstValue } from './lib/dotenv.mjs';
import { isEntryPoint } from './lib/entry-point.mjs';

export const CHECKS = [
  'check_self_serve_contract_v1',
  'check_ambassador_moderation_v1',
  'check_ambassador_review_gate_v1',
];

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

export async function main(argv = [], deps = {}) {
  const {
    env = { ...readEnvFiles(process.cwd()), ...process.env },
    fetchImpl = fetch,
    out = console.log,
    err = console.error,
  } = deps;

  const unknown = argv.filter((a) => a !== '--self-test');
  if (unknown.length > 0) {
    err(`CANNOT RUN: unknown flag(s): ${unknown.join(', ')}. Known: --self-test`);
    return 2;
  }
  if (argv.includes('--self-test')) return (await selfTest(out)) ? 0 : 1;

  const url = firstValue([env], 'VITE_SUPABASE_URL', 'SUPABASE_URL');
  const key = firstValue([env], 'VITE_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY');
  if (!url || !key) {
    err('CANNOT RUN (creds): needs VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY');
    return 2;
  }

  const base = url.replace(/\/+$/, '');
  let violated = false;
  let cannotRun = false;
  for (const name of CHECKS) {
    let payload;
    try {
      const res = await fetchImpl(`${base}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
        body: '{}',
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) {
        err(`CANNOT RUN (rpc): ${name} HTTP ${res.status} ${await res.text()}`);
        cannotRun = true;
        continue;
      }
      payload = await res.json();
    } catch (e) {
      err(`CANNOT RUN (network): ${name}: ${e?.message || e}`);
      cannotRun = true;
      continue;
    }
    if (payload?.healthy === true) {
      out(`PASS: ${name}`);
    } else {
      // The repo is public, so is this log: the payload's sample_* rows carry account ids.
      err(`FAIL: ${name} is not healthy:\n${String(JSON.stringify(payload, null, 2)).replace(UUID, '<id>')}`);
      violated = true;
    }
  }
  if (violated) return 1;
  return cannotRun ? 2 : 0;
}

/** Drives main() itself, so the exit codes are proven, not only asserted. */
async function selfTest(log) {
  const env = { VITE_SUPABASE_URL: 'https://x.test/', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' };
  const reply = (body, status = 200) => ({
    ok: status < 400,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  });
  const only = (name, other) => async (u) => (u.endsWith(name) ? other() : reply({ healthy: true }));
  const boom = () => {
    throw new Error('ECONNRESET');
  };
  const [first, second, third] = CHECKS;
  const cases = [
    ['all healthy -> 0', { fetchImpl: async () => reply({ healthy: true }) }, 0],
    ['first unhealthy -> 1', { fetchImpl: only(first, () => reply({ healthy: false })) }, 1],
    ['last unhealthy -> 1', { fetchImpl: only(third, () => reply({ healthy: false })) }, 1],
    ['healthy missing -> 1', { fetchImpl: only(second, () => reply({})) }, 1],
    ['healthy as text -> 1', { fetchImpl: only(second, () => reply({ healthy: 'true' })) }, 1],
    ['HTTP error -> 2', { fetchImpl: only(second, () => reply({ message: 'gone' }, 404)) }, 2],
    ['network error -> 2', { fetchImpl: only(third, boom) }, 2],
    ['violation outranks cannot-run -> 1', { fetchImpl: async (u) => (u.endsWith(first) ? boom() : reply({ healthy: false })) }, 1],
    ['no creds -> 2', { env: {} }, 2],
  ];
  let failed = 0;
  for (const [name, deps, want] of cases) {
    const got = await main([], { env, out: () => {}, err: () => {}, ...deps });
    if (got !== want) failed += 1;
    log(`${got === want ? 'ok  ' : 'FAIL'} ${name}${got === want ? '' : ` -- got ${got}`}`);
  }
  let printed = '';
  const id = '6b67c53a-bfac-4f94-8445-23fe1549c7fc';
  await main([], {
    env,
    out: () => {},
    err: (s) => { printed += s; },
    fetchImpl: async () => reply({ healthy: false, sample_rows: [id] }),
  });
  const masked = printed.includes('<id>') && !printed.includes(id);
  if (!masked) failed += 1;
  log(`${masked ? 'ok  ' : 'FAIL'} account ids are masked in the printed payload`);
  log(failed === 0 ? `PASS self-test -- ${cases.length + 1} cases.` : `FAIL self-test -- ${failed} of ${cases.length + 1}.`);
  return failed === 0;
}

if (isEntryPoint(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
