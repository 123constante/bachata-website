import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

// 7 Tick list: three things the profile does today. Look only, reads nothing.
const JoinTickList = ({ to, onClose }: Props) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="relative mx-4 my-3 rounded-[12px] border border-primary/50 bg-[#0b0b0b] p-[12px] text-white">
    <button type="button" aria-label="Close" onClick={onClose} className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center text-white/70">
      <X className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
    <p className="pr-[36px] text-[16px] font-bold leading-[20px]">A free profile for dancers</p>
    <ul className="mt-[8px] space-y-[5px] text-[13px] leading-[18px] text-white/85">
      {[
        <>Your own dancer page with your photo</>,
        <>Say you&rsquo;re going to a night</>,
        <>Say if you&rsquo;re looking for a dance partner</>,
      ].map((line, i) => (
        <li key={i} className="flex items-start gap-[8px]">
          <Check className="mt-[2px] h-[14px] w-[14px] shrink-0 text-primary" strokeWidth={3} aria-hidden="true" />
          <span>{line}</span>
        </li>
      ))}
    </ul>
    <div className="mt-[10px] flex items-center gap-[10px]">
      <Link to={to} className="inline-flex h-[44px] shrink-0 items-center rounded-[10px] bg-primary px-[18px] text-[15px] font-bold text-primary-foreground">
        Join free
      </Link>
      <p className="text-[12px] leading-[16px] text-white/60">Sign up with your email.</p>
    </div>
  </div>
);

export default JoinTickList;
