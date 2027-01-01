// The one tap of an invite or claim link. Signed out it opens the email step, and the claim runs by itself once they are signed in.
import { useEffect, useRef, useState } from 'react';
import { inviteTap } from './draft';

/** run must hold its own lock: it is called once per tap, never again after a failure (the button is there for that). */
export function useInviteTap({ link, signedIn, open, run }: { /** The address of this link. */ link: string; signedIn: boolean; /** The link's own button is on screen. */ open: boolean; run: () => void }) {
  const [tapped, setTapped] = useState(() => inviteTap.read() === link);
  const latest = useRef(run);
  latest.current = run;
  const forget = () => { inviteTap.clear(); setTapped(false); };
  useEffect(() => {
    if (!open || !signedIn || !tapped) return;
    forget();
    latest.current();
  }, [open, signedIn, tapped]);
  return {
    /** Signed out and tapped: the email step. */
    asking: open && !signedIn && tapped,
    tap: () => {
      if (signedIn) return latest.current();
      inviteTap.write(link);
      setTapped(true);
    },
    forget,
  };
}
