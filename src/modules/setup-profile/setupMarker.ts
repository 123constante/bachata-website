// P491 W3b: "this person tapped Set up my profile" -- per user, kept across a closed tab.
// No imports from the screens: AppChrome reads it on every page.
export type SetupMarker = 'restore' | 'create';

const keyFor = (userId: string) => `setup-profile:started:${userId}`;

// Kept in memory too: with storage blocked the flow still continues in this tab.
const memory = new Map<string, SetupMarker>();

const isMarker = (v: unknown): v is SetupMarker => v === 'restore' || v === 'create';

export function readSetupMarker(userId: string | null | undefined): SetupMarker | null {
  if (!userId) return null;
  try {
    const v = localStorage.getItem(keyFor(userId));
    if (isMarker(v)) return v;
  } catch {
    /* storage blocked: fall back to memory */
  }
  const m = memory.get(userId);
  return isMarker(m) ? m : null;
}

export function writeSetupMarker(userId: string, outcome: SetupMarker): void {
  memory.set(userId, outcome);
  try {
    localStorage.setItem(keyFor(userId), outcome);
  } catch {
    /* storage blocked: the in-memory copy carries this tab */
  }
}

export function clearSetupMarker(userId: string): void {
  memory.delete(userId);
  try {
    localStorage.removeItem(keyFor(userId));
  } catch {
    /* nothing to clear */
  }
}
