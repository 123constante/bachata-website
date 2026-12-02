// @vitest-environment jsdom
/**
 * Sign-in fit (brief signin-polish-fit): sign-up step 1 is a compact one-line role
 * list so it fits a 390x640 phone viewport with Continue. jsdom has no layout, so
 * only structural facts: every role renders by title, no description paragraph
 * inside a card (the words move to title/aria-description), no step-1 subtitle,
 * 48px cards, Continue present. The pixel fit was walked in a real browser.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({ signInWithOtp: vi.fn(), verifyOtp: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      signInWithOtp: mocks.signInWithOtp,
      verifyOtp: mocks.verifyOtp,
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    rpc: vi.fn(),
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }));
vi.mock('@/lib/auth-intent', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth-intent')>()),
  checkAccountExistsByEmail: vi.fn(async () => 'existing'),
}));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/ui/city-picker', () => ({
  CityPicker: ({ onChange }: { onChange: (id: string, city: { name: string }) => void }) => (
    <button type="button" onClick={() => onChange('city-1', { name: 'Madrid' })}>Pick city</button>
  ),
}));

import Auth from '@/pages/Auth';
import { SIGNUP_ROLE_OPTIONS } from '@/lib/auth-otp-routing';
import { installJsdomPolyfills } from './jsdomPolyfills';

const renderAt = (url: string, element: ReactNode = <Auth />) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="*" element={element} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  installJsdomPolyfills();
  document.elementFromPoint = () => null;
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => cleanup());

describe('sign-up step 1 fits one phone screen', () => {
  it('lists every role as one line: title, no description paragraph, words kept as title/aria-description', () => {
    renderAt('/auth?mode=signup');
    const step = screen.getByTestId('signup-roles-step');
    const cards = Array.from(step.querySelectorAll('button[aria-pressed]')) as HTMLButtonElement[];
    expect(cards).toHaveLength(SIGNUP_ROLE_OPTIONS.length);
    SIGNUP_ROLE_OPTIONS.forEach((role, i) => {
      const card = cards[i];
      expect(card.textContent?.trim()).toBe(role.label);
      expect(card.textContent).not.toContain(role.description);
      expect(card.querySelectorAll('p')).toHaveLength(1);
      expect(card.getAttribute('title')).toBe(role.description);
      expect(card.getAttribute('aria-description')).toBe(role.description);
      expect(card.className).toContain('min-h-[48px]');
      expect(card.className).not.toContain('min-h-[56px]');
    });
  });

  it('drops the step-1 subtitle, keeps a 40px logo and Continue directly under the roles', () => {
    renderAt('/auth?mode=signup');
    expect(screen.queryByText(/Three quick steps, then we email you a code/)).toBeNull();
    expect(screen.getByAltText('Bachata Calendar').className).toContain('w-[40px]');
    const step = screen.getByTestId('signup-roles-step');
    const cont = screen.getByRole('button', { name: 'Continue' });
    expect(step.contains(cont)).toBe(true);
    expect(cont.className).toContain('h-[48px]');
    expect(cont.className).not.toMatch(/sticky|fixed/);
  });

  it('sign-in keeps its subtitle', () => {
    renderAt('/auth');
    expect(screen.getByText('Welcome back')).toBeTruthy();
    expect(document.querySelector('h1 + p')).not.toBeNull();
  });
});
