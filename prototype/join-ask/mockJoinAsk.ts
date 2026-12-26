// MOCKUP ONLY: the real words, with the look switchable from the mockup choices.
export * from '../../src/lib/joinAsk';
import type { JoinAskLook } from '../../src/lib/joinAsk';
export let JOIN_ASK_LOOK: JoinAskLook = 'bar';
export const setLook = (v: JoinAskLook) => {
  JOIN_ASK_LOOK = v;
};
