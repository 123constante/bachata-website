import { Link } from 'react-router-dom';
import { Camera, Plus, X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

// 2 Your page: an empty dancer page waiting for the visitor. Look only, reads nothing.
const JoinYourPage = ({ to, onClose }: Props) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="relative mx-4 my-3 rounded-[12px] border border-white/15 bg-card p-[12px] text-white">
    <button type="button" aria-label="Close" onClick={onClose} className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center text-white/70">
      <X className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
    <div className="flex items-center gap-[12px] pr-[32px]">
      <div className="relative flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-full border-2 border-dashed border-primary/70 text-primary">
        <Camera className="h-[22px] w-[22px]" aria-hidden="true" />
        <span className="absolute -bottom-[2px] -right-[2px] flex h-[20px] w-[20px] items-center justify-center rounded-full bg-primary text-black">
          <Plus className="h-[14px] w-[14px]" strokeWidth={3} aria-hidden="true" />
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-[17px] font-bold leading-[21px]">Your name here</p>
        <p className="text-[12px] leading-[16px] text-white/60">Your city &middot; Lead, follow or both</p>
      </div>
    </div>
    <p className="mt-[10px] text-[13px] leading-[18px] text-white/80">Make your free dancer page. Sign up with your email.</p>
    <Link to={to} className="mt-[10px] flex h-[44px] items-center justify-center rounded-[10px] bg-primary text-[15px] font-bold text-primary-foreground">
      Make my profile
    </Link>
  </div>
);

export default JoinYourPage;
