import { useParams } from 'react-router-dom';
import { useSeo } from '@/lib/seo/useSeo';
import { useNoindexMeta } from '@/hooks/useNoindexMeta';
import { InvitePage } from '@/modules/teacher-way-in/views/InviteScreens';
import { CLAIM_ANYONE_ENABLED } from './claimAnyoneFlag';
import ClaimAnyonePage, { ClaimScreen } from './ClaimAnyonePage';
import type { ClaimPeek, ClaimRole } from './claimAnyoneApi';
import { peekTeacherAdminClaim, redeemTeacherAdminClaim } from './teacherAdminClaimApi';

/** /claim/teacher-link/:token (flag teacherAdminClaim). Switch CLAIM_ANYONE_ENABLED on: the claim screen for anyone. */
export default function TeacherLinkClaimPage() {
  return CLAIM_ANYONE_ENABLED ? <ClaimAnyonePage /> : <TeacherOnlyClaimPage />;
}

const TEACHING: ClaimRole[] = ['teaching'];
const peekLink = async (token: string): Promise<ClaimPeek> => ({
  ...(await peekTeacherAdminClaim(token)), roles: TEACHING, photoUrl: null, djName: null,
});
const redeemLink = async (token: string) => {
  const { status, ok } = await redeemTeacherAdminClaim(token);
  return { status, ok, roles: TEACHING };
};

/** Switch off: the same screens, for a teacher only. */
function TeacherOnlyClaimPage() {
  useNoindexMeta(true);
  useSeo({ title: 'Claim your profile', description: 'Make your teacher profile yours on Bachata Calendar.' });
  const { token = '' } = useParams<{ token: string }>();
  return (
    <InvitePage testId="teacher-link-claim">
      <ClaimScreen key={token} token={token} peekLink={peekLink} redeemLink={redeemLink} surface="teacher_link_claim" />
    </InvitePage>
  );
}
