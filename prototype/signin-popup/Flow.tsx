// Prototype only: made-up sign-in behind the real box. Code 00000000 is "wrong"; any other code works.
import { useEffect, useRef, useState } from 'react';
import { emptyDigits } from '@/modules/tickets/CodeBoxes';
import { SignInBox, type SignInBoxProps, type SignInStep } from './SignInBox';
import { setGoing } from './fake';

export type Force = 'none' | 'sending' | 'sendfail' | 'ratelimit' | 'refused' | 'offline' | 'checking' | 'wrong' | 'locked' | 'expired' | 'finishing' | 'codefail' | 'resending' | 'newperson';
const LOCKED = 'Too many tries. Send a new code to carry on.';
const wrongText = (left: number) => `That code is not right. Check the latest email. ${left} ${left === 1 ? 'try' : 'tries'} left.`;
const ERR: Partial<Record<Force, string>> = {
  sendfail: 'We couldn’t send the email. Try again.',
  ratelimit: 'Too many emails. Wait a minute, then try again.',
  refused: 'Sign-up with this email provider is not accepted. Please use another email.',
  codefail: 'We could not check that code. Please try again.',
  offline: 'No signal. Your email is kept. Try again when you’re back online.',
  wrong: wrongText(2),
  locked: LOCKED,
  expired: 'This code has run out. Codes last a few minutes.',
};

export function Flow({ open, onClose, title, reason, force = 'none', start = 'email', marks = true, night }: {
  open: boolean; onClose(): void; title: string; reason: string; force?: Force; start?: SignInStep; marks?: boolean; night?: SignInBoxProps['night'];
}) {
  const typed = start !== 'email' || force !== 'none';
  const [step, setStep] = useState<SignInStep>(start);
  const [email, setEmail] = useState(typed ? 'maria.gonzalez@example.com' : '');
  const [digits, setDigits] = useState(force === 'wrong' || force === 'locked' || force === 'codefail' || force === 'resending' || force === 'checking' || force === 'expired' ? '48213907'.split('') : emptyDigits(8));
  const [error, setError] = useState<string | null>(ERR[force] ?? null);
  const [wait, setWait] = useState(force === 'expired' || force === 'resending' ? 0 : 60);
  const [tries, setTries] = useState(force === 'locked' ? 3 : 0);
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  useEffect(() => {
    if (step !== 'code' || wait <= 0) return;
    const t = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(t);
  }, [step, wait]);
  return (
    <SignInBox
      open={open} onClose={onClose} title={title} reason={reason} night={night} step={step} email={email} digits={digits} boxes={boxes} error={error} wait={wait} locked={tries >= 3}
      retry={force === 'codefail' && !!error} resending={force === 'resending'} questionsNext={force === 'newperson'}
      busy={force === 'sending' || force === 'checking'}
      onEmail={(v) => { setEmail(v); setError(null); }}
      onSend={() => { if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email, like name@example.com.'); setError(null); setWait(60); setStep('code'); }}
      onDigits={(d) => { setDigits(d); setError(null); }}
      onCode={(c) => { if (c === '00000000') { const n = tries + 1; setTries(n); return setError(n >= 3 ? LOCKED : wrongText(3 - n)); } setStep('finishing'); window.setTimeout(() => { if (marks) setGoing(true); onClose(); }, 1200); }}
      onResend={() => { setDigits(emptyDigits(8)); setError(null); setTries(0); setWait(60); }}
      onOtherEmail={() => { setDigits(emptyDigits(8)); setError(null); setTries(0); setStep('email'); }}
    />
  );
}
