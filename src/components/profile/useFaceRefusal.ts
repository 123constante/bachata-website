import { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceRefusalVerdict } from '@/lib/facePhoto';

type FaceRefusalState<V> = { verdict: V; url: string };

/**
 * The refusal state every face-photo caller shows: the refused verdict with an object URL
 * of the photo, and how many photos were refused. The URL is revoked on replace, on clear
 * and on unmount (never while shown). V: the verdict type (a frame reason from faceFrame).
 */
export function useFaceRefusal<V = FaceRefusalVerdict>() {
  const [refusal, setRefusal] = useState<FaceRefusalState<V> | null>(null);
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
  /** Show a refused photo and count it (count false: the same photo checked again). */
  const refuse = useCallback((verdict: V, file: Blob, count = true) => {
    release();
    const url = URL.createObjectURL(file);
    urlRef.current = url;
    setRefusal({ verdict, url });
    if (count) setRefusals((n) => n + 1);
  }, []);
  useEffect(() => release, []);

  return { refusal, refusals, refuse, clear };
}
