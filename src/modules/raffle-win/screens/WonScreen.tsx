// Winner journey W4a: "You won!" (signed in, not straight from sign-in). Controlled, unrouted.
import { Ticket } from './GateScreen';
import { flags } from '@/lib/featureFlags';
import { daysLeftLabel, winExpiryOn } from '../model';
import { DaysLeftPill } from './StatusScreen';

export default function WonScreen({ onChoose, daysLeft }: { onChoose: () => void; daysLeft?: number | null }) {
  const polish = flags.raffleWinPolish;
  const v2 = flags.raffleWinCopyV2;
  const pill = typeof daysLeft === 'number' && winExpiryOn() ? daysLeftLabel(daysLeft, true) : null;
  return (
    <main className="flex min-h-[100dvh] flex-col justify-center gap-4 bg-[#150a1c] px-5 py-6 text-[#f7ecd9]" data-testid="win-won">
      <h1 className="text-[46px] leading-[1.02] font-extrabold">You won!</h1>
      {pill ? <DaysLeftPill {...pill} /> : null}
      <Ticket
        title="Free entry to a bachata night. Pick which one."
        kicker={!v2}
        stub={v2 ? undefined : <div className="flex items-center gap-3"><span>Night</span><span className="flex-1 border-b-2 border-dashed border-[#24121f]/35 text-[13px] font-medium text-[#6d5560]">your pick goes here</span></div>}
      />
      {flags.raffleWinFixes ? null : <p className="self-start rounded-full bg-[#3ddbb4]/15 px-3 py-2 text-[13.5px] font-semibold text-[#3ddbb4]">You are signed in, so no WhatsApp needed.</p>}
      {polish && !v2 ? <p className="text-[15px] font-semibold">Your photo is how the venue recognises you at the door.</p> : null}
      <button type="button" onClick={onChoose} className="h-[56px] w-full rounded-[18px] bg-[#ec3458] text-[17px] font-bold text-white">Choose my night</button>
      {v2
        ? <p className="text-[12px] text-[#f7ecd9]/60">Your photo is how the venue recognises you at the door. Your photo and first name are also shown on the site.</p>
        : polish
        ? <p className="text-[12px] text-[#f7ecd9]/60">Winners&rsquo; photo and first name are shown on the site.</p>
        : <p className="text-[13px] text-[#f7ecd9]/60">By claiming this prize you agree to your photo and first name being shown publicly as a winner.</p>}
    </main>
  );
}
