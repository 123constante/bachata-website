// Winner journey W4a: signed-out gate. Controlled, unrouted. Copy is the frozen prototype's.
import { Link } from 'react-router-dom';
import { winAuthHref, winExpiryOn } from '../model';

export const FROM_AUTH_KEY = 'raffle_win_from_auth';
const markFromAuth = () => {
  try { sessionStorage.setItem(FROM_AUTH_KEY, '1'); } catch { /* storage blocked */ }
};

const KICKER = 'Free entry · one night';

export function Ticket({ title, stub, heading, kicker = true }: { title: string; stub?: React.ReactNode; heading?: boolean; kicker?: boolean }) {
  return (
    <div className="w-full rounded-3xl bg-[#f7ecd9] text-[#24121f] overflow-hidden">
      <div className="p-5">
        {kicker ? <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#ec3458]">{KICKER}</p> : null}
        {heading
          ? <h1 className="mt-2 text-[34px] leading-[1.02] font-extrabold">{title}</h1>
          : <p className="mt-2 text-[17px] font-semibold">{title}</p>}
      </div>
      {stub ? <div className="border-t-2 border-dashed border-[#24121f]/30 p-5 text-[15px] font-semibold">{stub}</div> : null}
    </div>
  );
}

function GatePolished({ token }: { token: string }) {
  return (
    <main className="flex min-h-[100dvh] flex-col justify-center gap-4 bg-[#150a1c] px-5 py-6 text-[#f7ecd9]" data-testid="win-gate">
      <Ticket heading kicker={false} title="You won a free night" stub={<span>Sealed. Sign in to open it.</span>} />
      <Link
        to={winAuthHref(token)}
        onClick={markFromAuth}
        className="flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#ec3458] text-[17px] font-bold text-white"
      >
        Sign in to claim
      </Link>
      <details className="text-[14px] text-[#f7ecd9]/70" data-testid="win-gate-why">
        <summary className="flex min-h-[44px] cursor-pointer items-center underline underline-offset-4">Why sign in?</summary>
        {/* hunt_w3_b74_fixed: only say how long the win lasts when the expiry switch says so. */}
        <p className="pb-2">{winExpiryOn() ? 'This win runs out after 60 days, so claim it soon and keep the link private.' : 'Keep this link private.'}</p>
        <p>The first account to sign in keeps the prize. Do not forward this link.</p>
      </details>
    </main>
  );
}

export default function GateScreen({ token }: { token: string }) {
  return <GatePolished token={token} />;
}
