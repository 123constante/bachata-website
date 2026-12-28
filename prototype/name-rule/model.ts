// Prototype only: the real step model, with the proposed first-name rule on top.
import { disabledReason as liveReason, type Answers } from '@/modules/organiser/home/onboarding/dancer4/dancer4Model';
import type { ProfileField } from '@/lib/profileCompletion';

export * from '@/modules/organiser/home/onboarding/dancer4/dancer4Model';

export const disabledReason = (field: ProfileField, answers: Answers, cityRequested: boolean): string | null => {
  const name = answers.first_name.trim();
  if (field !== 'first_name' || !name) return liveReason(field, answers, cityRequested);
  if ((name.match(/\p{L}/gu) ?? []).length < 3) return 'First name needs at least 3 letters.';
  return name.length > 40 ? 'First name can be 40 characters at most.' : null;
};
