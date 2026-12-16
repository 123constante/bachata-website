import { useCallback, useEffect, useRef, useState } from 'react';
import { useFaceRefusal } from '@/components/profile/useFaceRefusal';
import type { FrameRefusal } from '@/lib/faceFrame';
import { photoScreenDeps } from './photoScreenDeps';

/** go = show/save this blob; refused = stay in the crop with the box; null = stale or a second tap: do nothing. */
type JudgeResult = { outcome: 'go' | 'refused'; blob: Blob } | null;
/** v2 (flags.facePhoto2): zoom = show the zoomed square; it is saved only after "Use this photo". */
type FrameOutcome = { outcome: 'go' | 'refused'; blob: Blob } | { outcome: 'zoom'; blob: Blob; square: Blob } | null;

/**
 * flags.facePhoto (brief face-photo-s5): the one-face check on the dancer photo screen. It judges the CROPPED blob,
 * never the original file. A blob that answered ok is never checked again; an unchecked one is checked once more at
 * "Use this photo", and a second unchecked lets it through. Any answer that arrives after cancel() (Back, a new pick,
 * leaving the screen) is ignored.
 * v2 = flags.facePhoto2 (brief face-photo2-s4; it wins over facePhoto): frame() frames the CROPPED blob, as
 * AvatarUpload does with the picked file. ok and unchecked go on as today (no second check), zoom waits for a tap,
 * refused stays in the crop with the reason.
 */
export function useFaceCheck(on: boolean, v2 = false) {
  const [checking, setChecking] = useState(false);
  const { refusal, refusals, refuse, clear } = useFaceRefusal();
  const framed = useFaceRefusal<FrameRefusal>();
  const clearFramed = framed.clear;
  const refuseFramed = framed.refuse;
  const gen = useRef(0);
  const busy = useRef(false);
  const ok = useRef(new WeakSet<Blob>());
  const unchecked = useRef(new WeakMap<Blob, number>());

  useEffect(() => () => {
    gen.current += 1; // an answer still on its way is now stale
  }, []);

  /** A new pick, Choose a different photo, or Take another: drop any running check and the box. */
  const cancel = useCallback(() => {
    gen.current += 1;
    busy.current = false;
    setChecking(false);
    clear();
    clearFramed();
  }, [clear, clearFramed]);

  /** Does this blob still need a check before it is saved? (v2: never; the frame check ran at Next.) */
  const needsCheck = useCallback(
    (blob: Blob) => on && !v2 && !ok.current.has(blob) && (unchecked.current.get(blob) ?? 0) < 2,
    [on, v2],
  );

  /** Make the blob (the crop), then judge it. Throws only what make() throws. */
  const judge = useCallback(
    async (make: () => Promise<Blob>): Promise<JudgeResult> => {
      if (busy.current) return null; // a double tap: one check only
      busy.current = true;
      const mine = ++gen.current;
      setChecking(true);
      clear();
      try {
        const blob = await make();
        if (gen.current !== mine) return null;
        if (!needsCheck(blob)) return { outcome: 'go', blob };
        const verdict = await photoScreenDeps.check(blob);
        if (gen.current !== mine) return null;
        if (verdict === 'ok') {
          ok.current.add(blob);
          return { outcome: 'go', blob };
        }
        if (verdict === 'unchecked') {
          unchecked.current.set(blob, (unchecked.current.get(blob) ?? 0) + 1);
          return { outcome: 'go', blob };
        }
        refuse(verdict, blob);
        return { outcome: 'refused', blob };
      } finally {
        if (gen.current === mine) {
          busy.current = false;
          setChecking(false);
        }
      }
    },
    [needsCheck, clear, refuse],
  );

  /** v2: make the crop, then frame THAT blob (never the original file). scale = crop pixels per pixel of the
   * person's own picture, so "far" is judged on their own pixels (brief face-photo2-far). Throws only what make() throws. */
  const frame = useCallback(
    async (make: () => Promise<Blob>, scale = 1): Promise<FrameOutcome> => {
      if (busy.current) return null; // a double tap: one check only
      busy.current = true;
      const mine = ++gen.current;
      setChecking(true);
      clearFramed();
      try {
        const blob = await make();
        if (gen.current !== mine) return null;
        const r = await photoScreenDeps.frame(blob, { faces: 1, scale });
        if (gen.current !== mine) return null;
        if (r.kind === 'refused') {
          refuseFramed(r.reason, blob);
          return { outcome: 'refused', blob };
        }
        if (r.kind === 'zoom') return { outcome: 'zoom', blob, square: r.blob };
        return { outcome: 'go', blob }; // ok, or unchecked: let it through as AvatarUpload does
      } finally {
        if (gen.current === mine) {
          busy.current = false;
          setChecking(false);
        }
      }
    },
    [clearFramed, refuseFramed],
  );

  return {
    on,
    v2,
    checking,
    refusal,
    frameRefusal: framed.refusal,
    showHelp: (v2 ? framed.refusals : refusals) >= 2,
    cancel,
    needsCheck,
    judge,
    frame,
  };
}
