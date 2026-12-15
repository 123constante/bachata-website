// Winner journey W4a: "You won!" (signed in, not straight from sign-in). Controlled, unrouted.
import { Ticket } from './GateScreen';
import { daysLeftLabel, winExpiryOn } from '../model';
import { DaysLeftPill } from './StatusScreen';

export default function WonScreen({ onChoose, daysLeft }: { onChoose: () => void; daysLeft?: number | null }) {
  const pill = typeof daysLeft === 'number' && winExpiryOn() ? daysLeftLabel(daysLeft, true) : null;
  return (
    <main className="flex min-h-[100dvh] flex-col justify-center gap-4 bg-[#150a1c] px-5 py-6 text-[#f7ecd9]" data-testid="win-won">
      <h1 className="text-[46px] leading-[1.02] font-extrabold">You won!</h1>
      {pill ? <DaysLeftPill {...pill} /> : null}
      <Ticket
        title="Free entry to a bachata night. Pick which one."
        kicker={false}
      />
      <button type="button" onClick={onChoose} className="h-[56px] w-full rounded-[18px] bg-[#ec3458] text-[17px] font-bold text-white">Choose my night</button>
      <p className="text-[12px] text-[#f7ecd9]/60">Your photo is how the venue recognises you at the door. Your photo and first name are also shown on the site.</p>
    </main>
  );
}
