// The teacher area: a compulsory blank opens the one journey first, once per visit. Then, or with nothing to ask, the area as today.
import { useEffect, useState, type ReactNode } from 'react';
import { TEACHER_LISTING_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { AREA_PATHS } from '@/lib/areaPaths';
import { journeyDue, journeyOn, startJourney, visitAsked, type JourneyDue } from './journeyDoor';
import { GateScreen, MessageUs } from './views/JoinScreens';

export function JourneyFirst({ children, wait }: { children: ReactNode; wait: ReactNode }) {
  const uid = useAuth().user?.id ?? null;
  const navigate = useNavigate();
  // The screen they asked for, with its return address (?returnTo=): the questions end here, not on Your areas.
  const { pathname, search, hash } = useLocation();
  const returnAfterQuestions = `${pathname}${search}${hash}`;
  const [open, setOpen] = useState(() => !journeyOn() || !uid || visitAsked(uid));
  const [gate, setGate] = useState<JourneyDue | null>(null);
  useEffect(() => {
    if (open) return;
    let live = true;
    void journeyDue(uid, 'visit').then((due) => {
      if (!live) return;
      if (due && uid) setGate(due);
      else setOpen(true);
    });
    return () => { live = false; };
  }, [open, uid]);
  if (!open && gate && uid) return (
    <div className="tj-page">
      <GateScreen
        count={gate.missing.length}
        help={<MessageUs href={dancerMessageUsUrl(TEACHER_LISTING_MESSAGE)} />}
        onAnswer={() => navigate(startJourney({ uid, way: 'visit', back: returnAfterQuestions, next: returnAfterQuestions }, gate), { replace: true })}
        onBack={() => navigate(AREA_PATHS.areas, { replace: true })}
      />
    </div>
  );
  return <>{open ? children : wait}</>;
}
