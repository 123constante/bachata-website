// @vitest-environment jsdom
/** 15 seconds of loading = Try again; a tab tapped here replaces the loading address. */
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { ProfileLoadingCover, TimedProfileLoading } from './ProfileLoading';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const mount = (onRetry = () => {}) => {
  const router = createMemoryRouter([
    { path: '/account', element: <ProfileLoadingCover><TimedProfileLoading shape="organiser" onRetry={onRetry} /></ProfileLoadingCover> },
    { path: '*', element: <p>elsewhere</p> },
  ], { initialEntries: ['/before', '/account'] });
  render(<RouterProvider router={router} />);
  return router;
};

it('fails after 15 seconds, and Try again starts the wait over', () => {
  vi.useFakeTimers();
  const onRetry = vi.fn();
  mount(onRetry);
  act(() => { vi.advanceTimersByTime(14_900); });
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => { vi.advanceTimersByTime(200); });
  expect(screen.getByRole('alert').textContent).toContain('We could not load this');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => { vi.advanceTimersByTime(15_100); });
  expect(screen.getByRole('alert')).toBeTruthy();
});

it.each([['Home', '/account/p3'], ['Events', '/account/p3/events'], ['Tickets', '/account/p3/tickets'], ['You', '/account/p3/you']])('the %s tab opens %s, and Back skips the loading screen', async (tab, to) => {
  const router = mount();
  await act(async () => { fireEvent.click(screen.getByRole('link', { name: tab })); });
  expect(router.state.location.pathname).toBe(to);
  await act(async () => { await router.navigate(-1); });
  expect(router.state.location.pathname).toBe('/before');
});
