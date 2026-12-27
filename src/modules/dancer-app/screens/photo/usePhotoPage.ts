import { useEffect, useRef } from 'react';
import type { FormEvent } from 'react';
import type { FaceStage } from '@/components/profile/FaceUploader';
import { useAuth } from '@/hooks/useAuth';
import { validateImageFile } from '@/lib/upload-validation';
import type { MyDancerEdit } from '../../api/types';
import { countPhoto } from './photoCount';
import { rememberPhoto } from './photoFlow';

/** What the photo screen does around the drawing: who picked the photo, the picked and wrong-file counts, and the failure reason kept in view. */
export const usePhotoPage = (stage: FaceStage, onLateSave: (profile: MyDancerEdit) => void) => {
  const { user } = useAuth();
  const ref = useRef<HTMLElement>(null);
  const lastStage = useRef<FaceStage>('idle');
  /** Who picked the photo: it is saved to nobody else, whoever is signed in by then. */
  const owner = useRef<string | null>(null);
  const lastPhoto = useRef<Blob | null>(null);

  useEffect(() => {
    const before = lastStage.current;
    lastStage.current = stage;
    // Opening a picked photo went straight back to the start: it would not open.
    if (stage === 'idle' && before === 'checking') countPhoto('photo_refused', 'wrong');
    // The save failed: on a small phone the pinned buttons can cover the reason, so it is brought up under the header.
    const reason = stage === 'preview' && before === 'saving' ? ref.current?.querySelector<HTMLElement>('[data-testid="face-failure"]') : null;
    if (!reason) return;
    reason.style.scrollMarginTop = '72px';
    reason.scrollIntoView?.({ block: 'start' });
  }, [stage]);

  // Capture: the uploader empties its file input in its own handler.
  const onChangeCapture = (e: FormEvent) => {
    const file = e.target instanceof HTMLInputElement && e.target.type === 'file' ? e.target.files?.[0] : undefined;
    if (!file) return;
    owner.current = user?.id ?? null;
    countPhoto('photo_picked', 'ok');
    if (!validateImageFile(file).ok) countPhoto('photo_refused', 'wrong');
  };

  /** Call before sending. "Try again" with the same photo keeps what already landed; another photo starts afresh. */
  const claim = (photo: Blob) => {
    if (lastPhoto.current === photo) return;
    lastPhoto.current = photo;
    rememberPhoto(photo, owner.current, onLateSave);
  };

  return { claim, section: { ref, onChangeCapture } };
};
