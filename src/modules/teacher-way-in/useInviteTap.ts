// The one tap of an invite or claim link. Signed out it opens the email step, and the claim runs by itself once they are signed in.
import { useCallback, useEffect, useRef, useState } from 'react';
import { inviteTap } from './draft';

/** run must hold its own lock: it is called once per tap, never again after a failure (the button is there for that). */
export function useInviteTap({ link, signedIn, open, run }: { /** The address of this link. */ link: string; signedIn: boolean; /** The link's own button is on screen. */ open: boolean; run: () => void }) {
  const [tapped, setTapped] = useState(() => inviteTap.has(link));
  const latest = useRef(run);
  useEffect(() => { latest.current = run; });
  const forget = useCallback(() => { inviteTap.drop(link); setTapped(false); }, [link]);
  useEffect(() => {
    if (!open || !signedIn || !tapped) return;
    inviteTap.drop(link);
    // State is cleared after the effect, never inside it (react-hooks/set-state-in-effect).
    queueMicrotask(() => setTapped(false));
    latest.current();
  }, [open, signedIn, tapped, link]);
  return {
    /** Signed out and tapped: the email step. */
    asking: open && !signedIn && tapped,
    tap: () => {
      if (signedIn) return latest.current();
      inviteTap.add(link);
      setTapped(true);
    },
    forget,
  };
}
