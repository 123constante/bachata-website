// @vitest-environment jsdom
/**
 * Finish your profile: asks for exactly the missing fields, saves only what was
 * filled through the one own-profile write path (save_my_dancer_profile_v1),
 * sends nothing for an untouched form, and "Skip for now" lasts the session.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { ProfileCompletion, ProfileField } from '@/lib/profileCompletion';

const h = vi.hoisted(() => ({
  completion: null as unknown as ProfileCompletion,
  after: null as unknown as ProfileCompletion,
  save: vi.fn(),
  read: vi.fn(),
  poster: false,
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? h.poster : Reflect.get(t, k)) }) };
});
vi.mock('@/modules/setup-profile/profileFinishApi', () => ({ readProfileFinish: h.read, saveProfileFinish: vi.fn(async () => ({ more: [], extras: [], winner: [], notSaved: [] })), finishSaveError: () => 'x', onFinishSaved: () => () => {} }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ ...h.completion, refetch: async () => h.after }),
  profileCompletionQueryKey: (id: string) => ['profile-completion', id],
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: h.save }));
// The route's guard (signed-out -> /auth) is AuthGuard's own, tested with it; the screen is tested here.
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/ui/city-picker', () => ({
  CityPicker: ({ onChange }: { onChange: (id: string, city: { name: string }) => void }) => (
    <button type="button" onClick={() => onChange('city-1', { name: 'London' })}>Pick city</button>
  ),
}));
vi.mock('@/components/profile/AvatarUpload', () => ({
  AvatarUpload: ({ onChange, userId }: { onChange: (u: string) => void; userId: string }) => (
    <button type="button" data-user={userId} onClick={() => onChange('https://img.example/a.jpg')}>Upload photo</button>
  ),
}));

import { FinishProfileScreen as FinishProfile } from '../FinishProfile';
import { SKIP_FINISH_PROFILE_KEY } from '@/lib/profileCompletion';

let path = '';
const Probe = () => {
  const l = useLocation();
  useEffect(() => {
    path = `${l.pathname}${l.search}`;
  });
  return null;
};
const mount = (at = `/finish-profile?returnTo=${encodeURIComponent('/event/e1#level-rating')}`) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[at]}>
        <Probe />
        <Routes>
          <Route path="/finish-profile" element={<FinishProfile />} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const inc = (missing: ProfileField[]): ProfileCompletion => ({ status: 'incomplete', missing, profileId: 'persona-B' });
const FIELD_UI: Record<ProfileField, () => HTMLElement | null> = {
  first_name: () => screen.queryByLabelText(/first name/i),
  based_city_id: () => screen.queryByRole('button', { name: 'Pick city' }),
  dance_role: () => screen.queryByRole('radiogroup', { name: /dance role/i }),
  avatar_url: () => screen.queryByRole('button', { name: 'Upload photo' }),
};
const ALL: ProfileField[] = ['first_name', 'based_city_id', 'dance_role', 'avatar_url'];

beforeEach(() => {
  sessionStorage.clear();
  h.poster = false;
  path = '';
  h.save.mockReset().mockResolvedValue({});
  h.read.mockReset().mockResolvedValue({ more: [] });
  h.after = inc(['avatar_url']);
});
afterEach(cleanup);

describe.each([
  ['missing first name', ['first_name']],
  ['missing city', ['based_city_id']],
  ['missing dance role', ['dance_role']],
  ['missing photo', ['avatar_url']],
  ['missing role + photo', ['dance_role', 'avatar_url']],
  ['all missing', ALL],
] as [string, ProfileField[]][])('%s', (_n, missing) => {
  it('shows exactly the missing fields', () => {
    h.completion = inc(missing);
    mount();
    for (const f of ALL) expect(Boolean(FIELD_UI[f]())).toBe(missing.includes(f));
  });

  it('untouched: Save is disabled with a reason and sends no command', () => {
    h.completion = inc(missing);
    mount();
    const save = screen.getByRole('button', { name: /^save/i }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(screen.getByText(/fill in at least one/i)).toBeTruthy();
    fireEvent.click(save);
    expect(h.save).not.toHaveBeenCalled();
  });
});

it('saves only the fields filled in, with the exact stored dance-role value', async () => {
  h.completion = inc(['dance_role', 'avatar_url']);
  mount();
  fireEvent.click(screen.getByRole('radio', { name: 'Both' }));
  fireEvent.click(screen.getByRole('button', { name: /^save/i }));
  await waitFor(() => expect(h.save).toHaveBeenCalledWith({ dance_role: 'Lead and Follow' }));
  // Still missing the photo: stays, and says what is left.
  await waitFor(() => expect(screen.getByText('Saved. Still to add: photo.')).toBeTruthy());
  expect(path.startsWith('/finish-profile')).toBe(true);
});

it('photo upload uses the resolved persona id, and a save that completes the profile goes back', async () => {
  h.completion = inc(['avatar_url']);
  h.after = { status: 'complete', missing: [], profileId: 'persona-B' };
  mount();
  const upload = screen.getByRole('button', { name: 'Upload photo' });
  expect(upload.getAttribute('data-user')).toBe('persona-B');
  fireEvent.click(upload);
  fireEvent.click(screen.getByRole('button', { name: /^save/i }));
  await waitFor(() => expect(h.save).toHaveBeenCalledWith({ avatar_url: 'https://img.example/a.jpg' }));
  await waitFor(() => expect(path).toBe('/event/e1'));
});

it('whitespace-only first name is not a value', () => {
  h.completion = inc(['first_name']);
  mount();
  fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: '   ' } });
  expect((screen.getByRole('button', { name: /^save/i }) as HTMLButtonElement).disabled).toBe(true);
});

it('Skip for now: remembered for the session, back to where they were', async () => {
  h.completion = inc(ALL);
  mount();
  fireEvent.click(screen.getByRole('button', { name: /skip for now/i }));
  expect(sessionStorage.getItem(SKIP_FINISH_PROFILE_KEY)).toBe('1');
  await waitFor(() => expect(path).toBe('/event/e1'));
  expect(h.save).not.toHaveBeenCalled();
});

it.each([
  ['Skip for now', inc(ALL), /skip for now/i],
  ['Continue', { status: 'complete', missing: [], profileId: 'persona-B' } as ProfileCompletion, /continue/i],
] as const)('returnTo pointing back at this screen: %s goes home, not round in a loop', async (_name, c, button) => {
  h.completion = c;
  mount(`/finish-profile?returnTo=${encodeURIComponent('/finish-profile')}`);
  fireEvent.click(await screen.findByRole('button', { name: button }));
  await waitFor(() => expect(path).toBe('/'));
});

it('complete: says so and offers Continue, no form', async () => {
  h.completion = { status: 'complete', missing: [], profileId: 'persona-B' };
  mount();
  expect(await screen.findByText(/your profile is complete/i)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^save/i })).toBeNull();
  expect(screen.getByRole('button', { name: /continue/i })).toBeTruthy();
});

/** Taps "Skip" on every optional question left. */
const skipAll = async () => {
  await waitFor(() => screen.getByRole('button', { name: 'Skip' }));
  for (let i = 0; i < 15 && screen.queryByRole('button', { name: 'Skip' }); i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await act(() => new Promise((done) => setTimeout(done, 20)));
  }
};

describe('the questions after the four', () => {
  const DONE: ProfileCompletion = { status: 'complete', missing: [], profileId: 'persona-B' };
  it('the four are there: asks only what is left, with no Skip; Back goes back', async () => {
    h.completion = DONE;
    h.read.mockResolvedValue({ more: ['start_year', 'partner'] });
    mount();
    expect(await screen.findByText('How long have you danced?')).toBeTruthy();
    expect(screen.getByText('1 of 2')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(path).toBe('/event/e1'));
  });
  it('sign-up poster off: a member sent back is asked the musts only; right after sign-up the rest follow', async () => {
    h.completion = DONE;
    h.read.mockResolvedValue({ more: [], extras: ['languages', 'bio'] });
    mount();
    expect(await screen.findByText(/your profile is complete/i)).toBeTruthy();
    cleanup();
    localStorage.setItem('setup-profile:started:u1', 'create');
    localStorage.setItem('setup-profile:not-now:u1', '["languages"]');
    mount();
    // "You're in" comes before the ones that can be skipped.
    fireEvent.click(await screen.findByRole('button', { name: 'Add more' }));
    expect(await screen.findByText('Say a little about you')).toBeTruthy();
    expect(screen.getByText('Extra 1 of 1')).toBeTruthy();
    localStorage.clear();
  });
  it('sign-up poster on: any member gets the ones that can be skipped too, minus the skipped; "Skip" on each ends it for good', async () => {
    h.poster = true;
    h.completion = DONE;
    localStorage.setItem('setup-profile:not-now:u1', '["languages"]');
    h.read.mockResolvedValue({ more: [], extras: ['languages', 'bio', 'surname'] });
    mount();
    expect(await screen.findByText('Say a little about you')).toBeTruthy();
    expect(screen.getByText('Extra 1 of 2')).toBeTruthy();
    await skipAll();
    await waitFor(() => expect(path).toBe('/event/e1'));
    cleanup();
    mount();
    expect(await screen.findByText(/your profile is complete/i)).toBeTruthy();
    localStorage.clear();
  });
  it('left with a must unanswered: straight back, never "You\'re in"', async () => {
    localStorage.setItem('setup-profile:started:u1', 'restore');
    h.completion = DONE;
    h.read.mockResolvedValue({ more: ['partner'], extras: [] });
    mount();
    await screen.findByText('Looking for a dance partner?');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(path).toBe('/event/e1'));
    localStorage.clear();
  });
  it('the last of the four saved: goes straight on to them, counting on', async () => {
    h.completion = inc(['avatar_url']);
    h.after = DONE;
    h.read.mockResolvedValue({ more: ['start_year'] });
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Upload photo' }));
    fireEvent.click(screen.getByRole('button', { name: /^save/i }));
    expect(await screen.findByText('How long have you danced?')).toBeTruthy();
    expect(screen.getByText('2 of 2')).toBeTruthy();
  });
  it('still loading: nothing is asked and nothing says finished', () => {
    h.completion = DONE;
    h.read.mockReturnValue(new Promise(() => {}));
    mount();
    expect(screen.queryByTestId('poster-questions')).toBeNull();
    expect(screen.queryByText(/your profile is complete/i)).toBeNull();
  });
  it('a read that hangs after the last save: carries on after 6 seconds', async () => {
    h.completion = inc(['avatar_url']);
    h.after = DONE;
    h.read.mockReturnValue(new Promise(() => {}));
    vi.useFakeTimers();
    try {
      mount();
      fireEvent.click(screen.getByRole('button', { name: 'Upload photo' }));
      fireEvent.click(screen.getByRole('button', { name: /^save/i }));
      await act(() => vi.advanceTimersByTimeAsync(6100));
      expect(path).toBe('/event/e1');
    } finally {
      vi.useRealTimers();
    }
  });
  it.each(['Back', 'the last answer'])('%s takes the history entries the questions added away', async (how) => {
    h.completion = DONE;
    h.read.mockResolvedValue({ more: ['start_year'] });
    window.history.replaceState(null, ''); // jsdom keeps history between tests
    const go = vi.spyOn(window.history, 'go');
    mount();
    await screen.findByText('How long have you danced?');
    expect(window.history.state).toEqual({ smq: 0 });
    if (how === 'Back') fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    else {
      fireEvent.click(await screen.findByRole('radio', { name: 'Less than a year' }));
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    }
    await waitFor(() => expect(path).toBe('/event/e1'));
    if (how !== 'Back') expect(go).toHaveBeenCalledWith(-1);
    expect(window.history.state?.smq).toBeUndefined();
    go.mockRestore();
  });
  it('could not be read after the last save: nobody is held, back to where they were', async () => {
    h.completion = inc(['avatar_url']);
    h.after = DONE;
    h.read.mockRejectedValue(new Error('offline'));
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Upload photo' }));
    fireEvent.click(screen.getByRole('button', { name: /^save/i }));
    await waitFor(() => expect(path).toBe('/event/e1'));
  });
});

// The no-profile screen is the poster screens now: FinishProfileNoProfile.test.tsx

it('a failed save says so and keeps what they typed', async () => {
  h.completion = inc(['first_name']);
  h.save.mockRejectedValue(new Error('boom'));
  mount();
  fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Ana' } });
  fireEvent.click(screen.getByRole('button', { name: /^save/i }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/couldn.t save/i));
  expect((screen.getByLabelText(/first name/i) as HTMLInputElement).value).toBe('Ana');
});

describe('gated vs plain visits (Skip, intro copy)', () => {
  const gatedAt = `/finish-profile?returnTo=${encodeURIComponent('/account/o')}`;
  it('gated: explanation shown, NO Skip for now and no Not now, one question per screen for exactly the missing fields', () => {
    // Arc 1 dancer 4: behind the gate the missing fields come one per screen, not as one form.
    h.completion = inc(['based_city_id', 'dance_role', 'avatar_url']);
    mount(gatedAt);
    expect(screen.getByText(/Finish your dancer profile first/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /skip for now/i })).toBeNull();
    expect(screen.queryByText(/not now/i)).toBeNull();
    expect(screen.getByTestId('dancer4').getAttribute('data-step')).toBe('based_city_id');
    expect(screen.getByTestId('dancer4-progress').textContent).toBe('Step 1 of 3');
    expect(screen.queryByLabelText(/first name/i)).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByText(/Still to add/)).toBeNull();
    expect(screen.queryByText(/everything else on the site works/i)).toBeNull();
  });
  it('plain visit: keeps Skip for now and the still-to-add line', () => {
    h.completion = inc(ALL);
    mount();
    expect(screen.getByRole('button', { name: /skip for now/i })).toBeTruthy();
    expect(screen.getByText(/Still to add: first name, city, dance role, photo\./)).toBeTruthy();
  });
  it('gated partial save: the answer is saved and the next question opens, never the old intro', async () => {
    h.completion = inc(['dance_role', 'avatar_url']);
    mount(gatedAt);
    fireEvent.click(screen.getByRole('radio', { name: 'Both' }));
    fireEvent.click(screen.getByRole('button', { name: /^next/i }));
    await waitFor(() => expect(screen.getByTestId('dancer4').getAttribute('data-step')).toBe('avatar_url'));
    expect(h.save).toHaveBeenCalledWith({ dance_role: 'Lead and Follow' });
    expect(screen.getByTestId('dancer4-progress').textContent).toBe('Step 2 of 2');
    expect(screen.queryByText(/^Still to add: dance role, photo/)).toBeNull();
    expect(screen.queryByText(/rate parties/)).toBeNull();
  });
  it('plain (not gated) partial save keeps the one-line "Saved. Still to add: ..." form', async () => {
    h.completion = inc(['dance_role', 'avatar_url']);
    mount();
    fireEvent.click(screen.getByRole('radio', { name: 'Both' }));
    fireEvent.click(screen.getByRole('button', { name: /^save/i }));
    expect(await screen.findByText('Saved. Still to add: photo.')).toBeTruthy();
    expect(screen.queryByText(/^Still to add: dance role, photo/)).toBeNull();
  });
});
