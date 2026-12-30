/**
 * A tap on Tonight remembered across sign-in and the profile questions (pattern: modules/going/goingIntent.ts).
 * 'join' = Join the chat, for the date and city tapped. 'partner' = See who, by a signed-in person with no
 * dancer profile yet. 2 hours, tied to the first account seen on Tonight; storage blocked = nothing remembered.
 */
const TAP_KEY = 'tonight_tap_v1';
const TAP_TTL_MS = 2 * 60 * 60 * 1000;

export type TonightTap = { kind: 'join' | 'partner'; cityId: string; date: string; at: number; userId: string | null };

export const clearTonightTap = (): void => {
  try {
    window.localStorage.removeItem(TAP_KEY);
  } catch {
    /* nothing to clear */
  }
};

export const writeTonightTap = (tap: Omit<TonightTap, 'at'>): void => {
  try {
    window.localStorage.setItem(TAP_KEY, JSON.stringify({ ...tap, at: Date.now() }));
  } catch {
    /* not remembered: the button is still there after sign-in */
  }
};

/** The remembered tap for this account, or null. Malformed, expired or another account's is removed. */
export const readTonightTap = (userId: string): TonightTap | null => {
  let t: Partial<TonightTap> | null = null;
  try {
    const raw = window.localStorage.getItem(TAP_KEY);
    if (!raw) return null;
    t = JSON.parse(raw) as Partial<TonightTap> | null;
  } catch {
    /* dropped below */
  }
  const age = Date.now() - Number(t?.at);
  const ok = t && (t.kind === 'join' || t.kind === 'partner') && typeof t.cityId === 'string' && typeof t.date === 'string' &&
    age >= 0 && age <= TAP_TTL_MS && (t.userId === null || t.userId === userId);
  if (!ok) {
    clearTonightTap();
    return null;
  }
  if (t.userId === null) {
    try {
      window.localStorage.setItem(TAP_KEY, JSON.stringify({ ...t, userId }));
    } catch {
      /* stays unbound */
    }
  }
  return { ...(t as TonightTap), userId };
};
