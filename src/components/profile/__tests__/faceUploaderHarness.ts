/** Browser parts jsdom lacks, for tests that walk the shared photo uploader. */
import { act, fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { photoScreenDeps } from '@/modules/dancer-app/screens/photo/photoScreenDeps';

export const flush = () => act(async () => { for (let i = 0; i < 3; i += 1) await new Promise((r) => setTimeout(r, 0)); });
export const crop = new Blob(['crop'], { type: 'image/jpeg' });

/** A canvas that draws nothing, blob URLs, and a decoder that answers a 1200 x 1600 photo. */
export function stubFaceBrowser() {
  const ctx = { setTransform: vi.fn(), fillRect: vi.fn(), drawImage: vi.fn(), fillStyle: '' };
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx) as never;
  HTMLCanvasElement.prototype.toBlob = function toBlob(cb: BlobCallback) { cb(crop); };
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:${(n += 1)}`);
  URL.revokeObjectURL = vi.fn();
  // For the server check (lib/photoAiCheck): a shrinkable crop, and a fingerprint that answers at once (the file's own bytes).
  HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,/9j/AAAA';
  globalThis.createImageBitmap = vi.fn(async () => ({ width: 1024, height: 1024, close: vi.fn() })) as never;
  vi.spyOn(crypto.subtle, 'digest').mockImplementation(async (_a, bytes) => bytes as ArrayBuffer);
  photoScreenDeps.decode = vi.fn(async () => ({ source: {} as ImageBitmap, rawW: 1200, rawH: 1600, orientation: 1 as const, w: 1200, h: 1600 }));
}

export const input = () => screen.getByTestId('face-input') as HTMLInputElement;
export const jpg = (name = 'me.jpg', type = 'image/jpeg', body = 'x') => {
  const file = new File([body], name, { type });
  file.arrayBuffer = async () => new TextEncoder().encode(body).buffer as ArrayBuffer; // jsdom reads it on a timer
  return file;
};
export const pick = async (file: File = jpg()) => { fireEvent.change(input(), { target: { files: [file] } }); await flush(); };
/** One tap, and nothing after it. */
export const press = async (id: string) => { fireEvent.click(screen.getByTestId(id)); await flush(); };
/** A caller's test whose cut-out never works: fail a second time, then take the original, as the person has to. */
const pastFailedCuts = async () => {
  if (!screen.queryByTestId('face-cut-again')) return;
  if (!screen.queryByTestId('face-as-is')) await press('face-cut-again');
  await press('face-as-is');
};
export const tap = async (id: string) => {
  if (id === 'face-use') await pastFailedCuts(); // after the zoom step
  await press(id);
  if (id === 'face-next') await pastFailedCuts();
};
export const acceptZoom = async () => { fireEvent.click(screen.getByRole('button', { name: 'Use this photo' })); await flush(); };
