// @vitest-environment jsdom
/**
 * Sign-up poster S8: Home load-error screen. Flag ON = poster screen, retry is the
 * query refetch; flag OFF = today's screen exactly; no_profile is untouched.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  poster: false,
  query: { isLoading: false, error: null as unknown, data: undefined as unknown, refetch: vi.fn() },
}));

vi.mock('@/lib/featureFlags', async (orig) => {
  const mod = await orig<typeof import('@/lib/featureFlags')>();
  return { ...mod, flags: new Proxy(mod.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? h.poster : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../src/modules/dancer-app/api/useMyDancerEdit', () => ({ useMyDancerEdit: () => h.query }));
vi.mock('../../src/modules/dancer-app/analytics/events', () => ({ trackDancerEvent: () => false }));
vi.mock('../../src/modules/dancer-app/screens/home/claimCard', () => ({ ClaimCard: () => <div data-testid="claim" /> }));
vi.mock('../../src/modules/dancer-app/screens/options/NoProfileWayOut', () => ({ default: () => <div data-testid="way-out" /> }));

import HomeScreen from '../../src/modules/dancer-app/screens/home/HomeScreen';
import { DancerApiError } from '../../src/modules/dancer-app/api/errors';

const view = () => render(<MemoryRouter><HomeScreen /></MemoryRouter>);

beforeEach(() => {
  h.query.refetch = vi.fn();
  h.query.isLoading = false;
  h.query.data = undefined;
  h.query.error = new Error('boom');
});
afterEach(cleanup);

describe('Home load error, poster look', () => {
  it('flag ON: poster screen with the spec text; retry calls refetch', () => {
    h.poster = true;
    view();
    expect(screen.getByTestId('home-error-poster')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Home' })).toBeTruthy();
    expect(screen.getByText('We could not load your Home.')).toBeTruthy();
    expect(screen.getByText('Check your connection and try again.')).toBeTruthy();
    expect(screen.queryByText('boom')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(h.query.refetch).toHaveBeenCalledTimes(1);
  });

  it('flag OFF: today\u2019s screen exactly (message + link-style retry, no poster)', () => {
    h.poster = false;
    view();
    expect(screen.queryByTestId('home-error-poster')).toBeNull();
    expect(screen.getByTestId('home-message').textContent).toContain('boom');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(h.query.refetch).toHaveBeenCalledTimes(1);
  });

  it('no_profile is unchanged with the flag ON', () => {
    h.poster = true;
    h.query.error = new DancerApiError('no_profile', 'none');
    view();
    expect(screen.queryByTestId('home-error-poster')).toBeNull();
    expect(screen.getByTestId('claim')).toBeTruthy();
    expect(screen.getByTestId('way-out')).toBeTruthy();
  });
});
