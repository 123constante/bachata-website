// Admin only: carries "For X" from the create route down to the step frame. No value = nobody is creating for someone else.
// Kept free of components, so WeekShell (every organiser screen) does not pull the picker in: `line` arrives already drawn.
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import type { ForPage } from './WhoIsItFor';

export interface ForValue extends ForPage {
  /** The drawn "For X" line. */
  line: ReactNode;
  /** Where the picker returns to after a pick: this screen's query. */
  from: string;
  /** The admin owns or manages this page themselves. */
  own: boolean;
  /** The name of any organiser in the picker, for "This event is still for X". */
  nameOf: (id: string) => string | null;
  /** The form says when a save or a send is running. */
  setSending: (on: boolean) => void;
}

export const ForContext = createContext<ForValue | null>(null);

/** The create form tells the "For" line when a send is running, so Change waits. */
export function useSaySending(sending: boolean) {
  const say = useContext(ForContext)?.setSending;
  useEffect(() => {
    say?.(sending);
    return () => say?.(false);
  }, [say, sending]);
}
