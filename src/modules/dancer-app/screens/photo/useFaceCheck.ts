import { useCallback, useEffect, useRef, useState } from 'react';
import { useFaceRefusal } from '@/components/profile/useFaceRefusal';
import type { FrameRefusal } from '@/lib/faceFrame';
import { photoScreenDeps } from './photoScreenDeps';

/** zoom = show the zoomed square; it is saved only after "Use this photo". null = stale or a second tap: do nothing. */
type FrameOutcome = { outcome: 'go' | 'refused'; blob: Blob } | { outcome: 'zoom'; blob: Blob; square: Blob } | null;

/**
 * Brief face-photo2-s4: the photo check on the dancer photo screen. frame() frames the CROPPED blob (never the
 * original file), as AvatarUpload does with the picked file. ok and unchecked go on, zoom waits for a tap, refused
 * stays in the crop with the reason. Any answer that arrives after cancel() (Back, a new pick, leaving the screen)
 * is ignored.
 */
export function useFaceCheck() {
  const [checking, setChecking] = useState(false);
  const { refusal, refusals, refuse, clear } = useFaceRefusal<FrameRefusal>();
  const gen = useRef(0);
  const busy = useRef(false);

  useEffect(() => () => {
    gen.current += 1; // an answer still on its way is now stale
  }, []);

  /** A new pick, Choose another photo, or Take another: drop any running check and the box. */
  const cancel = useCallback(() => {
    gen.current += 1;
    busy.current = false;
    setChecking(false);
    clear();
  }, [clear]);

  /** Make the crop, then frame THAT blob. scale = crop pixels per pixel of the person's own picture, so "far" is
   * judged on their own pixels (brief face-photo2-far). Throws only what make() throws. */
  const frame = useCallback(
    async (make: () => Promise<Blob>, scale = 1): Promise<FrameOutcome> => {
      if (busy.current) return null; // a double tap: one check only
      busy.current = true;
      const mine = ++gen.current;
      setChecking(true);
      clear();
      try {
        const blob = await make();
        if (gen.current !== mine) return null;
        const r = await photoScreenDeps.frame(blob, { faces: 1, scale });
        if (gen.current !== mine) return null;
        if (r.kind === 'refused') {
          refuse(r.reason, blob);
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
    [clear, refuse],
  );

  return { checking, frameRefusal: refusal, showHelp: refusals >= 2, cancel, frame };
}
