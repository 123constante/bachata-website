// The teacher area: a compulsory blank opens the one journey first, once per visit. Then, or with nothing to ask, the area as today.
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { AREA_PATHS } from '@/lib/areaPaths';
import { journeyDue, journeyOn, startJourney, visitAsked } from './journeyDoor';

export function JourneyFirst({ children, wait }: { children: ReactNode; wait: ReactNode }) {
  const uid = useAuth().user?.id ?? null;
  const navigate = useNavigate();
  const [open, setOpen] = useState(() => !journeyOn() || !uid || visitAsked(uid));
  useEffect(() => {
    if (open) return;
    let live = true;
    void journeyDue(uid, 'visit').then((due) => {
      if (!live) return;
      if (due && uid) navigate(startJourney({ uid, way: 'visit', back: AREA_PATHS.areas }, due), { replace: true });
      else setOpen(true);
    });
    return () => { live = false; };
  }, [open, uid, navigate]);
  return <>{open ? children : wait}</>;
}
