import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

type Props = { to: string; onClose: () => void };

const STEPS = [
  ['Your email', 'Type it in'],
  ['Your code', 'We email it'],
  ['Your profile', 'Name, city, photo'],
] as const;

// 5 Three steps: shows how little there is to do. Look only, reads nothing.
const JoinThreeSteps = ({ to, onClose }: Props) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="relative mx-4 my-3 rounded-[12px] bg-white p-[12px] text-[#111]">
    <button type="button" aria-label="Close" onClick={onClose} className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center text-black/55">
      <X className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
    <p className="pr-[36px] text-[17px] font-extrabold leading-[21px]">Join free. No password.</p>
    <ol className="mt-[10px] grid grid-cols-3 gap-[6px]">
      {STEPS.map(([a, b], i) => (
        <li key={a} className="rounded-[8px] bg-[#f3efe7] px-[4px] py-[8px] text-center">
          <span className="mx-auto flex h-[24px] w-[24px] items-center justify-center rounded-full bg-black text-[12px] font-bold text-primary">{i + 1}</span>
          <p className="mt-[4px] text-[12px] font-bold leading-[15px]">{a}</p>
          <p className="text-[11px] leading-[14px] text-black/60">{b}</p>
        </li>
      ))}
    </ol>
    <Link to={to} className="mt-[10px] flex h-[44px] items-center justify-center rounded-[10px] bg-black text-[15px] font-bold text-primary">
      Join free
    </Link>
  </div>
);

export default JoinThreeSteps;
