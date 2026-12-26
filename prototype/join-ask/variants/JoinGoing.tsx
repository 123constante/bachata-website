import { Link } from 'react-router-dom';
import { User, X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

// 3 Going: faceless places on the night, one of them is you. Look only, reads nothing.
const JoinGoing = ({ to, onClose }: Props) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="relative mx-4 my-3 rounded-[14px] border border-white/10 bg-[#1c1230] p-[12px] text-white">
    <button type="button" aria-label="Close" onClick={onClose} className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center text-white/70">
      <X className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
    <div className="flex items-center pr-[36px]" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="-mr-[10px] flex h-[38px] w-[38px] items-center justify-center rounded-full border-2 border-[#1c1230] bg-[#3a2c55] text-white/55">
          <User className="h-[18px] w-[18px]" />
        </span>
      ))}
      <span className="relative flex h-[38px] items-center rounded-full border-2 border-[#1c1230] bg-primary px-[12px] text-[13px] font-extrabold text-black">+ You</span>
    </div>
    <div className="mt-[10px] flex items-end gap-[10px]">
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-bold leading-[20px]">Going dancing? Add your name.</p>
        <p className="mt-[2px] text-[12px] leading-[16px] text-white/70">Free dancer profile. Sign up with your email.</p>
      </div>
      <Link to={to} className="inline-flex h-[44px] shrink-0 items-center rounded-full bg-primary px-[16px] text-[14px] font-bold text-primary-foreground">
        Join free
      </Link>
    </div>
  </div>
);

export default JoinGoing;
