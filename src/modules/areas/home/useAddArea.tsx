// "Add" on Teacher or DJ, from the Switch sheet and from Your areas: the DoYouSheet, then into the area.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { AREA_PATHS } from '@/lib/areaPaths';
import { openJourney } from '@/modules/teacher-way-in/journeyDoor';
import { requestSwitch } from '@/modules/areas/shared/leaveGuard';
import { DoYouSheet } from './DoYouSheet';
import { REAL_ROLE_WRITERS, myRoleIntentQueryKey, myRolesQueryKey, type RoleWriters } from './rolesApi';

export function useAddArea(writers: RoleWriters = REAL_ROLE_WRITERS) {
  const uid = useAuth().user?.id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [asking, setAsking] = useState<'teacher' | 'dj' | null>(null);

  const done = async (role: 'teacher' | 'dj', yes: boolean) => {
    setAsking(null);
    void qc.invalidateQueries({ queryKey: myRolesQueryKey(uid) });
    void qc.invalidateQueries({ queryKey: myRoleIntentQueryKey(uid) });
    void qc.invalidateQueries({ queryKey: ['my-profile-progress'] });
    if (!yes) return;
    const from = window.location.pathname;
    const href = role === 'teacher' ? await openJourney({ uid, way: 'add', back: AREA_PATHS.areas }) : null;
    // Went elsewhere while it was read: not pulled back.
    // A form with unsaved typing asks Discard first; nothing is thrown away before that answer.
    if (window.location.pathname === from) requestSwitch(() => navigate(href ?? AREA_PATHS[role]));
  };

  const sheet = asking ? <DoYouSheet key={asking} role={asking} writers={writers} onDone={(yes) => done(asking, yes)} onClose={() => setAsking(null)} /> : null;
  return { ask: setAsking, sheet };
}
