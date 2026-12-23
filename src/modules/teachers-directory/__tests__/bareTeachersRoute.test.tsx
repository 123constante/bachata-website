// @vitest-environment jsdom
/**
 * P634: with VITE_ENABLE_PEOPLE_SSR on, app/routes/list.teachers.tsx serves bare
 * /teachers and rendered <Teachers /> with no :slug, so every visitor read "No
 * teachers listed in that city yet". It must redirect to the city page instead.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, useParams } from 'react-router';
import { renderToString } from 'react-dom/server';
import TeachersListRoute from '../../../../app/routes/list.teachers';
import { CityProvider } from '@/contexts/CityContext';

const { slugsSeen } = vi.hoisted(() => ({ slugsSeen: [] as (string | undefined)[] }));

vi.mock('@/pages/Teachers', () => ({
  default: () => {
    const { slug } = useParams();
    slugsSeen.push(slug);
    return <p>city page {slug}</p>;
  },
}));
vi.mock('@/lib/cityValidity', () => ({ isRealCitySlug: async () => true }));
vi.mock('../../../../app/lib/peopleListRows.trade', () => ({ loadTeacherRows: async () => [], loadOtherCityTeacherRows: async () => [] }));

const loader = () => ({ rows: [{ name: 'Server Row', href: '/teachers/1' }], otherRows: [] });

function visit() {
  const element = <CityProvider><TeachersListRoute /></CityProvider>;
  const router = createMemoryRouter(
    [
      { path: '/before', element: <p>page before</p> },
      { path: '/teachers', loader, element, hydrateFallbackElement: <p /> },
      { path: '/city/:slug/teachers', loader, element, hydrateFallbackElement: <p /> },
    ],
    { initialEntries: ['/before', '/teachers'], initialIndex: 1 },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  slugsSeen.length = 0;
});

describe('bare /teachers on the server-rendered route', () => {
  it.each([
    ['no saved city (signed out)', null, 'london-gb'],
    ['a saved city', 'manchester-gb', 'manchester-gb'],
  ])('%s goes to its city page and Back leaves it', async (_name, saved, expected) => {
    if (saved) localStorage.setItem('activeCitySlug', saved);
    const { router } = visit();
    await screen.findByText(`city page ${expected}`);
    expect(router.state.location.pathname).toBe(`/city/${expected}/teachers`);
    // The directory page, and so its fallback note, never renders without a slug.
    expect(slugsSeen).not.toContain(undefined);
    await act(() => router.navigate(-1));
    expect(await screen.findByText('page before')).toBeTruthy();
  });

  it('server render keeps the plain list and does not redirect', async () => {
    const router = createMemoryRouter([{ id: 't', path: '/teachers', loader, element: <CityProvider><TeachersListRoute /></CityProvider> }], {
      initialEntries: ['/teachers'],
      hydrationData: { loaderData: { t: loader() } },
    });
    const html = renderToString(<RouterProvider router={router} />);
    expect(html).toContain('Server Row');
    expect(slugsSeen).toEqual([]);
  });
});
