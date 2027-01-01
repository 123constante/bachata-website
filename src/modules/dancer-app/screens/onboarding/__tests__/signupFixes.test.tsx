// @vitest-environment jsdom
/** P773, P774, P776, P777: the dancer sign-up breakages the teacher way in also walks through. */
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => {
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
  vi.stubEnv('VITE_ENABLE_RESUME_ON_SIGNIN', 'true');
  return { missing: null as string[] | null, saved: [] as unknown[], cities: [] as unknown[], stylesDown: false };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/rpcLoose', async (orig) => {
  const real = await orig<typeof import('@/integrations/supabase/rpcLoose')>();
  return {
    ...real,
    rpcLoose: (fn: string, args?: Record<string, unknown>) => {
      if (fn === 'my_profile_missing_v2' && state.missing) return Promise.resolve({ data: { missing: state.missing, values: {} }, error: null });
      if (fn === 'my_profile_finish_save_v2') {
        state.saved.push(args?.p_payload);
        state.missing = [];
        return Promise.resolve({ data: { missing: [], values: {} }, error: null });
      }
      if (fn === 'search_cities_any_v1') return Promise.resolve({ data: state.cities, error: null });
      return real.rpcLoose(fn, args);
    },
  };
});
vi.mock('@/components/profile/dancerConstants', async (orig) => {
  const real = await orig<typeof import('@/components/profile/dancerConstants')>();
  return { ...real, get FAVORITE_STYLE_OPTIONS() { return state.stylesDown ? [] : real.FAVORITE_STYLE_OPTIONS; } };
});
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('../neon/neonConfetti', () => ({ boom: vi.fn(() => 0) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { MoreQuestionsFlow } from '@/modules/setup-profile/MoreQuestionsFlow';
import { PosterBio, PosterCity, PosterYears } from '../PosterSteps';
import { dropPhoneBack, usePhoneBack } from '../usePhoneBack';
import { flags } from '@/lib/featureFlags';

afterEach(async () => {
  await new Promise((r) => setTimeout(r, 100));
  cleanup();
  resetShell();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, '');
  state.missing = null;
  state.saved = [];
  state.cities = [];
  state.stylesDown = false;
});

const BASE = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', buyer_roles: ['dancer'], favorite_styles: ['Sensual'] } as Partial<MyDancerEdit>;
const open = (over: Partial<MyDancerEdit>, path = '/app/welcome') => renderInShell({ path, auth: { id: 'u-fix' }, backend: { shape: 'emptyStub', profile: makeProfile({ ...BASE, ...over }) } });
/** The four are answered and the person is still in the join. */
const joining = (over: Partial<MyDancerEdit> = {}) => {
  window.localStorage.setItem('poster_in_flow_v1:u-fix', '1');
  return open({ avatar_url: 'https://x.test/a.jpg', ...over });
};
const next = () => fireEvent.click(screen.getByTestId('onboarding-continue'));
const phoneBack = async () => {
  await act(async () => {
    window.history.back();
    await new Promise((r) => setTimeout(r, 50));
  });
};

describe('P776: Back and resume', () => {
  it('the phone Back button goes one question back and stays in sign-up', async () => {
    open({ avatar_url: null });
    await screen.findByTestId('onboarding-photo', undefined, { timeout: 3000 });
    // P864: the screen can show before the Back listener is on; its history entry says it is.
    await waitFor(() => expect((window.history.state as { daSignupBack?: boolean } | null)?.daSignupBack).toBe(true));
    const depth = window.history.length;
    await phoneBack();
    expect(await screen.findByTestId('onboarding-lead')).toBeTruthy();
    await phoneBack();
    expect(await screen.findByTestId('onboarding-city')).toBeTruthy();
    expect(window.history.length).toBe(depth);
  });

  it('leaving on purpose takes the extra entry off for good', async () => {
    const onBack = vi.fn();
    const then = vi.fn();
    // Still mounted and active while leaving, as on "Not now" and "Sign in again".
    renderHook(() => usePhoneBack(true, onBack));
    await act(async () => {
      dropPhoneBack(then);
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(then).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
    expect((window.history.state as { daSignupBack?: boolean } | null)?.daSignupBack).toBeFalsy();
    // The next visit's Back still works.
    window.history.pushState({ daSignupBack: true }, '');
    window.history.pushState(null, '');
    await phoneBack();
    await phoneBack();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('"Not now" leaves sign-up without putting the Back entry back', async () => {
    const r = open({ avatar_url: null, dance_started_year: null }, '/app/welcome?resume=1');
    fireEvent.click(await screen.findByTestId('onboarding-not-now', undefined, { timeout: 3000 }));
    await waitFor(() => expect(r.location()).not.toContain('/app/welcome'), { timeout: 3000 });
    expect((window.history.state as { daSignupBack?: boolean } | null)?.daSignupBack).toBeFalsy();
  });

  it('resume keeps the partner question when it was never answered', async () => {
    state.missing = ['partner'];
    joining({ looking_for_partner: false });
    expect((await screen.findByTestId('poster-partner-no', undefined, { timeout: 3000 })).getAttribute('aria-checked')).toBe('false');
  });

  it('partner answered No is not asked again', async () => {
    state.missing = ['start_year'];
    joining({ dance_started_year: null, looking_for_partner: false });
    fireEvent.click((await screen.findAllByTestId('poster-year', undefined, { timeout: 3000 }))[2]);
    next();
    await screen.findByTestId('youre-in');
    expect(screen.queryByTestId('poster-partner-no')).toBeNull();
    expect(state.saved).toHaveLength(1);
  });

  it('a finished dancer with a photo is asked only what the server still lists, then leaves', async () => {
    state.missing = ['partner'];
    const r = open({ avatar_url: 'https://x.test/a.jpg', dance_started_year: 2020, looking_for_partner: false });
    fireEvent.click(await screen.findByTestId('poster-partner-no', undefined, { timeout: 3000 }));
    for (const step of ['name', 'city', 'lead', 'photo']) expect(screen.queryByTestId(`onboarding-${step}`)).toBeNull();
    next();
    await waitFor(() => expect(r.location()).toBe('/app/home'));
  });
});

describe('P777: small breakages', () => {
  it('Yes on partner saves yes; nothing on "Your ideal partner" is required', async () => {
    state.missing = ['partner'];
    joining({ looking_for_partner: null });
    fireEvent.click(await screen.findByTestId('poster-partner-yes', undefined, { timeout: 3000 }));
    next();
    await screen.findByTestId('partner-details');
    expect(state.saved).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByTestId('youre-in');
    expect(state.saved).toEqual([expect.objectContaining({ looking_for_partner: true })]);
  });

  const years = (year: number | null, onPick = vi.fn()) => {
    render(<PosterYears year={year} onPick={onPick} onContinue={() => {}} />);
    return onPick;
  };
  it('the years list is short, and any earlier year can still be picked', () => {
    const onPick = years(null);
    expect(screen.getAllByTestId('poster-year')).toHaveLength(11);
    fireEvent.change(screen.getByTestId('poster-year-earlier'), { target: { value: '1998' } });
    expect(onPick).toHaveBeenCalledWith(1998);
  });
  it('a stored earlier year shows as picked', () => {
    years(1998);
    expect((screen.getByTestId('poster-year-earlier') as HTMLSelectElement).value).toBe('1998');
    expect((screen.getByTestId('onboarding-continue') as HTMLButtonElement).disabled).toBe(false);
  });

  const bio = (link: string, error: string) =>
    render(<PosterBio bio="" link={link} error={error} badLink plain onBio={() => {}} onLink={() => {}} onContinue={() => {}} onSkip={() => {}} />);
  it('a refused Instagram name gets advice about names, and Skip stays', () => {
    bio('a b!', 'That does not look like a valid Instagram name.');
    expect(screen.getByTestId('onboarding-error').textContent).toBe('That does not look like a valid Instagram name.');
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy();
  });
  it('a refused web link still says to paste the full address', () => {
    bio('https://bad link', 'refused');
    expect(screen.getByTestId('onboarding-error').textContent).toContain('starting with https://');
  });

  // The styles are the site's own grouped list now: nothing to load, so nothing to try again (loaded lists: MoreQuestionsFlow.test).
  it('the styles are there at once, even with the older loaded list empty', () => {
    state.stylesDown = true;
    render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><MoreQuestionsFlow missing={[]} extras={['styles']} before={4} onDone={() => {}} onLeave={() => {}} /></QueryClientProvider></MemoryRouter>);
    expect(document.querySelectorAll('.chips .chip').length).toBeGreaterThan(5);
    expect(screen.queryByText(/Loading/)).toBeNull();
  });

  it('an empty city list offers Try again', async () => {
    render(<PosterCity profile={makeProfile({ based_city_id: null })} error={null} busy={false} onSubmit={() => {}} />);
    expect(await screen.findByTestId('poster-city-retry')).toBeTruthy();
  });
});

describe('P773 and P774: the city step', () => {
  it('gives a plain way past an unlisted town and says what is coming', async () => {
    open({ based_city_id: null, avatar_url: null, dance_started_year: null });
    await screen.findByTestId('onboarding-city', undefined, { timeout: 3000 });
    expect(screen.getByText('Town not in the list? Pick the nearest city for now. You can change it later.')).toBeTruthy();
    expect(screen.getByPlaceholderText('Search your city')).toBeTruthy();
    expect(screen.queryByTestId('poster-city-label')).toBeNull();
    expect(screen.getByText('Next: a few questions and a photo of your face. Everyone can see your name, city and photo.')).toBeTruthy();
  });
  it('teacher and dancer switch on: the clearer city step', async () => {
    (flags as unknown as Record<string, boolean>).teacherDancer = true;
    onTestFinished(() => { (flags as unknown as Record<string, boolean>).teacherDancer = false; });
    state.cities = [{ city_id: CITY_LONDON.id, city_name: 'London' }];
    open({ based_city_id: null, avatar_url: null, dance_started_year: null });
    await screen.findByTestId('onboarding-city', undefined, { timeout: 3000 });
    expect(screen.getByPlaceholderText('Type your city')).toBeTruthy();
    expect(screen.queryByText(/Town not in the list/)).toBeNull();
    expect((await screen.findByTestId('poster-city-ask')).parentElement?.textContent).toBe('Can\u2019t find your city? Pick the nearest one for now, or message us on WhatsApp and we add yours.');
    expect(screen.getByText('Next: a few questions and a photo of your face. Everyone can see your name, city and photo.')).toBeTruthy();
  });
});
