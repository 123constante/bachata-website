import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

// 6 Poster: loud flyer type on the site's own amber. Look only, reads nothing.
const JoinPoster = ({ to, onClose }: Props) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="relative mx-4 my-3 overflow-hidden rounded-[12px] bg-primary px-[14px] pb-[12px] pt-[14px] text-black">
    <span aria-hidden="true" className="absolute right-[44px] top-[10px] rotate-[8deg] text-[54px] leading-none">&#128131;</span>
    <button type="button" aria-label="Close" onClick={onClose} className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center text-black/70">
      <X className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
    <p className="relative text-[30px] font-black uppercase leading-[29px] tracking-[-0.02em]">
      Dance
      <br />
      bachata?
    </p>
    <p className="mt-[8px] text-[14px] font-semibold leading-[18px]">Get your free dancer profile. Sign up with your email.</p>
    <Link to={to} className="mt-[10px] flex h-[46px] items-center justify-between rounded-[10px] bg-black px-[16px] text-[16px] font-extrabold text-primary">
      Join free
      <ArrowRight className="h-[20px] w-[20px]" aria-hidden="true" />
    </Link>
  </div>
);

export default JoinPoster;
