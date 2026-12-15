import { useState } from 'react';
import { isRealFirstName } from '../profileFields';
import { ProfileStep, type StepProps } from './ProfileStep';

export function NameStep({ value, onChange, onContinue, chrome }: StepProps<string>) {
  const [error, setError] = useState(false);
  const next = () => {
    if (!isRealFirstName(value)) {
      setError(true);
      return;
    }
    onContinue();
  };
  const border = error ? 'border-[#ff5470]' : 'border-[rgba(247,236,217,.16)]';
  return (
    <ProfileStep chrome={chrome} heading="What is your first name?" canContinue={value.trim() !== ''} onContinue={next}>
      <input
        type="text"
        autoComplete="given-name"
        placeholder="First name"
        aria-label="First name"
        value={value}
        onChange={(e) => { setError(false); onChange(e.target.value); }}
        aria-invalid={error ? true : undefined}
        className={`h-[60px] w-full flex-none rounded-[18px] border-[1.5px] ${border} bg-[rgba(247,236,217,.08)] px-[18px] text-[22px] font-bold text-[#f7ecd9] outline-none focus:border-[#ff5470]`}
      />
      {error && <p role="alert" className="text-left text-[14px] font-semibold leading-[1.3] text-[#ff8a9d]">Use your real first name (3 letters or more).</p>}
    </ProfileStep>
  );
}
