/**
 * The background cut-out for an accepted profile photo: the person on the site orange, or
 * null = no cut-out, use the photo as it is. All of it runs on the phone, in a worker
 * (public/photo-cutout/worker.js); the photo is sent nowhere. Never throws, never reloads.
 */
import { withOptionalAssetLoad } from '@/lib/staleChunk';

const WORKER = '/photo-cutout/worker.js';
const LOAD_MS = 45_000; // the MediaPipe files and the 16 MB model
const CUT_MS = 10_000; // the cutting itself, from the moment the model is ready

type Answer = { type: 'ready' } | { type: 'done'; photo: Blob | null } | { type: 'failed' };

/** Counted like faceFrame's tags: a fixed word only, never anything about the photo.
 * Not reportClientErrorLazy: with a weak signal its own chunk can fail to load, and only a load
 * marked optional is kept from reloading the page, which would lose the person's photo (P309). */
const count = (tag: 'cut_failed' | 'cut_slow') => {
  withOptionalAssetLoad(() => import('@/lib/clientErrorReporter'))
    .then((m) => m.default(new Error(`face_photo2:${tag}`), 'error'), () => undefined);
};

/** signal: Skip, another photo, back to the move box, page left. It ends the worker and is not a failure. */
export function cutOutPhoto(photo: Blob, signal?: AbortSignal): Promise<Blob | null> {
  if (signal?.aborted) return Promise.resolve(null);
  return new Promise((resolve) => {
    let worker: Worker | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    const finish = (cut: Blob | null, tag?: 'cut_failed' | 'cut_slow') => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      worker?.terminate(); // after every run: the model holds a lot of memory
      if (tag) count(tag);
      resolve(cut);
    };
    const stop = () => finish(null);
    const limit = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => finish(null, 'cut_slow'), ms);
    };
    try {
      worker = new Worker(WORKER);
      worker.onmessage = ({ data }: MessageEvent<Answer>) => {
        if (over) return;
        if (data.type === 'ready') limit(CUT_MS);
        else if (data.type === 'done' && data.photo) finish(data.photo);
        else finish(null, 'cut_failed');
      };
      worker.onerror = (e) => {
        e.preventDefault?.(); // handled here: not also an unhandled page error
        finish(null, 'cut_failed');
      };
      worker.onmessageerror = () => finish(null, 'cut_failed');
      signal?.addEventListener('abort', stop);
      limit(LOAD_MS);
      worker.postMessage({ photo });
    } catch {
      finish(null, 'cut_failed'); // no Worker here
    }
  });
}
