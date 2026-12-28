// The next visit of a teacher with a compulsory blank (flags.teacherDancer): from home, /app or an account page to the first
// blank question, once per visit. Draws nothing. Mounted by AppChrome for a signed-in person only.
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isTaskPage, journeyDue, markVisit, mayAskOn, startJourney, visitAsked } from './journeyDoor';

export default function JourneyGate({ uid }: { uid: string }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const here = useRef({ pathname, search });
  useEffect(() => { here.current = { pathname, search }; }, [pathname, search]);
  const reading = useRef(false);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  useEffect(() => {
    if (reading.current || visitAsked(uid)) return;
    if (isTaskPage(pathname)) { markVisit(uid); return; }
    if (!mayAskOn(pathname, search)) return;
    reading.current = true; // one read per page load
    void journeyDue(uid, 'visit').then((due) => {
      const now = here.current;
      // Moved on, or asked at another door meanwhile: this page is not interrupted.
      if (!due || !live.current || visitAsked(uid) || !mayAskOn(now.pathname, now.search)) return;
      navigate(startJourney({ uid, way: 'visit', back: `${now.pathname}${now.search}` }, due));
    });
  }, [uid, pathname, search, navigate]);
  return null;
}
