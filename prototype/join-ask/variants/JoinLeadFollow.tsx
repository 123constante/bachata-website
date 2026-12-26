import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

// 4 Lead or follow: the first profile question is the way in. Look only, reads nothing.
// Every answer opens the same sign-up; the build must carry the answer or sign-up asks it again.
const JoinLeadFollow = ({ to, onClose }: Props) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="relative mx-4 my-3 rounded-[12px] bg-gradient-to-br from-[#3a1658] to-[#160a26] px-[12px] pb-[12px] pt-[10px] text-white">
    <button type="button" aria-label="Close" onClick={onClose} className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center text-white/70">
      <X className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
    <p className="pr-[36px] text-[11px] font-semibold uppercase leading-[16px] tracking-[0.12em] text-primary">Join free &middot; start here</p>
    <p className="mt-[2px] pr-[36px] text-[21px] font-extrabold leading-[25px]">Lead, follow, or both?</p>
    <div className="mt-[10px] grid grid-cols-3 gap-[8px]">
      {['Lead', 'Follow', 'Both'].map((w) => (
        <Link key={w} to={to} className="flex h-[46px] items-center justify-center rounded-[10px] border border-white/30 bg-white/10 text-[15px] font-bold">
          {w}
        </Link>
      ))}
    </div>
    <p className="mt-[8px] text-[12px] leading-[16px] text-white/65">Free dancer profile. Sign up with your email.</p>
  </div>
);

export default JoinLeadFollow;
