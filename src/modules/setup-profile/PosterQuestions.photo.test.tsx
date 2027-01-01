// @vitest-environment jsdom
/** The photo question with the real uploader: every way out of "photo in hand" brings Continue back. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ frame: vi.fn(), upload: vi.fn() }));
vi.mock('@/lib/faceFrame', () => ({ frameFacePhoto: h.frame, findFace: async () => null, warmFaceFinder: () => undefined }));
vi.mock('@/lib/uploadToR2', async (orig) => ({ ...(await orig<typeof import('@/lib/uploadToR2')>()), uploadToR2: h.upload }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) },
    functions: { invoke: async () => ({ data: { result: 'real' }, error: null }) },
  }),
}));
vi.mock('@/lib/photoCutout', () => ({ cutOutPhoto: async () => new Blob(['cut']) }));

import { flush, pick, stubFaceBrowser, tap } from '@/components/profile/__tests__/faceUploaderHarness';
import { PosterQuestions } from './PosterQuestions';

const mount = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <PosterQuestions missing={['avatar_url']} profileId="p1" refetch={vi.fn()} onDone={vi.fn()} onBackFromFirst={vi.fn()} />
  </QueryClientProvider>,
);
const go = () => screen.queryByRole('button', { name: 'Continue' }) as HTMLButtonElement | null;
const reason = () => screen.queryByTestId('poster-reason')?.textContent ?? null;
const back = () => screen.getByRole('button', { name: 'Back' }) as HTMLButtonElement;
const inHand = () => {
  expect(go()).toBeNull();
  expect(reason()).toBeNull();
  expect(back().disabled).toBe(true);
};
const outEmpty = () => {
  expect(go()?.disabled).toBe(true);
  expect(reason()).toBe('Add a photo to continue.');
  expect(back().disabled).toBe(false);
};
const failASend = async () => {
  h.upload.mockRejectedValue(new TypeError('Failed to fetch'));
  await pick();
  inHand();
  await tap('face-next');
  await tap('face-use');
  await flush();
};

beforeEach(() => {
  stubFaceBrowser();
  h.frame.mockReset().mockResolvedValue({ kind: 'ok' });
  h.upload.mockReset().mockResolvedValue('https://cdn/new.jpg');
});
afterEach(cleanup);

describe('the photo question: ways out of a photo in hand', () => {
  it('successful save', async () => {
    mount();
    await pick();
    inHand();
    await tap('face-next');
    inHand();
    await tap('face-use');
    expect(go()?.disabled).toBe(false);
    expect(back().disabled).toBe(false);
  });

  it('refusal', async () => {
    h.frame.mockResolvedValue({ kind: 'refused', reason: 'turned' });
    mount();
    await pick();
    await tap('face-next');
    outEmpty();
  });

  it('failed upload (no signal), and Try again holds the page once more', async () => {
    mount();
    await failASend();
    expect(screen.getByTestId('face-failure')).toBeTruthy();
    outEmpty();
    h.upload.mockReturnValue(new Promise(() => undefined));
    await tap('face-use');
    inHand();
  });

  it('a failed upload then Move the photo is in hand again', async () => {
    mount();
    await failASend();
    await tap('face-move');
    inHand();
  });

  it('cancel', async () => {
    mount();
    await failASend();
    await tap('face-cancel');
    outEmpty();
  });
});
