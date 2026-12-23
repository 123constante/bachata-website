// @vitest-environment jsdom
/**
 * P575: Home's "N details missing" row is held back only by an "N answers left" line that is on screen (More
 * open). The onboarding "things left" banner is not drawn on Home, so it never holds the row back.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const ID = '33333333-3333-4333-8333-333333333333';
const progress = vi.hoisted(() => ({ left: 3 }));
const status = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/modules/profile/organiserPublicProfile', () => ({
  ownOrganiserEntityQueryKey: (id: string | undefined) => ['own-organiser-entity', id],
  fetchOwnOrganiserEntity: async () => ({ id: '33333333-3333-4333-8333-333333333333', name: 'Ritmo', avatar_url: null, bio: null, socials: null, city_id: null, instagram: null, website: null, organisation_category: null, founded_year: null }),
}));
// Kept so case (a) means the same thing against code that still reads the status.
vi.mock('../../onboarding/statusQuery', () => ({ onboardingStatusKey: (u: string | undefined) => ['p3-ob-status', 'all', u], fetchOnboardingStatus: () => status() }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: vi.fn() }));
vi.mock('@/modules/organiser/shared/profileProgress', () => ({ PROFILE_WIZARD_PATH: '/account/o/complete', useProfileProgress: () => ({ data: { publishReady: progress.left === 0, requiredLeft: progress.left } }) }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null, useStripe: () => ({ query: { isSuccess: true, isPending: false, data: { charges_enabled: true } } }) }));

import { DetailsRow } from '../DetailsRow';
import { R4HomeMatch } from '../R4HomeMatch';
import { R4_NO_JOBS } from '../useR4Jobs';

const page = { id: ID, slug: 'ritmo', role: 'owner', lifecycle_status: 'live' };
const night = { id: 'a', name: 'Ev a', lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: { date: '2026-12-14', status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', publicEventRef: 'a', cover: 'x' };
const choice = { loading: false, error: false, noPage: false, retry: () => {}, page, rows: [night], today: '2026-12-11', eventId: null, event: null, choose: () => {} } as never;
const wrap = (el: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>);
const home = () => wrap(<R4HomeMatch c={choice} clock="before" last={null} jobs={R4_NO_JOBS} />);
const row = () => screen.findByTestId('details-row');
const more = () => fireEvent.click(screen.getByTestId('r4-home-more'));

beforeEach(() => {
  progress.left = 3;
  status.mockResolvedValue({ complete: true, is_admin: false, person: { missing: [] }, organisers: [{ id: ID, complete: true, missing: [] }] });
});
afterEach(cleanup);

describe('details row and the other prompts', () => {
  it('(a) onboarding things left and a missing detail: the row shows', async () => {
    status.mockResolvedValue({ complete: false, is_admin: false, person: { missing: [] }, organisers: [{ id: ID, complete: false, missing: ['city', 'photo'] }] });
    wrap(<DetailsRow page={page} />);
    expect(await row()).toBeTruthy();
  });
  it('(b) answers left and More closed: the row shows', async () => {
    home();
    expect(await row()).toBeTruthy();
    expect(screen.queryByText('3 answers left')).toBeNull();
  });
  it('(c, d) More open: only "answers left"; closed again: the row is back', async () => {
    home();
    more();
    expect(screen.getByText('3 answers left')).toBeTruthy();
    expect(screen.queryByTestId('details-row')).toBeNull();
    more();
    expect(screen.queryByText('3 answers left')).toBeNull();
    expect(await row()).toBeTruthy();
  });
  it('More open with no answers left: the row stays', async () => {
    progress.left = 0;
    home();
    await row();
    more();
    expect(screen.queryByTestId('r4mh-profile-tile')).toBeNull();
    expect(screen.getByTestId('details-row')).toBeTruthy();
  });
});
