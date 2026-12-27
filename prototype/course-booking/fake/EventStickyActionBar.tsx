// MOCKUP ONLY: hands the drawn bar what the booking rule decided (button words, or words with no tap).
import type { ComponentProps } from 'react';
import { EventStickyActionBar as View } from '../views/EventStickyActionBar';
import { bookingView, useDrawing } from '../data';

export const EventStickyActionBar = (props: ComponentProps<typeof View>) => {
  const { bar } = bookingView(useDrawing());
  if (bar.kind === 'link') return <View {...props} ticketLabel={bar.label} />;
  if (bar.kind === 'words') return <View {...props} ticketUrl={null} payWords={bar.words} />;
  return <View {...props} />;
};
