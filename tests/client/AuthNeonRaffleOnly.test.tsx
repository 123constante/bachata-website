// @vitest-environment jsdom
/**
 * With VITE_ENABLE_DANCER_ONBOARDING_V3 on, the neon email screen is for raffle
 * claimants only (returnTo=/raffle/win/<token>, from winAuthHref). Every other
 * /auth visit keeps the normal look: logo + Sign in / Create account tabs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const flagState = vi.hoisted(() => ({ v2: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: { get raffleWinCopyV2() { return flagState.v2; } } }));
const rpc = vi.hoisted(() => vi.fn());
const signInWithOtp = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc, auth: { signInWithOtp } },
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => null }));
vi.mock('@/modules/dancer-app/screens/onboarding/onboardingV3Flag', () => ({ DANCER_ONBOARDING_V3_ENABLED: true }));

import Auth from '@/pages/Auth';
import { winAuthHref } from '@/modules/raffle-win/model';

function mount(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/auth" element={<Auth />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(cleanup);

const neon = () => document.querySelector('[data-testid="neon-auth-email"]');

describe('flag on: normal /auth keeps logo + tabs', () => {
  it.each([
    ['plain /auth', '/auth'],
    ['mode=signin', '/auth?mode=signin'],
    ['mode=signup', '/auth?mode=signup'],
    ['returnTo elsewhere', '/auth?returnTo=%2Fevent%2F1'],
    ['returnTo raffle-ish but not /raffle/win/', '/auth?returnTo=%2Fraffle%2Fdoor%2Fabc'],
  ])('%s', (_l, path) => {
    mount(path);
    expect(neon()).toBeNull();
    expect(screen.getByAltText('Bachata Calendar')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeTruthy();
  });
});

describe('flag on: raffle claimant gets neon', () => {
  it('winAuthHref link shows the neon email screen, no tabs', () => {
    mount(winAuthHref('tok123'));
    expect(neon()).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Create account' })).toBeNull();
  });

  it('the raffle screen does not prefill the last email (signin-polish)', async () => {
    localStorage.setItem('auth_last_email', 'ada@example.com');
    mount(winAuthHref('tok123'));
    await new Promise((r) => setTimeout(r, 20));
    const input = neon()!.querySelector('input[type="email"], input') as HTMLInputElement;
    expect(input.value).toBe('');
  });
});

describe('raffleWinCopyV2 email screen copy', () => {
  afterEach(() => { flagState.v2 = false; });
  it('v2 ON: raffle screen uses new strings, old gone', () => {
    flagState.v2 = true;
    mount(winAuthHref('tok123'));
    expect(screen.getByText('Enter your email')).toBeTruthy();
    expect(screen.getByText('No password. We email you 8 digits code.')).toBeTruthy();
    expect(screen.queryByText('Where do we send your code?')).toBeNull();
  });
  it('v2 OFF: old strings', () => {
    mount(winAuthHref('tok123'));
    expect(screen.getByText('Where do we send your code?')).toBeTruthy();
    expect(screen.getByText('No password. We email you 8 digits.')).toBeTruthy();
  });
  it('v2 ON: non-raffle sign-in unchanged', () => {
    flagState.v2 = true;
    mount('/auth');
    expect(neon()).toBeNull();
    expect(screen.queryByText('Enter your email')).toBeNull();
  });
});
