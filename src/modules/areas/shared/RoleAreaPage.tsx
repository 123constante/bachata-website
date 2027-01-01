import { Card, PrimaryButton, StatusTag } from '@/modules/organiser/ui';
import { AREA_TONE, areaAction, type areaStatus } from '../home/areaStatus';
import { DoYouSheet } from '../home/DoYouSheet';
import { REAL_ROLE_WRITERS, type RoleWriters } from '../home/rolesApi';
import type { BlockedPaths } from './BlockedState';
import { ROLE_NOUN, type Role } from './fieldRegistry';
import { RoleAreaFrame } from './RoleAreaFrame';
import { TeacherHome } from './screens/TeacherHome';
import { useAddRole, useRoleHome } from './useRoleHome';
import { AREA_PATHS } from '@/lib/areaPaths';
import { Navigate, useNavigate } from 'react-router-dom';
import { MyClassesScreen } from './screens/MyClassesScreen';
import { SharePageScreen } from './screens/SharePageScreen';
import { areaGate } from './screens/TeacherHome';

export interface RoleAreaPaths {
  /** This role's details edit page. */
  profile: string;
  /** Where the back link goes (the account home). */
  back: string;
  backLabel?: string;
  /** Where the no-profile and signed-out states send the person. */
  blocked: BlockedPaths;
}

/**
 * The area page of a role the person has not added (or said no to): the SAME status words and the SAME action Your
 * areas offers (areaStatus / areaAction), never a details count or Edit (F1). A direct link lands somewhere that works.
 */
export function NotAddedCard({ role, status, writers }: { role: 'teacher' | 'dj'; status: ReturnType<typeof areaStatus>; writers: RoleWriters }) {
  const { asking, ask, close, done } = useAddRole(role);
  const action = areaAction(role, status);
  return (
    <Card label={`Your ${ROLE_NOUN[role]} details`} variant="padded" testId="not-added-card">
      <div className="flex items-center justify-between gap-[12px]">
        <StatusTag tone={AREA_TONE[status.kind]} testId={`area-status-${role}`}>{status.words}</StatusTag>
        {action.kind === 'ask' && <PrimaryButton testId="area-action-ask" onClick={ask}>{action.label}</PrimaryButton>}
      </div>
      {asking && <DoYouSheet role={role} writers={writers} onDone={done} onClose={close} />}
    </Card>
  );
}

/** The teacher / DJ home: the drawn screen on the person's own data. */
export function RoleAreaPage({ role, paths, writers = REAL_ROLE_WRITERS }: { role: Role; paths: RoleAreaPaths; writers?: RoleWriters }) {
  const { asking, ask, close, done } = useAddRole(role);
  const { home } = useRoleHome(role, paths, ask, writers);
  const navigate = useNavigate();
  // Not a teacher yet, or no dancer profile: the drawn bar is Back and what the screen is about.
  const title = home.state === 'noProfile' ? 'One thing first' : home.state === 'notAdded' || home.state === 'saidNo' ? ROLE_TITLE[role] : null;
  return (
    <RoleAreaFrame role={role} testId={`${role}-area`} back={title ? { title, onBack: () => navigate(paths.back) } : undefined}>
      <TeacherHome {...home} />
      {asking && <DoYouSheet role={role} writers={writers} onDone={done} onClose={close} />}
    </RoleAreaFrame>
  );
}

const ROLE_TITLE: Record<Role, string> = { teacher: 'Teacher', dj: 'DJ' };

/** My classes / Share my page: their own addresses, on the same reads as the home. */
export function RoleSubPage({ role, screen, paths }: { role: Role; screen: 'classes' | 'share'; paths: RoleAreaPaths }) {
  const { home, classes, share } = useRoleHome(role, paths, () => {});
  const navigate = useNavigate();
  const area = AREA_PATHS[role];
  const title = screen === 'share' ? 'Share my page' : role === 'dj' ? 'My events' : 'My classes';
  // Nothing of this role to show here: the home says why and offers the way on.
  const nothing = home.state === 'notAdded' || home.state === 'saidNo' || (screen === 'classes' && home.state === 'ready' && classes.gigsState === 'ready' && classes.gigs.length === 0);
  if (nothing) return <Navigate to={area} replace />;
  return (
    <RoleAreaFrame role={role} testId={`${role}-${screen}`} back={{ title, onBack: () => navigate(area) }}>
      {areaGate(home) ?? (screen === 'classes' ? <MyClassesScreen {...classes} /> : <SharePageScreen {...share} />)}
    </RoleAreaFrame>
  );
}
