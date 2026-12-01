/**
 * Blank-photo check for profile pictures (owner decision 2026-12-01: reject flat or
 * near-empty images; NO face check). A photo is blank when its brightness barely
 * varies across a 32x32 copy. Measured on the 151 live avatars: the two blank ones
 * scored 0.0 and 0.38; the darkest real photos scored about 10. The cut sits at 3.
 */
export const BLANK_SPREAD_LIMIT = 3;
export const BLANK_PHOTO_MESSAGE = 'That photo looks blank. Choose a photo that shows you.';

const SAMPLE_EDGE = 32;

/** Standard deviation of brightness over RGBA pixels, alpha composited onto a grey background (0 black, 255 white). */
export const luminanceSpreadOn = (rgba: ArrayLike<number>, background: number): number => {
  const n = Math.floor(rgba.length / 4);
  if (n === 0) return 0;
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i += 1) {
    const a = rgba[i * 4 + 3] / 255;
    const y = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) * a + background * (1 - a);
    sum += y;
    sumSq += y * y;
  }
  const mean = sum / n;
  return Math.sqrt(Math.max(0, sumSq / n - mean * mean));
};

/** Spread with transparent pixels counted as white. */
export const luminanceSpread = (rgba: ArrayLike<number>): number => luminanceSpreadOn(rgba, 255);

/**
 * Blank only when flat on white AND flat on black: a white logo on a transparent PNG is flat on
 * white but varied on black, so it is accepted; a fully transparent or flat opaque image is flat on both.
 */
export const isBlankPixels = (rgba: ArrayLike<number>): boolean =>
  luminanceSpreadOn(rgba, 255) < BLANK_SPREAD_LIMIT && luminanceSpreadOn(rgba, 0) < BLANK_SPREAD_LIMIT;

const SAMPLE_TIMEOUT_MS = 3000;

/** Returns the pixels of a 32x32 copy, or null when the browser cannot read them. */
export type BlankSampler = (image: Blob) => Promise<ArrayLike<number> | null>;

export const browserSampler: BlankSampler = async (image) => {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(image, { resizeWidth: SAMPLE_EDGE, resizeHeight: SAMPLE_EDGE, resizeQuality: 'low' });
  } catch {
    bitmap = await createImageBitmap(image);
  }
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
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), SAMPLE_TIMEOUT_MS);
    });
    const rgba = await Promise.race([sample(image), timeout]);
    return rgba ? isBlankPixels(rgba) : false;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
};
