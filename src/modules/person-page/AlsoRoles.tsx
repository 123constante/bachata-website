import { cn } from '@/lib/utils';
import type { PersonRole } from '@/lib/searchEntities';
import { RoleSwitch } from './RoleSwitchBar';

type Props = {
  /** The role page this bar sits on: that role is left out of the bar. */
  current: PersonRole;
  id: string | undefined;
  /** Kept so existing callers compile; the hrefs come from badges.ts. */
  slug?: string | null;
  /** Layout box (padding / width) for the row. Lives HERE so a null row leaves no empty box on the page. */
  className?: string;
};

/**
 * The role switcher on a role page (nothing in a tab of /people/:id, nothing until the badge read answers; RoleSwitch owns both).
 * The W2-C Back row + role switcher, bled to the page edge (every caller's
 * box is px-4) so its soft fade meets the page under it, not a padded box. The caller's classes are
 * kept; the bar's own fade sets its vertical padding.
 */
export function AlsoRoles(props: Props) {
  return <RoleSwitch current={props.current} id={props.id} slug={props.slug} className={cn('-mx-4 px-4', props.className)} />;
}
