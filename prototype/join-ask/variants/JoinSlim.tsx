import { Link } from 'react-router-dom';
import { ChevronRight, X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

// 8 Slim strip: one quiet line that takes the least room. Look only, reads nothing.
const JoinSlim = ({ to, onClose }: Props) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="mx-4 my-2 flex min-h-[48px] items-center rounded-[14px] border border-white/15 bg-white/[0.07] pl-[12px] text-white">
    <span aria-hidden="true" className="text-[18px] leading-none">&#128131;</span>
    <p className="ml-[8px] min-w-0 flex-1 py-[6px] text-[13px] font-semibold leading-[17px]">New here? Make a free dancer profile.</p>
    <Link to={to} className="inline-flex h-[44px] shrink-0 items-center pl-[8px] text-[14px] font-bold text-primary">
      Join free
      <ChevronRight className="h-[16px] w-[16px]" aria-hidden="true" />
    </Link>
    <button type="button" aria-label="Close" onClick={onClose} className="inline-flex h-[44px] w-[40px] shrink-0 items-center justify-center text-white/60">
      <X className="h-[16px] w-[16px]" aria-hidden="true" />
    </button>
  </div>
);

export default JoinSlim;
