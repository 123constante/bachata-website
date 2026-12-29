// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
const posterFlag = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? posterFlag.on : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { POSTER_STEPS, posterResume } from '@/modules/dancer-app/screens/onboarding/modelV3';

afterEach(() => {
  cleanup();
  resetShell();
  posterFlag.on = true;
  // Each test is a new account: no in-flow mark (a leftover one says "Welcome back") or draft from the last test.
  localStorage.clear();
  sessionStorage.clear();
});

const open = (over: Partial<MyDancerEdit> = {}) => renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: makeProfile(over) } });
const step = (id: string) => screen.findByTestId(`onboarding-${id}`);
const counter = () => screen.getByTestId('poster-step').textContent;

describe('poster frame (flags.dancerSignupPoster ON)', () => {
  it('the four run in order: name, city, lead, photo', () => {
    expect([...POSTER_STEPS]).toEqual(['name', 'city', 'lead', 'photo']);
  });

  it('a new account starts on step 1: counter line, no Back, no "You\u2019re in" moment', async () => {
    open();
    await step('name');
    expect(counter()).toBe('1 of 7');
    expect(screen.getByTestId('poster-step').getAttribute('aria-label')).toBe('Step 1 of 7');
    expect(screen.queryByTestId('onboarding-back')).toBeNull();
    expect(screen.queryByTestId('onboarding-progress')).toBeNull();
  });

  it('the name saves with today\u2019s call and moves to city, where Back appears', async () => {
    const { backend } = open();
    await step('name');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await step('city');
    expect(counter()).toBe('2 of 7');
    expect(screen.getByTestId('onboarding-back')).toBeTruthy();
    expect(backend.calls.filter((c) => c.fn === 'saveMyDancerProfile')).toHaveLength(1);
  });

  it('resume opens the first unanswered step; Back shows the saved answer', async () => {
    open({ buyer_roles: ['dancer'], first_name: 'Ana' });
    await step('city');
    expect(counter()).toBe('2 of 7');
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await step('name');
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
  });

  it('a failed save keeps the typed answer on screen with the error', async () => {
    const { backend } = open({ buyer_roles: ['dancer'] });
    await step('name');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ana' } });
    backend.failNextWith('rate_limited');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByTestId('onboarding-error');
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Ana');
    expect(screen.getByTestId('onboarding-name')).toBeTruthy();
  });

  it('a finished profile skips ahead to the photo, never back to the questions already answered', async () => {
    open({ buyer_roles: ['dancer'], first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower' });
    await step('photo');
    expect(counter()).toBe('4 of 7');
  });
});

describe('posterResume', () => {
  const p = makeProfile({ buyer_roles: ['dancer'], first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', favorite_styles: ['Zouk'], dance_started_year: 2020, looking_for_partner: false });
  it('walks the missing items in frame order', () => {
    expect(posterResume({ ...p, strength: { pct: 0, next_step: 'first_name', missing: ['first_name', 'city', 'role'] } })).toBe('name');
    expect(posterResume({ ...p, strength: { pct: 0, next_step: 'city', missing: ['city', 'role'] } })).toBe('city');
    expect(posterResume({ ...p, strength: { pct: 0, next_step: 'role', missing: ['role'] } })).toBe('lead');
    expect(posterResume({ ...p, avatar_url: null })).toBe('photo');
    expect(posterResume({ ...p, strength: { pct: 100, next_step: null, missing: [] } })).toBe('done');
  });
  it('roles, styles, years, partner and bio unanswered hold nobody in the four', () => {
    const bare = { ...p, buyer_roles: [], favorite_styles: [], dance_started_year: null, looking_for_partner: null, bio: null };
    expect(posterResume({ ...bare, strength: { pct: 50, next_step: 'styles', missing: ['styles', 'started_year'] } })).toBe('done');
  });
});

describe('flag OFF = today', () => {
  it('draws no poster frame and keeps today\u2019s name screen first', async () => {
    posterFlag.on = false;
    open({ buyer_roles: [] });
    await step('name');
    expect(screen.queryByTestId('poster-frame')).toBeNull();
    expect(screen.queryByTestId('poster-step')).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy());
  });
});

describe('JSX punctuation under src/modules/dancer-app', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? (n === '__tests__' ? [] : walk(join(d, n))) : /\.tsx$/.test(n) ? [join(d, n)] : []));
  it('PosterFrame and OnboardingV3 carry no raw typographic punctuation in JSX text', () => {
    for (const f of walk('src/modules/dancer-app/screens/onboarding').filter((x) => /PosterFrame|OnboardingV3/.test(x))) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/[\u2014\u2013\u2018\u2019\u201C\u201D\u2026]/);
    }
  });
});
