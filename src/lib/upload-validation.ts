const MB = 1024 * 1024;
/**
 * A memory guard on the PICKED file, not an upload limit: what is sent is cropped or re-encoded
 * first (lib/uploadToR2 owns the output size).
 */
const MAX_PICKED_BYTES = 25 * MB;
/** GIFs are sent as picked (re-encoding would lose the animation), so theirs is an upload limit. */
const MAX_GIF_BYTES = 5 * MB;

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/heic',
  'image/heif',
]);

const ALLOWED_EXTENSIONS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic', 'heif',
]);

const extensionOf = (name: string | undefined): string => name?.split('.').pop()?.toLowerCase() ?? '';

/** The file's type; when the picker gave none (or a generic one), the image type its extension says. */
export function pickedType(file: Blob & { name?: string }): string {
  if (file.type && file.type !== 'application/octet-stream') return file.type;
  const ext = extensionOf(file.name);
  return ALLOWED_EXTENSIONS.has(ext) ? `image/${ext === 'jpg' ? 'jpeg' : ext}` : file.type;
}

export const isHeic = (file: Blob & { name?: string }): boolean => /^image\/hei[cf]/.test(pickedType(file));

export const HEIC_MESSAGE =
  'This phone photo type (HEIC) cannot be opened here. Take a new photo, or choose a JPG.';
export const CANNOT_OPEN_MESSAGE =
  'We could not open that photo. Choose a JPG, PNG or WebP photo instead.';

export type UploadValidationResult =
  | { ok: true }
  | { ok: false; message: string };

export const SVG_REJECTED_MESSAGE =
  'SVG images can\'t be uploaded. Please choose a JPG, PNG or WebP photo instead.';

export function validateImageFile(file: File): UploadValidationResult {
  const fileExt = extensionOf(file.name);
  if (file.type === 'image/svg+xml' || fileExt === 'svg') {
    return { ok: false, message: SVG_REJECTED_MESSAGE };
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    if (!ALLOWED_EXTENSIONS.has(fileExt)) {
      return { ok: false, message: `Only image files are allowed (JPG, PNG, WebP, GIF). Got "${file.type || fileExt}".` };
    }
  }

  if (pickedType(file) === 'image/gif' && file.size > MAX_GIF_BYTES) {
    return { ok: false, message: `File is too large (${(file.size / MB).toFixed(1)} MB). Maximum for a GIF is 5 MB.` };
  }
  if (file.size > MAX_PICKED_BYTES) {
    return { ok: false, message: `That photo is too big to open (${Math.round(file.size / MB)} MB). Choose a smaller one or take a new photo.` };
  }

  return { ok: true };
}

export const UPLOAD_NETWORK_MESSAGE =
  'Photo upload failed. Check your connection and try again.';

const NETWORK_FAILURE = /failed to fetch|networkerror|network request failed|^load failed|failed to send a request/i;

/** Network-level failures (offline, TypeError from fetch) get a friendly line; real server messages pass through. */
export function uploadErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const name = (error as { name?: string } | null)?.name ?? '';
  if (offline || error instanceof TypeError || name === 'FunctionsFetchError' || NETWORK_FAILURE.test(message)) {
    return UPLOAD_NETWORK_MESSAGE;
  }
  return message || 'Upload failed. Please try again.';
}
