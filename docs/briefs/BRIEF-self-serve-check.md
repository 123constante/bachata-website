# BRIEF: nightly self-serve and ambassador gate check in the Website repo (P599)

Brief-version: 2
Design: none (CI only, no screen)
Size: 3 files, about 135 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/self-serve-check-s1.
Why: the admin repo's drift workflow that ran these three database checks is switched off (leave it off). The checks were healthy on prod on 2026-12-23.

## What main lacks
- Nightly run of the three gate checks -- grep: check_ambassador_review_gate_v1

## What to build
0. Write INVENTORY.md first (docs/handover/self-serve-check-inventory.md): the three items below; report coverage count at the end.
1. Create scripts/check-self-serve-contract.mjs with EXACTLY the content in "Script" below (already run against prod: all three PASS, self-test 9 cases).
2. .github/workflows/db-contract-check.yml: add the step in "Step" below directly before the "Failure notification" comment block.
3. package.json scripts: add "check:self-serve" and "check:self-serve:self-test" (the latter with --self-test) before "check:script-conventions".
4. Run: the self-test, npm run check:script-conventions, npm run prove:entry-point. Fix any red in the new script only. Handover docs/handover/self-serve-check.md with Verified / Not verified.

FAILURE LIST (in the self-test): one check unhealthy; healthy missing; HTTP error; network error; no credentials.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- signed out: n/a because this is a CI script with no user session
- no signal: a network error exits 2, covered by the self-test
- reload or back: n/a because there is no screen
- second save: n/a because the script only reads
- account type: n/a because it calls anon-granted read-only functions
- off or not loaded: missing credentials or HTTP error exits 2, never green

## Files
- scripts/check-self-serve-contract.mjs (new)
- .github/workflows/db-contract-check.yml
- package.json
- docs/handover/self-serve-check.md (new)
- docs/handover/self-serve-check-inventory.md (new)

## Step
```yaml
      - name: Run self-serve and ambassador gate contract check
        if: always()
        timeout-minutes: 3
        env:
          VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
          VITE_SUPABASE_PUBLISHABLE_KEY: ${{ secrets.VITE_SUPABASE_PUBLISHABLE_KEY }}
        run: |
          node scripts/check-self-serve-contract.mjs --self-test
          node scripts/check-self-serve-contract.mjs
```

## Script
```js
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
      err(`FAIL: ${name} is not healthy:\n${JSON.stringify(payload, null, 2)}`);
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
  log(failed === 0 ? `PASS self-test -- ${cases.length} cases.` : `FAIL self-test -- ${failed} of ${cases.length}.`);
  return failed === 0;
}

if (isEntryPoint(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
```
