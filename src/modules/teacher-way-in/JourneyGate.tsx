// The next visit of a teacher with a compulsory blank (flags.teacherDancer): from home, /app or an account page to the first
// blank question, once per visit. Draws nothing. Mounted by AppChrome for a signed-in person only.
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { clearPostLoginPrompt } from '@/lib/auth-otp-routing';
import { currentHost, isEventSubdomain } from '@/lib/signedInHint';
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
    // On an event's own address "/" is the event page (tickets), not the home page.
    if (reading.current || visitAsked(uid) || isEventSubdomain(currentHost())) return;
    if (isTaskPage(pathname)) { markVisit(uid); return; }
    if (!mayAskOn(pathname, search)) return;
    reading.current = true; // nothing to ask, or no answer: one read per page load
    void journeyDue(uid, 'visit').then((due) => {
      const now = here.current;
      if (!due || !live.current || visitAsked(uid)) return;
      // Moved on meanwhile, or an organiser whom /account is about to send to their own home: not interrupted here.
      // The next home or account page of this visit asks again.
      if (!mayAskOn(now.pathname, now.search) || (due.organiser && /^\/account\/?$/i.test(now.pathname))) {
        reading.current = false;
        return;
      }
      // The one hop to /finish-profile after a first sign-in would pull them out of the questions.
      clearPostLoginPrompt();
      navigate(startJourney({ uid, way: 'visit', back: `${now.pathname}${now.search}` }, due));
    });
  }, [uid, pathname, search, navigate]);
  return null;
}
