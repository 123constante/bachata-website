import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

// 1 Ticket: a paper ticket with a tear-off stub. Look only, reads nothing.
const hole = (y: string) => `radial-gradient(circle 9px at calc(100% - 119px) ${y}, transparent 8.5px, #000 9px)`;
const mask = `${hole('0')}, ${hole('100%')}`;

const JoinTicket = ({ to, onClose }: Props) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="mx-4 my-3">
    <div
      className="flex overflow-hidden rounded-[12px] bg-[#f7f3ea] text-[#2a1f10]"
      style={{ WebkitMaskImage: mask, WebkitMaskComposite: 'source-in', maskImage: mask, maskComposite: 'intersect' }}
    >
      <div className="min-w-0 flex-1 py-[12px] pl-[14px] pr-[10px]">
        <p className="text-[10px] font-bold uppercase leading-[14px] tracking-[0.14em] text-[#8a5a00]">Free &middot; Bachata Calendar</p>
        <p className="mt-[2px] text-[19px] font-extrabold leading-[22px]">Your dancer profile</p>
        <p className="mt-[4px] text-[12px] leading-[16px] text-[#5a4a30]">Sign up with your email. No password.</p>
      </div>
      <div className="flex w-[118px] shrink-0 flex-col items-end justify-between border-l-2 border-dashed border-[#2a1f10]/40 bg-primary">
        <button type="button" aria-label="Close" onClick={onClose} className="inline-flex h-[44px] w-[44px] items-center justify-center text-black/70">
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
        <Link to={to} className="mx-[10px] mb-[10px] flex h-[44px] items-center justify-center self-stretch rounded-[8px] bg-black text-[14px] font-bold text-primary">
          Join free
        </Link>
      </div>
    </div>
  </div>
);

export default JoinTicket;
