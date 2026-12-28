// DRAWING ONLY of the raffle winner's name step: night-facts owns src/modules/raffle-win/, nothing there is touched.
// The step's own shell (ProfileStep) with the one first-name field in its raffle look.
import { useState } from 'react';
import { ProfileStep, type StepProps } from '@/modules/raffle-win/profile/ProfileStep';
import { FirstNameField } from './FirstNameField';
import { firstNameProblem } from './firstNameRule';

export function RaffleNameStep({ value, onChange, onContinue, chrome }: StepProps<string>) {
  const [tried, setTried] = useState(false);
  const next = () => {
    if (firstNameProblem(value)) { setTried(true); return; }
    onContinue();
  };
  return (
    <ProfileStep chrome={chrome} heading="What is your first name?" canContinue={value.trim() !== ''} onContinue={next}>
      <FirstNameField look="raffle" okLead="The organiser will see" autoFocus value={value} tried={tried} onChange={(v) => { setTried(false); onChange(v); }} />
    </ProfileStep>
  );
}
