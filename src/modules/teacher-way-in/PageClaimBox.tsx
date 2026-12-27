// On a live teacher page: "Is this you?" while nobody holds it, "This is your page" for its owner, else nothing.
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { AREA_PATHS } from '@/lib/areaPaths';
import { flags } from '@/lib/featureFlags';
import { rt } from '@/modules/person-page/restore/tokens';
import { readPageState } from './api';
import { teachPageStateKey, teachYouHref } from './paths';

const box = { borderRadius: 14, border: `1px solid ${rt.rule}`, background: 'rgba(255,255,255,0.05)', padding: 12, textAlign: 'center' as const };
const main = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 48, borderRadius: 10, border: 0, background: rt.accent, color: rt.onAccent, fontSize: 15, fontWeight: 700, fontFamily: rt.fonts.body, cursor: 'pointer' };

const ClaimBox = ({ profileId }: { profileId: string }) => {
  const navigate = useNavigate();
  const { user, authStatus } = useAuth();
  const { data: owner, isError } = useQuery({
    queryKey: teachPageStateKey(profileId, user?.id),
    queryFn: () => readPageState(profileId),
    enabled: authStatus === 'ready',
    retry: 1,
  });
  if (isError) return null;
  if (owner === 'free') return (
    <div style={box} data-testid="claim-box">
      <button type="button" style={main} onClick={() => navigate(teachYouHref(profileId))} data-testid="claim">Is this you?</button>
      <p style={{ margin: '8px 0 0', color: rt.mute, fontSize: 12 }}>Make this page yours. Free.</p>
    </div>
  );
  if (owner === 'mine') return (
    <div style={box} data-testid="mine-box">
      <p style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 700 }}>This is your page</p>
      <button type="button" style={main} onClick={() => navigate(`${AREA_PATHS.teacher}/details`)}>Edit my page</button>
    </div>
  );
  return null;
};

export const PageClaimBox = ({ profileId }: { profileId: string }) => (flags.teacherWayIn ? <ClaimBox profileId={profileId} /> : null);
