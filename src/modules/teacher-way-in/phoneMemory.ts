// What one person's phone remembers about the teacher journey after the tab is closed (flags.teacherDancer). The server keeps
// every saved answer; these two it cannot hold: styles ticked before there is a teaching role, and "No" or "Skip" on an extra
// (the server's default is the same false). Per user id; cleared at sign-out (lib/personScopedStorage holds the same prefix).
export type AskedExtra = 'years' | 'private';
type Kept = { styles?: string[]; asked?: AskedExtra[] };

export const KEPT_PREFIX = 'teach.kept:';

const read = (uid: string): Kept => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT_PREFIX + uid) ?? '{}') as Kept | null;
    return kept && typeof kept === 'object' ? kept : {};
  } catch {
    return {};
  }
};
const write = (uid: string, kept: Kept): void => {
  try {
    if (kept.styles?.length || kept.asked?.length) localStorage.setItem(KEPT_PREFIX + uid, JSON.stringify(kept));
    else localStorage.removeItem(KEPT_PREFIX + uid);
  } catch {
    /* storage blocked: asked again, as before */
  }
};
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export const keptStyles = (uid: string): string[] => list(read(uid).styles);
/** An empty list forgets them. */
export const keepStyles = (uid: string, styles: string[]): void => write(uid, { ...read(uid), styles });
export const askedExtras = (uid: string): string[] => list(read(uid).asked);
export const markExtra = (uid: string, extra: AskedExtra, asked: boolean): void => {
  const kept = read(uid);
  const rest = (list(kept.asked) as AskedExtra[]).filter((x) => x !== extra);
  write(uid, { ...kept, asked: asked ? [...rest, extra] : rest });
};
