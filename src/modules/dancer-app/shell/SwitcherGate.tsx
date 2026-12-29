import { useContext, useState, type ReactNode } from 'react';
import { QueryClientContext, useQuery } from '@tanstack/react-query';
import ProfileSwitcher from '@/components/account/profiles/ProfileSwitcher';
import { useProfileSides } from '@/components/account/profiles/useProfileSides';
import { heldDj, heldTeacher } from '@/components/account/profiles/switchR4Model';
import { useAuth } from '@/hooks/useAuth';
import { fetchMyRoles, myRolesQueryKey } from '@/modules/areas/home/rolesApi';
import { AREAS } from '@/modules/areas/shared/look/areas';
import { flags } from '@/lib/featureFlags';
import { X } from 'lucide-react';

const DANCER_SWITCHER = { area: 'dancer' } as const;
export const SWITCH_HINT_KEY = 'bc-switch-hint-seen';

const seen = () => {
  try { return localStorage.getItem(SWITCH_HINT_KEY) === '1'; } catch { return true; }
};

/** The one line that points at the button: once per browser, for a person with a second area. */
function Hint({ organiser, children }: { organiser: boolean; children: ReactNode }) {
  const uid = useAuth().user?.id;
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles });
  const [fresh] = useState(() => !seen());
  const [closed, setClosed] = useState(false);
  const area = heldTeacher(roles.data) ? AREAS.teacher.area : heldDj(roles.data) ? AREAS.dj.area : organiser ? AREAS.organiser.area : null;
  const show = fresh && !closed && area !== null && roles.data !== undefined;
  if (show) {
    try { localStorage.setItem(SWITCH_HINT_KEY, '1'); } catch { /* private mode: the hint may show again */ }
  }
  return (
    <span style={{ position: 'relative', display: 'inline-flex' }} onClickCapture={(e) => { if (e.currentTarget.contains(e.target as Node)) setClosed(true); }}>
      {children}
      {show ? (
        <span className="th th-hintwrap" data-role="dancer">
          <span className="th-hint" role="status" data-testid="switch-hint">
            <span>You also have a <b>{area}. Tap here to go there.</b></span>
            <button type="button" aria-label="Close this tip"><X size={18} aria-hidden="true" /></button>
          </span>
        </span>
      ) : null}
    </span>
  );
}

/**
 * D129 + admin 1534: the strip button shows only once the sides have loaded. With a second area the first visit
 * in this browser also gets one hint line. Lazy-loaded by the shell, so these reads stay off its first load.
 */
const SwitcherGate = () => {
  const { state } = useProfileSides();
  const client = useContext(QueryClientContext);
  if (state.status !== 'ready') return null;
  const button = <ProfileSwitcher where={DANCER_SWITCHER} />;
  return flags.switchSheetV2 && client ? <Hint organiser={state.sides.some((s) => s.kind === 'organiser')}>{button}</Hint> : button;
};

export default SwitcherGate;
