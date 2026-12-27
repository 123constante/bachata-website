// MOCKUP ONLY: hands the made-up button words to the drawn bar.
import type { ComponentProps } from 'react';
import { EventStickyActionBar as View } from '../views/EventStickyActionBar';
import { ticketLabel } from '../data';

export const EventStickyActionBar = (props: ComponentProps<typeof View>) => <View {...props} ticketLabel={ticketLabel} />;
