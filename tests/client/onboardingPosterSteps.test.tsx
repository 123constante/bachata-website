// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
const posterFlag = vi.hoisted(() => ({ on: true }));
const rpc = vi.hoisted(() => ({ fn: vi.fn() }));
const confetti = vi.hoisted(() => ({ boom: vi.fn(), da: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? posterFlag.on : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc.fn(...a) }));
vi.mock('@/modules/dancer-app/screens/onboarding/neon/neonConfetti', () => ({ boom: confetti.boom }));
vi.mock('@/modules/dancer-app/shell/confetti', () => ({ daConfetti: confetti.da }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, CITY_MADRID, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { copyFor } from '@/modules/dancer-app/api/errors';

const cities = { rows: [{ city_id: CITY_MADRID.id, city_name: 'Madrid', country_name: 'Spain' }] as unknown[], fail: false };
const searches = () => rpc.fn.mock.calls.filter((c) => c[0] === 'search_cities_any_v1');
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rpc.fn.mockReset();
  confetti.boom.mockReset();
  confetti.da.mockReset();
  cities.rows = [{ city_id: CITY_MADRID.id, city_name: 'Madrid', country_name: 'Spain' }];
  cities.fail = false;
  rpc.fn.mockImplementation(async (fn: string) => {
    if (fn === 'search_cities_any_v1') return cities.fail ? { data: null, error: { message: 'down' } } : { data: cities.rows, error: null };
    if (fn === 'my_profile_missing_v2') return { data: { missing: [], values: {} }, error: null };
    if (fn === 'my_role_intent_v1') return { data: { roles: ['dancer'], declined: [] }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
  posterFlag.on = true;
});

const MISSING = { first_name: ['first_name', 'city', 'role'], city: ['city', 'role'], role: ['role'] } as const;
/** A profile resuming on name / city / lead (the server's strength.missing drives it). */
const at = (stage: keyof typeof MISSING, over: Partial<MyDancerEdit> = {}): MyDancerEdit => {
  const p = makeProfile({ buyer_roles: ['dancer'], ...over });
  return { ...p, strength: { ...p.strength, missing: [...MISSING[stage]] as MyDancerEdit['strength']['missing'] } };
};
const open = (profile: MyDancerEdit, path = '/app/welcome') => renderInShell({ path, backend: { shape: 'emptyStub', profile } });
const saves = (r: ReturnType<typeof open>) => r.backend.calls.filter((c) => c.fn === 'saveMyDancerProfile').map((c) => c.args);
const go = () => screen.getByTestId('onboarding-continue');

describe('name (step 1)', () => {
  it('saves first_name only, trimmed; a stored display_name is never sent', async () => {
    const r = open(at('first_name', { first_name: null, display_name: 'DJ Ana' }));
    await screen.findByTestId('onboarding-name');
    expect(screen.getByRole('heading').textContent).toBe('What do we call you?');
    expect((go() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('onboarding-why').textContent).toBe('Type your first name.');
    expect(screen.queryByLabelText(/Name shown on your page/)).toBeNull();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: '  Ana  ' } });
    fireEvent.keyDown(screen.getByLabelText('First name'), { key: 'Enter' });
    await screen.findByTestId('onboarding-city');
    expect(saves(r)).toEqual([{ first_name: 'Ana' }]);
    expect(r.backend.current()?.display_name).toBe('DJ Ana');
  });

  it('first_name_required: shows the message, keeps the text; the first question has no Back', async () => {
    const r = open(at('first_name', { first_name: null }));
    await screen.findByTestId('onboarding-name');
    r.backend.failNextWith('first_name_required');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ana' } });
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(copyFor('first_name_required'));
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    expect(screen.queryByTestId('onboarding-back')).toBeNull();
  });

  it('rate limit and an offline save both keep what was typed', async () => {
    const r = open(at('first_name', { first_name: null }));
    await screen.findByTestId('onboarding-name');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ana' } });
    r.backend.failNextWith('rate_limited');
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(copyFor('rate_limited'));
    const real = r.backend.saveMyDancerProfile;
    r.backend.saveMyDancerProfile = () => Promise.reject(new TypeError('Failed to fetch'));
    fireEvent.click(go());
    await waitFor(() => expect(screen.getByTestId('onboarding-error').textContent).not.toBe(copyFor('rate_limited')));
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    r.backend.saveMyDancerProfile = real;
    fireEvent.click(go());
    await screen.findByTestId('onboarding-city');
  });
});

describe('city (step 2)', () => {
  it('inline search, pick, save based_city_id; typing never clears the pick', async () => {
    const r = open(at('city', { based_city_id: null, city_name: null }));
    await screen.findByTestId('onboarding-city');
    expect((go() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('onboarding-why').textContent).toBe('Pick your city from the list to continue.');
    fireEvent.click(await screen.findByRole('radio', { name: 'Madrid' }));
    cities.rows = [];
    fireEvent.change(screen.getByTestId('poster-city-search'), { target: { value: 'zzz' } });
    await screen.findByTestId('poster-city-nomatch', {}, { timeout: 2000 });
    // No row to show: the pick stays on the badge, and Continue stays on.
    expect(document.querySelector('.badge .slot')?.textContent).toBe('Madrid');
    expect(searches().at(-1)?.[1]).toEqual({ p_query: 'zzz', p_limit: 5 });
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    fireEvent.click(screen.getByTestId('poster-city-nomatch'));
    expect(opened.mock.calls[0][0]).toContain('wa.me');
    opened.mockRestore();
    fireEvent.click(go());
    await screen.findByTestId('onboarding-lead');
    expect(saves(r)).toEqual([{ based_city_id: CITY_MADRID.id }]);
  });

  it('a saved city stays picked when the first results do not carry it', async () => {
    open(at('role', { based_city_id: CITY_LONDON.id, city_name: 'London', dance_role: null }));
    await screen.findByTestId('onboarding-lead');
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await screen.findByTestId('onboarding-city');
    await screen.findByRole('radio', { name: 'Madrid' });
    expect(screen.getByRole('radio', { name: 'London' }).getAttribute('aria-checked')).toBe('true');
    expect((go() as HTMLButtonElement).disabled).toBe(false);
  });

  it('a failed search says so (not "no match") and retries', async () => {
    cities.fail = true;
    open(at('city', { based_city_id: null, city_name: null }));
    await screen.findByTestId('poster-city-failed', {}, { timeout: 2000 });
    expect(screen.queryByTestId('poster-city-nomatch')).toBeNull();
    cities.fail = false;
    fireEvent.click(screen.getByTestId('poster-city-retry'));
    await screen.findByRole('radio', { name: 'Madrid' }, { timeout: 2000 });
    expect(screen.queryByTestId('poster-city-failed')).toBeNull();
  });

  it('city_required: message shown, pick kept; Back after it clears the error', async () => {
    const r = open(at('city', { based_city_id: null, city_name: null }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Madrid' }, { timeout: 2000 }));
    r.backend.failNextWith('city_required');
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(copyFor('city_required'));
    expect(screen.getByRole('radio', { name: 'Madrid' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await screen.findByTestId('onboarding-name');
    expect(screen.queryByTestId('onboarding-error')).toBeNull();
  });
});

describe('lead (step 3)', () => {
  it('three drawn options save the ROLE_CHOICES values', async () => {
    const r = open(at('role', { dance_role: null }));
    await screen.findByTestId('onboarding-lead');
    expect(screen.getAllByRole('radio').map((b) => b.textContent)).toEqual(['Leader', 'Follower', 'Both']);
    expect(screen.getByTestId('onboarding-why').textContent).toBe('Pick Leader, Follower or Both to continue.');
    fireEvent.click(screen.getByRole('radio', { name: 'Both' }));
    fireEvent.click(go());
    await waitFor(() => expect(saves(r)).toEqual([{ dance_role: 'Lead and Follow' }]));
  });

  it('invalid_role: message shown, choice kept', async () => {
    const r = open(at('role', { dance_role: null }));
    await screen.findByTestId('onboarding-lead');
    fireEvent.click(screen.getByRole('radio', { name: 'Leader' }));
    r.backend.failNextWith('invalid_role');
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(copyFor('invalid_role'));
    expect(screen.getByRole('radio', { name: 'Leader' }).getAttribute('aria-checked')).toBe('true');
  });
});

/** Complete profile parked on the photo step (the photo hand-off flag), so Continue ends the four (nothing else missing). */
const atPhoto = () => {
  sessionStorage.setItem('da-onboarding-v3-photo', '1');
  const p = makeProfile({ nationality: 'GB', buyer_roles: ['dancer'], avatar_url: 'https://x.test/a.jpg', looking_for_partner: false, dance_started_year: 2020, favorite_styles: ['Sensual'] });
  return { ...p, strength: { ...p.strength, missing: [] } };
};

describe('finished screen', () => {
  it('reload on the finished screen does not reopen the photo step (flag cleared)', async () => {
    const r = open(atPhoto());
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(go());
    await screen.findByTestId('youre-in');
    expect(sessionStorage.getItem('da-onboarding-v3-photo')).toBeNull();
    const flagBefore = sessionStorage.getItem('da-onboarding-v3-photo');
    cleanup();
    resetShell();
    const again = atPhoto();
    if (flagBefore !== null) sessionStorage.setItem('da-onboarding-v3-photo', flagBefore);
    else sessionStorage.removeItem('da-onboarding-v3-photo');
    open(again, '/app/welcome');
    await act(async () => {
      await new Promise((res) => setTimeout(res, 50));
    });
    expect(screen.queryByTestId('onboarding-photo')).toBeNull();
    void r;
  });
  it('photo used, nothing else missing -> the finished screen, no confetti; its button leaves to returnTo', async () => {
    const r = open(atPhoto(), '/app/welcome?returnTo=%2Fapp%2Fme');
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(go());
    await screen.findByTestId('youre-in');
    expect(screen.getByRole('heading').textContent).toBe('You\u2019re in! \u{1F389}');
    expect(screen.getByText('Welcome to the Bachata Community.')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-back')).toBeNull();
    expect(screen.queryByTestId('poster-step')).toBeNull();
    await act(async () => {
      await new Promise((res) => setTimeout(res, 50));
    });
    expect(r.location()).toContain('/app/welcome');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(r.location()).toContain('/app/me'));
    expect(confetti.boom).not.toHaveBeenCalled();
    expect(confetti.da).not.toHaveBeenCalled();
  });

  it('going Home, its button says "Go to Home"; "Do you teach, DJ or run events?" opens Your areas', async () => {
    const r = open(atPhoto());
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(go());
    await screen.findByTestId('youre-in');
    expect(screen.getByRole('button', { name: 'Go to Home' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Do you teach, DJ or run events?' }));
    await waitFor(() => expect(r.location()).toBe('/account/areas'));
  });

  it('a bio saved from Home goes back there, no finished screen', async () => {
    const r = open(atPhoto(), '/app/welcome?step=bio');
    await screen.findByTestId('onboarding-bio');
    fireEvent.change(screen.getByTestId('onboarding-bio-input'), { target: { value: 'I dance' } });
    fireEvent.click(screen.getByTestId('onboarding-finish'));
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
    expect(saves(r)).toEqual([{ bio: 'I dance' }]);
    expect(confetti.boom).not.toHaveBeenCalled();
  });

  it('a Home bio top-up (?step=bio) never shows it', async () => {
    const r = open(atPhoto(), '/app/welcome?step=bio');
    fireEvent.click(await screen.findByTestId('onboarding-skip'));
    await waitFor(() => expect(r.location()).not.toContain('/app/welcome'));
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
  });
});

describe('flag OFF = today', () => {
  it('today\u2019s neon name card, no poster frame', async () => {
    posterFlag.on = false;
    const r = open(at('first_name', { first_name: null, display_name: 'DJ Ana' }));
    fireEvent.change(await screen.findByTestId('onboarding-first-name'), { target: { value: 'Ana' } });
    fireEvent.keyDown(screen.getByTestId('onboarding-first-name'), { key: 'Enter' });
    await waitFor(() => expect(saves(r)).toEqual([{ first_name: 'Ana' }]));
    expect(screen.queryByTestId('poster-frame')).toBeNull();
    expect(rpc.fn).not.toHaveBeenCalledWith('search_cities_any_v1', expect.anything());
  });

  it('bio skip leaves straight away, no finished screen', async () => {
    posterFlag.on = false;
    const r = open(atPhoto());
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(go());
    fireEvent.click(await screen.findByTestId('onboarding-skip'));
    await waitFor(() => expect(r.location()).not.toContain('/app/welcome'));
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
  });
});

describe('city search key', () => {
  it('Enter blurs the search input so the keyboard closes', async () => {
    open(at('city'));
    const input = (await screen.findByTestId('poster-city-search')) as HTMLInputElement;
    input.focus();
    expect(document.activeElement).toBe(input);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(document.activeElement).not.toBe(input);
  });
});
