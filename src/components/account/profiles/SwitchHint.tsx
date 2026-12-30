// The one line that points at the dancer bar's Switch button: once per browser, for a person with a second area.
import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { fetchMyRoles, myRolesQueryKey } from '@/modules/areas/home/rolesApi';
import { AREAS } from '@/modules/areas/shared/look/areas';
import { heldDj, heldTeacher } from './switchR4Model';

const SEEN_KEY = 'bc-switch-hint-seen';

const seen = () => {
  try { return localStorage.getItem(SEEN_KEY) === '1'; } catch { return true; }
};

export function SwitchHint({ organiser, children }: { organiser: boolean; children: ReactNode }) {
  const uid = useAuth().user?.id;
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles });
  const [fresh] = useState(() => !seen());
  const [closed, setClosed] = useState(false);
  const area = heldTeacher(roles.data) ? AREAS.teacher.area : heldDj(roles.data) ? AREAS.dj.area : organiser ? AREAS.organiser.area : null;
  const show = fresh && !closed && area !== null && roles.data !== undefined;
  if (show) {
    try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* private mode: the hint may show again */ }
  }
  return (
    // Any tap here (the button, or the tip's own X) puts the tip away.
    <span style={{ position: 'relative', display: 'inline-flex' }} onClickCapture={() => setClosed(true)}>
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
