import fs from 'node:fs';
import path from 'node:path';

// Same prefix as NAME_PREFIX in scripts/walk-seed.mjs.
export const WALK_PREFIX = 'WALK ';
export const CREATED_LOG = 'test-results/inspect/created.ndjson';

/** Every string the runner types must start with `WALK `; else throw BEFORE typing. */
export function assertWalkValue(v: unknown): asserts v is string {
  if (typeof v !== 'string' || !v.startsWith(WALK_PREFIX)) {
    throw new Error(`walkGuard: refusing to type a value that does not start with "${WALK_PREFIX}"`);
  }
}

/** Email of the signed-in Supabase user in a storageState JSON (key sb-*-auth-token), or null. */
export function stateEmail(statePath: string | undefined): string | null {
  if (!statePath) return null;
  try {
    const st = JSON.parse(fs.readFileSync(statePath, 'utf8')) as { origins?: Array<{ localStorage?: Array<{ name: string; value: string }> }> };
    for (const o of st.origins ?? []) {
      for (const kv of o.localStorage ?? []) {
        if (/^sb-.*-auth-token$/.test(kv.name)) {
          const email = (JSON.parse(kv.value) as { user?: { email?: string } })?.user?.email;
          if (typeof email === 'string') return email;
        }
      }
    }
  } catch { /* unreadable state = no email */ }
  return null;
}

/** The runner writes data; only ever on the dedicated test account, proven by email. */
export function assertTestAccount(env: Record<string, string | undefined> = process.env): void {
  if (env.INSPECT_WALK_ACCOUNT !== '1') {
    throw new Error('walkGuard: set INSPECT_WALK_ACCOUNT=1 to confirm the state file is the test account.');
  }
  const want = env.INSPECT_WALK_EMAIL?.trim().toLowerCase();
  if (!want) throw new Error('walkGuard: set INSPECT_WALK_EMAIL to the walk account email.');
  const got = stateEmail(env.INSPECT_STATE)?.toLowerCase();
  if (got !== want) throw new Error('walkGuard: the signed-in user in INSPECT_STATE is not INSPECT_WALK_EMAIL; refusing.');
}

/** Append one record so a later clean-up step knows what to remove. Deletes nothing. */
export function recordCreated(entry: { kind: 'typed' | 'url' | 'empty'; value: string }): void {
  fs.mkdirSync(path.dirname(CREATED_LOG), { recursive: true });
  fs.appendFileSync(CREATED_LOG, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
}
