// @vitest-environment jsdom
/** AREA_PATHS routes: every area page sits behind the same AuthGuard as /account/o, and each path opens its page. */
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

// true = the page's code is still on its way (a lazy chunk that has not arrived).
const h = vi.hoisted(() => ({ slow: false, never: new Promise<void>(() => {}) }));
const late = (text: string) => { if (h.slow) throw h.never; return <p>{text}</p>; };
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: React.ReactNode }) => <div data-testid="auth-guard">{children}</div> }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('../YourAreasPage', () => ({ default: () => late('your-areas-page') }));
vi.mock('../../index', () => ({
  TeacherAreaPage: (p: { profilePath: string; backPath: string; backLabel: string }) => late(`teacher-area ${p.profilePath} ${p.backPath} ${p.backLabel}`),
  TeacherProfilePage: (p: { areaPath: string }) => late(`teacher-details ${p.areaPath}`),
  DjAreaPage: (p: { profilePath: string; backPath: string; backLabel: string }) => late(`dj-area ${p.profilePath} ${p.backPath} ${p.backLabel}`),
  DjProfilePage: (p: { areaPath: string }) => late(`dj-details ${p.areaPath}`),
}));

// The check itself has its own tests; here only that the teacher area, and no other, sits inside it.
vi.mock('../../teacherProfileCheck/TeacherProfileCheck', () => ({
  TeacherAreaWithCheck: ({ children }: { children: React.ReactNode }) => <div data-testid="teacher-check-wrap">{children}</div>,
}));

vi.mock('@/modules/teacher-way-in/LessonsPage', () => ({ default: () => <p>lessons-page</p> }));
vi.mock('@/modules/teacher-way-in/JourneyFirst', () => ({
  JourneyFirst: ({ children }: { children: React.ReactNode }) => <div data-testid="journey-first">{children}</div>,
}));

import { flags } from '@/lib/featureFlags';
import AreaRoutes from '../AreaRoutes';

afterEach(() => { cleanup(); h.slow = false; vi.useRealTimers(); vi.unstubAllGlobals(); });

function at(url: string) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/account/areas" element={<AreaRoutes area="areas" />} />
        <Route path="/account/t/*" element={<AreaRoutes area="teacher" />} />
        <Route path="/account/dj/*" element={<AreaRoutes area="dj" />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AreaRoutes', () => {
  it.each([
    ['/account/areas', 'your-areas-page'],
    ['/account/t', 'teacher-area /account/t/details /account/areas Your areas'],
    ['/account/t/details', 'teacher-details /account/t'],
    ['/account/dj', 'dj-area /account/dj/details /account/areas Your areas'],
    ['/account/dj/details', 'dj-details /account/dj'],
  ])('%s', async (url, text) => {
    at(url);
    const guard = screen.getByTestId('auth-guard');
    expect((await screen.findByText(text)).closest('[data-testid="auth-guard"]')).toBe(guard);
    expect(screen.queryByTestId('teacher-check-wrap') !== null).toBe(url.startsWith('/account/t'));
    // The compulsory questions come before the teacher area and the check, never before another area.
    expect(screen.queryByTestId('journey-first') !== null).toBe(url.startsWith('/account/t'));
  });
  it.each([
    ['/account/t', 'teacher'], ['/account/t/details', 'teacher'], ['/account/dj', 'dj'], ['/account/dj/details', 'dj'],
  ])('%s: the code is slow: pale loading, then Try again loads the page again', (url, role) => {
    vi.useFakeTimers();
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    h.slow = true;
    at(url);
    const wait = screen.getByTestId('role-area-wait');
    expect([wait.dataset.look, wait.dataset.role]).toEqual(['pale', role]);
    expect(screen.queryByRole('button')).toBeNull();
    act(() => { vi.advanceTimersByTime(9000); });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it('Your areas keeps its own waiting screen', () => {
    h.slow = true;
    at('/account/areas');
    expect(screen.queryByTestId('role-area-wait')).toBeNull();
    expect(screen.getByTestId('auth-guard').querySelector('.org-theme[aria-busy="true"]')).toBeTruthy();
  });
  it('the private lessons picker has an address only with the switch on', async () => {
    const set = (on: boolean) => { (flags as unknown as Record<string, boolean>).teacherDancer = on; };
    onTestFinished(() => set(false));
    set(true);
    at('/account/t/lessons');
    expect((await screen.findByText('lessons-page')).closest('[data-testid="journey-first"]')).toBeTruthy();
    cleanup();
    set(false);
    at('/account/t/lessons');
    expect(screen.queryByText('lessons-page')).toBeNull();
  });
});
