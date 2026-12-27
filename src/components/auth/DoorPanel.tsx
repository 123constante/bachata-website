// The cream box for a door that keeps its own sign-in (team invite, claim link, add-events, start-organiser): the door
// hands over its state and calls, this fills in the rest. Its own chunk, asked for only when it is drawn (flag signinDoors).
import { Suspense, useEffect, useRef } from 'react';
import { ConsentLine } from '@/components/auth/ConsentLine';
import type { SignInPanelProps } from '@/components/auth/SignInPanel';
import { lazyWithRetry } from '@/lib/lazyWithRetry';

const SignInPanel = lazyWithRetry(() => import('@/components/auth/SignInPanel').then((m) => ({ default: m.SignInPanel })));

type Needed = 'step' | 'title' | 'email' | 'onSend' | 'busy' | 'error';
type Props = Pick<SignInPanelProps, Needed> & Partial<Omit<SignInPanelProps, Needed | 'place' | 'boxes'>>;

const nothing = () => undefined;
const REST = { reason: '', consent: false, onEmail: nothing, digits: [] as string[], onDigits: nothing, onCode: nothing, wait: 0, onResend: nothing, locked: false };

export function DoorPanel(props: Props) {
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const p = { ...REST, ...props };
  // The boxes are shut while a code is checked: once open again and empty (a wrong code), typing starts at the first one.
  // A moment later, not at once: the invite's frame puts the focus on its heading when a step opens.
  const empty = p.step === 'code' && !p.busy && !p.digits.some(Boolean);
  useEffect(() => {
    if (!empty) return;
    const t = setTimeout(() => boxes.current[0]?.focus());
    return () => clearTimeout(t);
  }, [empty]);
  return (
    <Suspense fallback={<div className="min-h-[220px] rounded-[20px] bg-[#f3ecdc]"><span className="sr-only" role="status">Loading</span></div>}>
      <SignInPanel {...p} place="inline" boxes={boxes} />
      {/* SignInPanel draws the terms line on its email step only; a door that asks for it gets it under the code box too. */}
      {p.step === 'code' && p.consent && <div className="text-center"><ConsentLine /></div>}
    </Suspense>
  );
}
