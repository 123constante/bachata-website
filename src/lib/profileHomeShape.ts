/**
 * Which grey loading shape to draw for this account on this phone: the organiser home's or the dancer
 * home's. A drawing hint ONLY: it never decides where the person goes (lib/accountRouting does, each time).
 * One account at a time; sign-out clears it (lib/personScopedStorage). Unreadable or blocked = 'unknown'.
 */
export type HomeShape = 'organiser' | 'dancer' | 'unknown';

const HOME_SHAPE_KEY = 'bc_home_shape';

export const readHomeShape = (userId: string | null | undefined): HomeShape => {
  if (!userId) return 'unknown';
  try {
    const saved = JSON.parse(window.localStorage.getItem(HOME_SHAPE_KEY) ?? 'null') as { id?: unknown; shape?: unknown } | null;
    if (saved?.id !== userId) return 'unknown';
    return saved.shape === 'organiser' || saved.shape === 'dancer' ? saved.shape : 'unknown';
  } catch {
    return 'unknown';
  }
};

export const rememberHomeShape = (userId: string, shape: 'organiser' | 'dancer'): void => {
  try {
    window.localStorage.setItem(HOME_SHAPE_KEY, JSON.stringify({ id: userId, shape }));
  } catch {
    /* storage blocked: the next loading screen is the plain one */
  }
};
