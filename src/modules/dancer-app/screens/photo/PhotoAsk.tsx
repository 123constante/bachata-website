import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { MY_TICKETS_ACCOUNT_PATH } from '@/lib/accountRouting';
import { flags } from '@/lib/featureFlags';
import type { PhotoAskKind } from '../../shell/routes';
import { CreamPage } from '../cream/CreamPage';
import { Message } from '../cream/Signup';
import '../onboarding/posterFonts.css';
import './photoAsk.css';

/** "Not now" waits this long for its answer to be kept, then goes on all the same. */
const DECLINE_LIMIT_MS = 3000;

/**
 * The three drawn screens of the sign-in photo ask (prototype/dancers-cream: needphoto, redo, usedup). The words are the
 * drawing's. Every button replaces this page, so Back never opens the ask again.
 */
export const PhotoAsk = ({ kind, tomorrow, carryOn, onUpload }: { kind: PhotoAskKind; /** The day's photo tries are used up. */ tomorrow: boolean; carryOn: string; onUpload: () => void }) => {
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const acted = useRef(false);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);
  const go = (to: string) => navigate(to, { replace: true });
  const notNow = async () => {
    if (acted.current) return;
    acted.current = true;
    setLeaving(true);
    // Kept or not, they go on: a failure only means being asked again at the next sign-in.
    await Promise.race([rpcLoose('decline_my_photo_redo_v1').catch(() => null), new Promise((done) => { setTimeout(done, DECLINE_LIMIT_MS); })]);
    if (here.current) go(carryOn); // left with the phone's Back meanwhile: a late answer moves nobody
  };
  const upload = () => { if (!acted.current) onUpload(); };
  const tickets = flags.publicTicketing ? { quiet: 'My tickets', onQuiet: () => go(MY_TICKETS_ACCOUNT_PATH) } : {};
  return (
    <div className="photo-ask">
      <CreamPage locked={leaving} testId={`photo-ask-${tomorrow ? 'tomorrow' : kind}`}>
        {tomorrow ? (
          <Message title="Add your photo tomorrow" sub={'You have used all of today\u2019s photo tries. You can carry on for now. We will ask again next time you sign in.'} main="Carry on" onMain={() => go(carryOn)} {...tickets} />
        ) : kind === 'add' ? (
          <Message title="Add your photo" sub="Every dancer has a photo. Add yours to carry on. Your tickets are still under Tickets." main="Upload photo" onMain={upload} {...tickets} />
        ) : (
          <Message title="Take a new photo" sub="Your photo still has a background. We now remove the background on every profile." main="Upload photo" onMain={upload} quiet="Not now" onQuiet={() => void notNow()} />
        )}
      </CreamPage>
    </div>
  );
};
