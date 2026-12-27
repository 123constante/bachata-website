import { CANNOT_OPEN_MESSAGE, HEIC_MESSAGE, UPLOAD_NETWORK_MESSAGE, uploadErrorMessage } from '@/lib/upload-validation';
import { BLANK_PHOTO_MESSAGE } from '@/lib/blankness';
import { signUploadMessage } from '@/lib/uploadToR2';

/** Audit M22: the one sentence for an upload failure that is neither the connection nor a known refusal. */
export const UPLOAD_FAILED_MESSAGE = 'We could not upload your photo. Please try again.';

/** The sentences lib/uploadToR2 writes itself for the refusals it knows: already plain words, kept.
 *  Read only when an upload fails: photoFlow (and so every page with the uploader) imports this file. */
const isCurated = (words: string): boolean => [
  signUploadMessage(401),
  signUploadMessage(403),
  signUploadMessage(413),
  signUploadMessage(422),
  signUploadMessage(422, 'presign_not_allowed'),
  BLANK_PHOTO_MESSAGE,
  HEIC_MESSAGE,
  CANNOT_OPEN_MESSAGE,
].includes(words);
const TOO_LARGE = /^That (photo|video) is [\d.]+ MB\. The limit is \d+ MB\./;

/**
 * An upload failure -> what the person reads. A network failure keeps the shared connection
 * sentence (lib/upload-validation) and uploadToR2's own refusals keep theirs; anything else (a raw
 * storage or function message, a reason code) is never shown word for word: it is logged, and the
 * person gets one plain sentence.
 */
export const photoUploadFailureMessage = (cause: unknown, log: (message: string, raw: string) => void = console.warn): string => {
  const mapped = uploadErrorMessage(cause);
  if (mapped === UPLOAD_NETWORK_MESSAGE || isCurated(mapped) || TOO_LARGE.test(mapped)) return mapped;
  const raw = cause instanceof Error ? cause.message : typeof cause === 'string' ? cause : String(cause);
  log('[dancer-app] photo upload failed', raw);
  return UPLOAD_FAILED_MESSAGE;
};

/** The failure itself when its words may be shown as they are, else one that carries the plain sentence. */
export const plainUploadCause = (cause: unknown): unknown => {
  const words = photoUploadFailureMessage(cause);
  return words === UPLOAD_FAILED_MESSAGE ? new Error(words) : cause;
};
