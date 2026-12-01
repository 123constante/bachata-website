/**
 * Blank-photo check for profile pictures (owner decision 2026-12-01: reject flat or
 * near-empty images; NO face check). A photo is blank when its brightness barely
 * varies across a 32x32 copy. Measured on the 151 live avatars: the two blank ones
 * scored 0.0 and 0.38; the darkest real photos scored about 10. The cut sits at 3.
 */
export const BLANK_SPREAD_LIMIT = 3;
export const BLANK_PHOTO_MESSAGE = 'That photo looks blank. Choose a photo that shows you.';

const SAMPLE_EDGE = 32;

/** Standard deviation of brightness over RGBA pixels; transparent pixels count as white. */
export const luminanceSpread = (rgba: ArrayLike<number>): number => {
  const n = Math.floor(rgba.length / 4);
  if (n === 0) return 0;
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i += 1) {
    const a = rgba[i * 4 + 3] / 255;
    const y = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) * a + 255 * (1 - a);
    sum += y;
    sumSq += y * y;
  }
  const mean = sum / n;
  return Math.sqrt(Math.max(0, sumSq / n - mean * mean));
};

/** Returns the pixels of a 32x32 copy, or null when the browser cannot read them. */
export type BlankSampler = (image: Blob) => Promise<ArrayLike<number> | null>;

export const browserSampler: BlankSampler = async (image) => {
  const bitmap = await createImageBitmap(image);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_EDGE;
    canvas.height = SAMPLE_EDGE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, SAMPLE_EDGE, SAMPLE_EDGE);
    return ctx.getImageData(0, 0, SAMPLE_EDGE, SAMPLE_EDGE).data;
  } finally {
    bitmap.close?.();
  }
};

/** True only when we could read the picture AND it is flat. Any failure to read says false: never blocks someone. */
export const isBlankImage = async (image: Blob, sample: BlankSampler = browserSampler): Promise<boolean> => {
  try {
    const rgba = await sample(image);
    return rgba ? luminanceSpread(rgba) < BLANK_SPREAD_LIMIT : false;
  } catch {
    return false;
  }
};
