// @vitest-environment jsdom
/** AREA_PATHS routes: every area page sits behind the same AuthGuard as /account/o, and each path opens its page. */
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: React.ReactNode }) => <div data-testid="auth-guard">{children}</div> }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('../YourAreasPage', () => ({ default: () => <p>your-areas-page</p> }));
vi.mock('../../index', () => ({
  TeacherAreaPage: (p: { profilePath: string; backPath: string; backLabel: string }) => <p>{`teacher-area ${p.profilePath} ${p.backPath} ${p.backLabel}`}</p>,
  TeacherProfilePage: (p: { areaPath: string }) => <p>{`teacher-details ${p.areaPath}`}</p>,
  DjAreaPage: (p: { profilePath: string; backPath: string; backLabel: string }) => <p>{`dj-area ${p.profilePath} ${p.backPath} ${p.backLabel}`}</p>,
  DjProfilePage: (p: { areaPath: string }) => <p>{`dj-details ${p.areaPath}`}</p>,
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

afterEach(cleanup);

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
