// MOCKUP ONLY: hands the made-up course facts to the drawn screen.
import { WeeksLadderBlock as View } from '../views/WeeksLadderBlock';
import { extraDates, sessions } from '../data';
import type { ComponentProps } from 'react';

export const WeeksLadderBlock = (props: Omit<ComponentProps<typeof View>, 'extraDates' | 'sessions'>) => (
  <View {...props} extraDates={extraDates} sessions={sessions} />
);
