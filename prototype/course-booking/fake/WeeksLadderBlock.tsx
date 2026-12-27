// MOCKUP ONLY: hands the made-up booking facts to the drawn card.
import type { ComponentProps } from 'react';
import { WeeksLadderBlock as View } from '../views/WeeksLadderBlock';
import { booking } from '../data';

export const WeeksLadderBlock = (props: ComponentProps<typeof View>) => <View {...props} booking={booking} />;
