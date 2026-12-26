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
  photoScreenDeps.decode = vi.fn(async () => ({ source: {} as ImageBitmap, rawW: 1200, rawH: 1600, orientation: 1 as const, w: 1200, h: 1600 }));
}

export const input = () => screen.getByTestId('face-input') as HTMLInputElement;
export const jpg = (name = 'me.jpg', type = 'image/jpeg') => new File(['x'], name, { type });
export const pick = async (file: File = jpg()) => { fireEvent.change(input(), { target: { files: [file] } }); await flush(); };
export const tap = async (id: string) => { fireEvent.click(screen.getByTestId(id)); await flush(); };
export const acceptZoom = async () => { fireEvent.click(screen.getByRole('button', { name: 'Use this photo' })); await flush(); };
