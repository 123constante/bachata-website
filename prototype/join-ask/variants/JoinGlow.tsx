import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

// 9 Glow: a neon-edged welcome in the festival colours. Look only, reads nothing.
const JoinGlow = ({ to, onClose }: Props) => (
  <div
    role="region"
    aria-label="Join"
    data-testid="join-ask"
    className="relative mx-4 my-4 rounded-[16px] bg-gradient-to-r from-festival-pink via-festival-purple to-primary p-[2px]"
    style={{ boxShadow: '0 0 22px hsl(var(--festival-pink) / 0.45)' }}
  >
    <div className="rounded-[14px] bg-[#0d0714] px-[14px] pb-[14px] pt-[14px] text-center text-white">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center text-white/70">
        <X className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
      <p className="text-[11px] font-semibold uppercase leading-[16px] tracking-[0.16em] text-festival-pink">For dancers</p>
      <p className="mx-[24px] mt-[2px] bg-gradient-to-r from-festival-pink to-primary bg-clip-text text-[22px] font-extrabold leading-[26px] text-transparent">Welcome to the bachata scene</p>
      <p className="mt-[4px] text-[13px] leading-[18px] text-white/75">Free dancer profile. Sign up with your email.</p>
      <Link to={to} className="mt-[12px] inline-flex h-[44px] items-center rounded-full bg-white px-[30px] text-[15px] font-bold text-black">
        Join free
      </Link>
    </div>
  </div>
);

export default JoinGlow;
