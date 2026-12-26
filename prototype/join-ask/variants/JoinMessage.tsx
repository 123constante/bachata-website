import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

// 10 Message: reads like a chat message from the site. Look only, reads nothing.
const JoinMessage = ({ to, onClose }: Props) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="mx-4 my-3 flex items-end gap-[8px]">
    <span aria-hidden="true" className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-primary text-[20px] leading-none">&#128131;</span>
    <div className="relative min-w-0 flex-1 rounded-[16px] rounded-bl-[4px] bg-white p-[10px] text-[#111]">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center text-black/55">
        <X className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
      <p className="pr-[34px] text-[11px] font-bold leading-[15px] text-[#a35f00]">Bachata Calendar</p>
      <p className="mt-[2px] text-[14px] leading-[19px]">New here? Make a free dancer profile, so dancers know it&rsquo;s you. Sign up with your email.</p>
      <Link to={to} className="mt-[8px] inline-flex h-[44px] items-center rounded-full bg-[#111] px-[20px] text-[14px] font-bold text-white">
        Join free
      </Link>
    </div>
  </div>
);

export default JoinMessage;
