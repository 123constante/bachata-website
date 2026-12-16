// @vitest-environment jsdom
/** No site nav during teacher setup and /finish-profile (brief #3424). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  completion: { status: 'complete' } as Record<string, unknown>,
  poster: false,
}));

vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: null }),
}));
vi.mock('@/lib/featureFlags', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/featureFlags')>();
  return { ...mod, flags: new Proxy(mod.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? h.poster : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useProfileCompletion', () => ({ useProfileCompletion: () => h.completion }));
vi.mock('@/components/GlobalHeader', () => ({ GlobalHeader: () => <header data-testid="site-header" /> }));
vi.mock('@/components/BottomNav', () => ({ BottomNav: () => <nav data-testid="site-bottom-nav" /> }));
vi.mock('@/components/layout/GlobalFooter', () => ({ GlobalFooter: () => <footer data-testid="site-footer" /> }));
vi.mock('@/components/GlobalBackground', () => ({ GlobalBackground: () => null }));
vi.mock('@/components/layout/FocusHeader', () => ({ default: () => <div data-testid="focus-header" /> }));
vi.mock('@/components/profile/ProfileCompletionChrome', () => ({ default: () => null }));
vi.mock('@/modules/areas/teacherProfileCheck/ensureMyTeachingRole', () => ({ ensureMyTeachingRole: vi.fn() }));

import { AppChrome } from '@/components/AppChrome';
import { TeacherAreaWithCheck } from '@/modules/areas/teacherProfileCheck/TeacherProfileCheck';
import { isFinishProfilePath, isSignupFocusPath } from '@/lib/focusMode';

afterEach(() => {
  cleanup();
  h.completion = { status: 'complete' };
  h.poster = false;
});

const qc = new QueryClient();
const page = (path: string) => (
  <QueryClientProvider client={qc}>
    <MemoryRouter initialEntries={[path]}>
      <AppChrome>
        <TeacherAreaWithCheck><div data-testid="area" /></TeacherAreaWithCheck>
      </AppChrome>
    </MemoryRouter>
  </QueryClientProvider>
);

const expectFocus = async () => {
  expect(await screen.findByTestId('focus-header')).toBeTruthy();
  expect(screen.queryByTestId('site-header')).toBeNull();
  expect(screen.queryByTestId('site-bottom-nav')).toBeNull();
  expect(screen.queryByTestId('site-footer')).toBeNull();
};
const expectSite = () => {
  expect(screen.getByTestId('site-header')).toBeTruthy();
  expect(screen.getByTestId('site-footer')).toBeTruthy();
  expect(screen.queryByTestId('focus-header')).toBeNull();
};

describe('isFinishProfilePath', () => {
  it.each(['/finish-profile', '/finish-profile/', '/Finish-Profile', '/FINISH-PROFILE/'])('%s is a setup path', (p) => {
    expect(isFinishProfilePath(p)).toBe(true);
  });
  it.each(['/finish-profile/x', '/finish-profiles', '/', '/app/welcome'])('%s is not', (p) => {
    expect(isFinishProfilePath(p)).toBe(false);
  });
  it('does not change isSignupFocusPath', () => {
    expect(isSignupFocusPath('/finish-profile', '', false)).toBe(false);
  });
});

describe('site chrome during setup', () => {
  it('/finish-profile has the focus bar only', async () => {
    h.completion = { status: 'loading' };
    render(page('/finish-profile'));
    await expectFocus();
  });

  it.each([
    ['no_profile', { status: 'no_profile' }],
    ['incomplete', { status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' }],
  ])('teacher check %s has the focus bar only', async (_n, c) => {
    h.completion = c;
    render(page('/teacher'));
    await expectFocus();
  });

  it('loading and complete teacher keep the site chrome', () => {
    h.completion = { status: 'loading' };
    const { unmount } = render(page('/teacher'));
    expectSite();
    unmount();
    h.completion = { status: 'complete' };
    render(page('/teacher'));
    expectSite();
    expect(screen.getByTestId('area')).toBeTruthy();
  });

  it('chrome comes back on unmount of the setup screen', async () => {
    h.completion = { status: 'no_profile' };
    const view = render(page('/teacher'));
    await expectFocus();
    view.unmount();
    h.completion = { status: 'complete' };
    render(page('/teacher'));
    expectSite();
  });

  it('chrome comes back when the status turns complete after a save', async () => {
    h.completion = { status: 'no_profile' };
    const view = render(page('/teacher'));
    await expectFocus();
    h.completion = { status: 'complete' };
    await act(async () => { view.rerender(page('/teacher')); });
    expectSite();
  });

  it('poster flag on still shows the focus bar', async () => {
    h.poster = true;
    h.completion = { status: 'no_profile' };
    const { container } = render(page('/teacher'));
    await expectFocus();
    expect(container.querySelectorAll('[aria-hidden="true"].h-\\[var\\(--app-header-h\\,60px\\)\\]').length).toBe(1);
  });
});
