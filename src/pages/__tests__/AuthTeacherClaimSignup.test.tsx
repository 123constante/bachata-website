// @vitest-environment jsdom
/**
 * Teacher onboarding fix 1: a sign-up opened from a teacher claim link
 * (/auth?mode=signup&returnTo=/claim/teacher-link/<token>) starts with Dancer AND
 * Teacher ticked, only while VITE_ENABLE_TEACHER_CLAIM_SIGNUP is on. Switch off,
 * or any other returnTo: Dancer only, exactly as before.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ on: true }));
vi.mock('@/modules/teacher-claim/claimSignupFlag', () => ({
  get TEACHER_CLAIM_SIGNUP_ENABLED() { return h.on; },
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn().mockResolvedValue({ data: null, error: null }), auth: { signInWithOtp: vi.fn() } },
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import Auth from '../Auth';
import { isTeacherClaimReturnTo, withTeacherRole } from '@/lib/auth-otp-routing';
import { teacherLinkReturnTo } from '@/modules/teacher-claim/teacherAdminClaimApi';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

beforeEach(() => {
  installJsdomPolyfills();
  document.elementFromPoint = () => null;
  localStorage.clear();
  sessionStorage.clear();
  h.on = true;
});
afterEach(cleanup);

const CLAIM = `/auth?mode=signup&returnTo=${encodeURIComponent(teacherLinkReturnTo('tok123'))}`;
const mount = (entry: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes><Route path="/auth" element={<Auth />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const option = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}\\b`, 'i') });
const ticks = () => ['Dancer', 'Organiser', 'Teacher', 'DJ'].map((n) => option(n).getAttribute('aria-pressed') === 'true');

describe('isTeacherClaimReturnTo / withTeacherRole', () => {
  it('matches only the teacher claim link shape', () => {
    expect(isTeacherClaimReturnTo(teacherLinkReturnTo('abc'))).toBe(true);
    expect(isTeacherClaimReturnTo(`${teacherLinkReturnTo('abc')}?utm_source=wa`)).toBe(true);
    for (const v of [null, undefined, '', '/', '/claim/teacher-link/', '/claim/teacher-link/a/b', '/claim/organiser-link/a', '/x/claim/teacher-link/a']) {
      expect(isTeacherClaimReturnTo(v)).toBe(false);
    }
  });
  it('adds Teacher in the on-screen order, never twice', () => {
    expect(withTeacherRole(['dancer'])).toEqual(['dancer', 'teacher']);
    expect(withTeacherRole(['dancer', 'organiser'])).toEqual(['dancer', 'organiser', 'teacher']);
    expect(withTeacherRole(['dancer', 'teacher'])).toEqual(['dancer', 'teacher']);
  });
});

describe('/auth sign-up from a teacher claim link', () => {
  it('switch on: step 1 shows with Dancer and Teacher ticked, and Teacher can be unticked', () => {
    mount(CLAIM);
    expect(screen.getByText('What do you do?')).toBeTruthy();
    expect(ticks()).toEqual([true, false, true, false]);
    fireEvent.click(option('Teacher'));
    expect(ticks()).toEqual([true, false, false, false]);
  });

  it('switch off: Dancer only, as before', () => {
    h.on = false;
    mount(CLAIM);
    expect(ticks()).toEqual([true, false, false, false]);
  });

  it('switch on, any other returnTo: Dancer only', () => {
    mount(`/auth?mode=signup&returnTo=${encodeURIComponent('/events')}`);
    expect(ticks()).toEqual([true, false, false, false]);
    cleanup();
    mount('/auth?mode=signup');
    expect(ticks()).toEqual([true, false, false, false]);
  });
});
