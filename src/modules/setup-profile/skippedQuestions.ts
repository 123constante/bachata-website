// Which of the questions that can be skipped this person already said "Not now" to, on this device, so a reload does not
// ask them again. Small and import-free: the dancer app's onboarding reads it too.
const keyFor = (userId: string) => `setup-profile:not-now:${userId}`;

export function readSkipped(userId: string | null | undefined): string[] {
  if (!userId) return [];
  try {
    const v: unknown = JSON.parse(localStorage.getItem(keyFor(userId)) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberSkipped(userId: string | null | undefined, question: string): void {
  if (!userId) return;
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify([...new Set([...readSkipped(userId), question])]));
  } catch {
    /* storage blocked: it may be asked once more */
  }
}
