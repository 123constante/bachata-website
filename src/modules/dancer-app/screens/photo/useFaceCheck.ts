import { useCallback, useEffect, useRef, useState } from 'react';
import { isFaceRefusal, type FaceRefusalVerdict } from '@/lib/facePhoto';
import { photoScreenDeps } from './photoScreenDeps';

/** A refused crop: its words and its thumbnail (an object URL this hook owns and revokes). */
type CropRefusal = { verdict: FaceRefusalVerdict; url: string };
/** go = show/save this blob; refused = stay in the crop with the box; null = stale or a second tap: do nothing. */
type JudgeResult = { outcome: 'go' | 'refused'; blob: Blob } | null;

/**
 * flags.facePhoto (brief face-photo-s5): the one-face check on the dancer photo screen. It judges the CROPPED blob,
 * never the original file. A blob that answered ok is never checked again; an unchecked one is checked once more at
 * "Use this photo", and a second unchecked lets it through. Any answer that arrives after cancel() (Back, a new pick,
 * leaving the screen) is ignored.
 */
export function useFaceCheck(on: boolean) {
  const [checking, setChecking] = useState(false);
  const [refusal, setRefusal] = useState<CropRefusal | null>(null);
  const [refusals, setRefusals] = useState(0);
  const gen = useRef(0);
  const busy = useRef(false);
  const urlRef = useRef<string | null>(null);
  const ok = useRef(new WeakSet<Blob>());
  const unchecked = useRef(new WeakMap<Blob, number>());

  const showRefusal = useCallback((next: CropRefusal | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = next?.url ?? null;
    setRefusal(next);
  }, []);

  useEffect(() => () => {
    gen.current += 1; // an answer still on its way is now stale
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  }, []);

  /** A new pick, Choose a different photo, or Take another: drop any running check and the box. */
  const cancel = useCallback(() => {
    gen.current += 1;
    busy.current = false;
    setChecking(false);
    showRefusal(null);
  }, [showRefusal]);

  /** Does this blob still need a check before it is saved? */
  const needsCheck = useCallback(
    (blob: Blob) => on && !ok.current.has(blob) && (unchecked.current.get(blob) ?? 0) < 2,
    [on],
  );

  /** Make the blob (the crop), then judge it. Throws only what make() throws. */
  const judge = useCallback(
    async (make: () => Promise<Blob>): Promise<JudgeResult> => {
      if (busy.current) return null; // a double tap: one check only
      busy.current = true;
      const mine = ++gen.current;
      setChecking(true);
      showRefusal(null);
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
        if (isFaceRefusal(verdict)) {
          showRefusal({ verdict, url: URL.createObjectURL(blob) });
          setRefusals((n) => n + 1);
        }
        return { outcome: 'refused', blob };
      } finally {
        if (gen.current === mine) {
          busy.current = false;
          setChecking(false);
        }
      }
    },
    [needsCheck, showRefusal],
  );

  return { on, checking, refusal, showHelp: refusals >= 2, cancel, needsCheck, judge };
}
