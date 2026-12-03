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

/** The runner writes data; only ever on the dedicated test account. */
export function assertTestAccount(env: Record<string, string | undefined> = process.env): void {
  if (env.INSPECT_WALK_ACCOUNT !== '1') {
    throw new Error('walkGuard: set INSPECT_WALK_ACCOUNT=1 to confirm the state file is the test account.');
  }
}

/** Append one record so a later clean-up step knows what to remove. Deletes nothing. */
export function recordCreated(entry: { kind: 'typed' | 'url'; value: string }): void {
  fs.mkdirSync(path.dirname(CREATED_LOG), { recursive: true });
  fs.appendFileSync(CREATED_LOG, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
}
