import { switcherItems, type ProfileSide, type SwitcherWhere } from '@/lib/accountRouting';
import { AREA_PATHS } from '@/lib/areaPaths';
import type { RoleIntent, RoleRow } from '@/modules/areas/home/rolesApi';

/**
 * Dashboard switch, Round-4 everywhere (flag dashboardSwitchR4, docs/briefs/dashboard-switch-build.md).
 * The pure rules, one copy for the sheet and the Switch page.
 */

/** The roles that have no dashboard yet: a grey "Coming soon" row, never a link. */
export const COMING_SOON_ROLES = ['teacher', 'dj'] as const;
export type ComingSoonRole = (typeof COMING_SOON_ROLES)[number];
export const COMING_SOON_LABEL = 'Coming soon';
export const COMING_SOON_NAME: Record<ComingSoonRole, string> = { teacher: 'Teacher', dj: 'DJ' };

/**
 * Picked at onboarding: the role is in the sign-up answer (my_role_intent_v1 roles) and was not
 * later declined. Holding the role (my_roles_v1 active) does NOT count: owner, 2026-11-19 -- a
 * person who merely holds it sees no row. (my_profile_progress_v1 steps are NOT this signal: the
 * server lists a teacher / DJ step for a held role too.)
 */
export function pickedAtOnboarding(role: ComingSoonRole, intent: RoleIntent | undefined): boolean {
  return !!intent && intent.roles.includes(role) && !intent.declined.includes(role);
}

/** The Coming soon rows to show, in a fixed order. */
export function comingSoonRoles(intent: RoleIntent | undefined): ComingSoonRole[] {
  return COMING_SOON_ROLES.filter((r) => pickedAtOnboarding(r, intent));
}

/** Holds the teaching role: a my_roles_v1 row, role teacher, active. Unknown (loading / failed) is not held. */
export function heldTeacher(roles: RoleRow[] | undefined): boolean {
  return !!roles && roles.some((r) => r.role === 'teacher' && r.active);
}

/** comingSoonRoles, minus Teacher when the link is on and the person holds it (they get a live link instead). */
export function comingSoonRolesFor(intent: RoleIntent | undefined, roles: RoleRow[] | undefined, linkOn: boolean): ComingSoonRole[] {
  const soon = comingSoonRoles(intent);
  return linkOn && heldTeacher(roles) ? soon.filter((r) => r !== 'teacher') : soon;
}

/** The top-right button: "Switch" even with ONE profile (the sheet then holds it and + Add a profile). */
export const SWITCH_WORD = 'Switch';
export const SWITCH_TITLE = 'Switch profile';

/** Holds the DJ role: a my_roles_v1 row, role dj, active. Unknown (loading / failed) is not held. Same rule as heldTeacher. */
export function heldDj(roles: RoleRow[] | undefined): boolean {
  return !!roles && roles.some((r) => r.role === 'dj' && r.active);
}

/** New Switch sheet (flag switchSheetV2): one card per profile. */
export type SheetRole = 'dancer' | 'organiser' | 'teacher' | 'dj';
export interface SheetCard {
  key: string;
  role: SheetRole;
  current: boolean;
  to: string;
  /** Dancer and organiser cards carry their side (name and photo); Teacher and DJ do not. */
  side?: ProfileSide;
}

/** The cards in order: Dancer, Organiser(s), Teacher if held, DJ if held. `roles` undefined (loading / failed) = no Teacher or DJ. */
export function sheetCards(sides: readonly ProfileSide[], roles: RoleRow[] | undefined, where: SwitcherWhere): SheetCard[] {
  const items = switcherItems(sides, where);
  const cards: SheetCard[] = [];
  for (const kind of ['dancer', 'organiser'] as const) {
    for (const i of items.filter((x) => x.kind === kind)) cards.push({ key: i.key, role: kind, current: i.current, to: i.to, side: i });
  }
  if (heldTeacher(roles)) cards.push({ key: 'teacher', role: 'teacher', current: where.area === 'teacher', to: AREA_PATHS.teacher });
  if (heldDj(roles)) cards.push({ key: 'dj', role: 'dj', current: where.area === 'dj', to: AREA_PATHS.dj });
  return cards;
}

/** The roles not held, for the "Add a profile" benefit cards. Teacher and DJ only when the roles read succeeded. */
export function missingRoles(sides: readonly ProfileSide[], roles: RoleRow[] | undefined): Array<'teacher' | 'dj' | 'organiser'> {
  const out: Array<'teacher' | 'dj' | 'organiser'> = [];
  if (roles && !heldTeacher(roles)) out.push('teacher');
  if (roles && !heldDj(roles)) out.push('dj');
  if (!sides.some((s) => s.kind === 'organiser')) out.push('organiser');
  return out;
}
