// MOCKUP STAND-IN for bento/EventStickyActionBar: no night on screen, no ticket bar. Otherwise the real bar.
import type { ComponentProps } from 'react';
import { EventStickyActionBar as RealBar } from '@/modules/event-page/bento/EventStickyActionBar';

export * from '@/modules/event-page/bento/EventStickyActionBar';

export const EventStickyActionBar = (props: ComponentProps<typeof RealBar>) => (props.occurrenceId ? <RealBar {...props} /> : null);
