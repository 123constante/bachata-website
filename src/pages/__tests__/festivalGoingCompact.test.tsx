// @vitest-environment jsdom
// B102: in the three-column /festivals grid the signed-out card shows the button and count only.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { GOING_COPY } from '@/modules/going/goingCopy';
import { FestivalGoing } from '@/pages/FestivalHubGoing';

vi.mock('@/modules/going', async (orig) => ({
  ...(await orig<object>()),
  useGoingViewer: () => ({ kind: 'signed_out' }),
  useNightGoing: () => ({
    view: { state: 'signed_out', words: 'A long sign in sentence', link: null, control: { enabled: true, label: GOING_COPY.signIn, action: 'sign_in', pressed: false, busy: false } },
    count: 0, peopleCount: 0, people: [], countKnown: true, tap: () => {},
  }),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<{ flags: object }>();
  return { ...real, flags: { ...real.flags, signinPopup: false } };
});

const mount = (compact: boolean) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <FestivalGoing compact={compact} festivalId="f1" night={{ festivalId: 'f1', occurrenceId: 'o1', startsAtLocal: null, endsAtLocal: null, isCancelled: false, eventLive: true }} nightFailed={false} onRetryNight={() => {}} batchIds={['o1']} ready now={new Date()} onSignIn={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

afterEach(cleanup);

describe('festival card going block', () => {
  it('compact: keeps the button, drops the sign-in sentence', () => {
    mount(true);
    expect(screen.getByRole('button', { name: GOING_COPY.signIn })).toBeTruthy();
    expect(screen.queryByText('A long sign in sentence')).toBeNull();
  });
  it('full width keeps the sentence', () => {
    mount(false);
    expect(screen.getByText('A long sign in sentence')).toBeTruthy();
  });
});
