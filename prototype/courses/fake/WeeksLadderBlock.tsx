// MOCKUP ONLY: hands the made-up course facts to the drawn screen.
import { WeeksLadderBlock as View } from '../views/WeeksLadderBlock';
import { bookUrl, extraDates } from '../data';
import type { ComponentProps } from 'react';

export const WeeksLadderBlock = (props: Omit<ComponentProps<typeof View>, 'bookUrl' | 'extraDates'>) => (
  <View {...props} bookUrl={bookUrl} extraDates={extraDates} />
);
