import { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceRefusalVerdict } from '@/lib/facePhoto';

export type FaceRefusalState = { verdict: FaceRefusalVerdict; url: string };

/**
 * The refusal state every face-photo caller shows: the refused verdict with an object URL
 * of the photo, and how many photos were refused. The URL is revoked on replace, on clear
 * and on unmount (never while shown).
 */
export function useFaceRefusal() {
  const [refusal, setRefusal] = useState<FaceRefusalState | null>(null);
  const [refusals, setRefusals] = useState(0);
  const urlRef = useRef<string | null>(null);

  const release = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  };
  const clear = useCallback(() => {
    release();
    setRefusal(null);
  }, []);
  /** Show a refused photo and count it. */
  const refuse = useCallback((verdict: FaceRefusalVerdict, file: Blob) => {
    release();
    const url = URL.createObjectURL(file);
    urlRef.current = url;
    setRefusal({ verdict, url });
    setRefusals((n) => n + 1);
  }, []);
  useEffect(() => release, []);

  return { refusal, refusals, refuse, clear };
}
