// MOCKUP ONLY: hands the made-up booking facts to the drawn card.
import type { ComponentProps } from 'react';
import { WeeksLadderBlock as View } from '../views/WeeksLadderBlock';
import { bookingView, useDrawing } from '../data';

export const WeeksLadderBlock = (props: ComponentProps<typeof View>) => {
  const s = useDrawing();
  const view = bookingView(s);
  return <View {...props} booking={view.prices.length || view.join ? view : undefined} />;
};
