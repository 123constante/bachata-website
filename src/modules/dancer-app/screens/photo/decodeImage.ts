import { CANNOT_OPEN_MESSAGE, HEIC_MESSAGE, isHeic } from '@/lib/upload-validation';
import { MIN_SOURCE_EDGE, OUTPUT_SIZE, orientationToApply, orientedSize, readJpegSize, readOrientation, type Orientation } from './cropModel';

/** A decoded photo, ready for renderCrop(): `orientation` is what is STILL to apply. */
export type DecodedPhoto = {
  source: ImageBitmap;
  rawW: number;
  rawH: number;
  orientation: Orientation;
  /** Size after rotation: what the crop is measured in. */
  w: number;
  h: number;
};

export const TOO_SMALL_COPY = `That photo is too small to use. Choose one at least ${MIN_SOURCE_EDGE} pixels wide and tall.`;
/** Longest edge kept in memory while cropping (a 48 MP photo is about 190 MB decoded). */
const MAX_HELD_EDGE = 4096;

export class DecodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DecodeError';
  }
}

export type DecodeDeps = {
  createBitmap: (source: Blob | ImageBitmap, options: ImageBitmapOptions) => Promise<ImageBitmap>;
  readBytes: (file: Blob) => Promise<ArrayBuffer>;
};

const browserDecodeDeps: DecodeDeps = {
  createBitmap: (source, options) => createImageBitmap(source, options),
  readBytes: (file) => file.arrayBuffer(),
};

/** A very large bitmap, shrunk and the original closed; the short side keeps the 1024 the output needs. */
const shrinkLarge = async (bitmap: ImageBitmap, deps: DecodeDeps): Promise<ImageBitmap> => {
  const { width, height } = bitmap;
  const scale = Math.max(MAX_HELD_EDGE / Math.max(width, height), OUTPUT_SIZE / Math.min(width, height));
  if (scale >= 1) return bitmap;
  try {
    const small = await deps.createBitmap(bitmap, {
      resizeWidth: Math.round(width * scale),
      resizeHeight: Math.round(height * scale),
      resizeQuality: 'high',
    });
    bitmap.close();
    return small;
  } catch {
    return bitmap; // cannot shrink here: crop from the original, as before
  }
};

/**
 * EXIF handling: ask the decoder to rotate (`imageOrientation: 'from-image'`); then
 * check the result against the JPEG header, and if a browser ignored the option for
 * a 5-8 photo, rotate it ourselves in renderCrop (orientationToApply).
 */
export const decodePhoto = async (file: Blob, deps: DecodeDeps = browserDecodeDeps): Promise<DecodedPhoto> => {
  let exif: Orientation = 1;
  let raw: { w: number; h: number } | null = null;
  try {
    const bytes = await deps.readBytes(file);
    exif = readOrientation(bytes);
    raw = readJpegSize(bytes);
  } catch {
    /* unreadable header: trust the decoder */
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await deps.createBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    try {
      bitmap = await deps.createBitmap(file, {});
    } catch {
      throw new DecodeError(isHeic(file) ? HEIC_MESSAGE : CANNOT_OPEN_MESSAGE);
    }
  }
  const orientation = orientationToApply(exif, { w: bitmap.width, h: bitmap.height }, raw);
  const { w, h } = orientedSize(bitmap.width, bitmap.height, orientation);
  if (Math.min(w, h) < MIN_SOURCE_EDGE) throw new DecodeError(TOO_SMALL_COPY);
  // After the checks above, which need the original size.
  const source = await shrinkLarge(bitmap, deps);
  const held = orientedSize(source.width, source.height, orientation);
  return { source, rawW: source.width, rawH: source.height, orientation, ...held };
};
