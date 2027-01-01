/** The photo step's words by uploader step, one copy for sign-up and the photo screen (prototype/dancers-cream). */
import { CUT_FAILED, CUT_FAILED_WHY, MOVE_HINT, PREVIEW, type FaceStep } from '@/components/profile/FaceUploader';

const REQUIRED = 'A photo is required. Partners and organisers need to know who you are.';

export const PHOTO_WORDS: Record<FaceStep, [title: string, sub?: string]> = {
  start: ['Show us your face', REQUIRED],
  move: ['Move the photo', MOVE_HINT],
  refused: ['Your photo'],
  tomorrow: ['Your photo'],
  zoom: ['Your photo'],
  cutting: ['Your photo'],
  ready: ['Your photo', PREVIEW],
  failed: [CUT_FAILED, CUT_FAILED_WHY],
};
/** The steps drawn with the name badge above the words. */
export const PHOTO_BADGE: FaceStep[] = ['start', 'cutting', 'ready', 'failed'];
