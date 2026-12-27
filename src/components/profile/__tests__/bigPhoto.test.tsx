// @vitest-environment jsdom
/** A 7 MB phone photo is uploaded from every photo step (teacher, old-photo sheet, raffle, organiser): the shared uploader sends its own small crop. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ upload: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: async () => ({ kind: 'ok' }), findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/lib/uploadToR2', async (orig) => ({ ...(await orig<typeof import('@/lib/uploadToR2')>()), uploadToR2: h.upload }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) } }),
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => ({
    data: fn === 'get_my_photo_flag_v1' ? { flagged: true } : fn === 'my_dancer_edit_v1' ? { profile_id: 'p1', avatar_url: 'https://cdn.example/flagged.jpg' } : {},
    error: null,
  }),
}));
vi.mock('@/modules/organiser/wizard/wizardCountries', () => ({ wizardCountries: () => Promise.resolve([]) }));

import { PersonScreens } from '@/modules/organiser/p3/onboarding/PersonFlow';
import { EMPTY_DRAFT } from '@/modules/organiser/p3/onboarding/personModel';
import { PhotoStep } from '@/modules/raffle-win/profile/PhotoStep';
import { AvatarUpload } from '../AvatarUpload';
import OldPhotoSheet from '../OldPhotoSheet';
import { crop, flush, jpg, stubFaceBrowser, tap } from './faceUploaderHarness';

beforeEach(() => {
  stubFaceBrowser();
  h.upload.mockReset().mockResolvedValue('https://cdn.example/new.jpg');
  h.toast.mockReset();
});
afterEach(cleanup);

const steps: [string, React.ReactElement][] = [
  ['AvatarUpload', <AvatarUpload value="" userId="u1" onChange={() => {}} />],
  ['OldPhotoSheet', <OldPhotoSheet userId="u1" />],
  ['raffle PhotoStep', <PhotoStep value="" onChange={() => {}} onContinue={() => {}} userId="u1" chrome={{ index: 0, total: 2, intro: null, night: null, onBack: () => {}, onBackToPick: () => {} }} />],
  ['organiser PersonFlow', <PersonScreens held={{ ...EMPTY_DRAFT, first_name: 'Sam' }} organiser={null} userId="u1" writes={{ run: async () => {}, skipAbout: async () => {} }} theme="light" onExit={() => {}} onDone={() => {}} initialStep="photo" />],
];
it.each(steps)('a 7 MB phone photo is uploaded: %s', async (_n, step) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/city/london']}>{step}</MemoryRouter>
    </QueryClientProvider>,
  );
  await flush();
  const big = jpg('IMG_1.jpg');
  Object.defineProperty(big, 'size', { value: 7 * 1024 * 1024 });
  fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [big] } });
  await flush();
  await tap('face-next');
  await tap('face-use');
  expect(h.upload.mock.calls).toEqual([[expect.any(Blob), 'avatars', expect.stringMatching(/\.jpg$/)]]);
  // PersonFlow wraps the crop in a File, so the size is compared, not the object.
  expect((h.upload.mock.calls[0][0] as Blob).size).toBe(crop.size);
  expect(document.body.textContent).not.toMatch(/too large|too big|Maximum/i);
  expect(h.toast).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).toBeNull();
});
