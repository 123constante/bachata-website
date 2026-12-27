import { useEffect, useLayoutEffect, useRef } from 'react';

/*
 * P776: the phone's Back button goes one question back and never leaves sign-up. One extra history entry
 * (same address, marked) sits on top while a question shows; Back pops it, the entry goes back on, and
 * the question steps back. The mark survives a reload, so there is only ever one.
 */

const MARK = 'daSignupBack';
const UNWIND_CAP_MS = 500;

// True while dropPhoneBack takes the entry off: that pop is ours, not the person's Back.
let unwinding = false;

const marked = () => Boolean((window.history.state as Record<string, unknown> | null)?.[MARK]);
const push = () => {
  if (!marked()) window.history.pushState({ ...(window.history.state as object | null), [MARK]: true }, '');
};

export const usePhoneBack = (active: boolean, onBack: () => void) => {
  const back = useRef(onBack);
  useLayoutEffect(() => {
    back.current = onBack;
  });
  useEffect(() => {
    if (!active) return;
    push();
    const onPop = () => {
      // Still on the marked entry: the pop was someone else's (a later screen's own entries).
      if (unwinding || marked()) return;
      push();
      back.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [active]);
};

/** Takes the extra entry off before sign-up is left, so Back from the next page does not bounce through it. */
export const dropPhoneBack = (then: () => void) => {
  if (!marked()) return then();
  let timer = 0;
  const done = () => {
    window.clearTimeout(timer);
    window.removeEventListener('popstate', done);
    unwinding = false;
    then();
  };
  timer = window.setTimeout(done, UNWIND_CAP_MS);
  window.addEventListener('popstate', done);
  unwinding = true;
  window.history.back();
};
