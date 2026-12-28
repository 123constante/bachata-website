import type { MemberRole } from '../tickets/ticketModel';

/** The admin list. The admin app has no public address: it runs on the owner's PC only (owner click 2026-12-28). */
export const ADMIN_HREF = 'http://localhost:3000/admin';

/** Who is looking. `isAdmin` comes from useIsAdmin (the server re-checks every read and write). */
export interface Viewer { isAdmin: boolean }

/** The role a screen acts on: an admin counts as the owner of every event (owner rule 2026-12-28); anyone else keeps their own role. */
export const effectiveRole = <R extends MemberRole>(viewer: Viewer, orgRole: R | null | undefined): R | 'owner' | null =>
  (viewer.isAdmin ? 'owner' : orgRole ?? null);
