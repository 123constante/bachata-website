import { Card, PrimaryButton, StatusTag } from '@/modules/organiser/ui';
import { AREA_TONE, areaAction, type areaStatus } from '../home/areaStatus';
import { DoYouSheet } from '../home/DoYouSheet';
import { REAL_ROLE_WRITERS, type RoleWriters } from '../home/rolesApi';
import type { BlockedPaths } from './BlockedState';
import { ROLE_NOUN, type Role } from './fieldRegistry';
import { RoleAreaFrame } from './RoleAreaFrame';
import { TeacherHome } from './screens/TeacherHome';
import { useAddRole, useRoleHome } from './useRoleHome';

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
  const home = useRoleHome(role, paths, ask);
  return (
    <RoleAreaFrame role={role} testId={`${role}-area`}>
      <TeacherHome {...home} />
      {asking && <DoYouSheet role={role} writers={writers} onDone={done} onClose={close} />}
    </RoleAreaFrame>
  );
}
