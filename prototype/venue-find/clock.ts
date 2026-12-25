import { useEffect, useMemo, useRef } from 'react';

type Clock = DateConstructor & { __real?: DateConstructor; __prev?: Clock; __dead?: boolean };
const G = globalThis as unknown as { Date: Clock };

/** The newest clock that is still in use; the real Date when none is. */
const settle = () => {
  let d = G.Date;
  while (d.__dead && d.__prev) d = d.__prev;
  G.Date = d;
};

/**
 * Made-up "now" for one frame while it is mounted (null = the clock is left alone).
 * Frames swap inside one page and the next frame sets its clock BEFORE the old frame's cleanup runs, so a
 * cleanup must never put "the clock before mine" back blindly (that wiped the next frame's clock and the
 * screen ran on the real date). It marks its own clock as finished and the page falls back to the newest
 * clock still in use.
 */
export function useFixedClock(iso: string | null) {
  const last = useRef<Clock | null>(null);
  const mine = useMemo(() => {
    if (last.current) last.current.__dead = true;
    last.current = null;
    if (!iso) {
      settle();
      return null;
    }
    const prev = G.Date;
    const Real = prev.__real ?? prev;
    const at = new Real(iso).getTime();
    class Fixed extends Real {
      constructor(...a: unknown[]) { super(...((a.length ? a : [at]) as [number])); }
      static now() { return at; }
    }
    const clock = Fixed as unknown as Clock;
    clock.__real = Real;
    clock.__prev = prev;
    G.Date = clock;
    last.current = clock;
    return clock;
  }, [iso]);
  useEffect(() => () => {
    if (!mine) return;
    mine.__dead = true;
    settle();
  }, [mine]);
}
