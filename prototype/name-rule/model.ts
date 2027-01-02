// Prototype only: the real step model, with the one first-name rule and the new words on top.
import { STEP_COPY as LIVE_COPY, disabledReason as liveReason, type Answers, type StepCopy } from '@/modules/organiser/home/onboarding/dancer4/dancer4Model';
import type { ProfileField } from '@/lib/profileCompletion';
import { firstNameProblem } from './firstNameRule';

export * from '@/modules/organiser/home/onboarding/dancer4/dancer4Model';

/** The question as people say it, and who sees the answer (the reason a real name matters). */
export const STEP_COPY: Record<ProfileField, StepCopy> = {
  ...LIVE_COPY,
  first_name: { ...LIVE_COPY.first_name, title: 'What is your first name?', why: 'Dancers and organisers see it on your profile.' },
};

export const disabledReason = (field: ProfileField, answers: Answers, cityRequested: boolean): string | null =>
  (field === 'first_name' ? firstNameProblem(answers.first_name) : liveReason(field, answers, cityRequested));
