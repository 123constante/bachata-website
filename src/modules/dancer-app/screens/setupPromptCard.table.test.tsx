// @vitest-environment jsdom
/** P491 W4a: per screen x error code. no_profile shows the setup card with the right href; others are unchanged. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { DancerApiError } from '../api/errors';

const h = vi.hoisted(() => ({ error: null as unknown }));
vi.mock('../api/useMyDancerEdit', () => ({
  useMyDancerEdit: () => ({ isPending: false, isLoading: false, isError: true, error: h.error, data: undefined, refetch: () => undefined }),
}));
vi.mock('../api/useMyNumbers', () => ({ useMyNumbers: () => ({ data: undefined }) }));
vi.mock('./options/NoProfileWayOut', () => ({ default: () => <div data-testid="no-profile-way-out">way out</div> }));

import MeScreen from './me/MeScreen';
import OptionsScreen from './options/OptionsScreen';
import PageScreen from './page/PageScreen';

const SCREENS = [
  { name: 'me', path: '/app/me', C: MeScreen, wayOut: false },
  { name: 'options', path: '/app/options', C: OptionsScreen, wayOut: true },
  { name: 'page', path: '/app/page', C: PageScreen, wayOut: true },
] as const;

const mount = (path: string, C: () => JSX.Element) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}><C /></MemoryRouter>
  </QueryClientProvider>,
);

afterEach(() => { cleanup(); h.error = null; });

describe.each(SCREENS)('$name screen', ({ path, C, wayOut }) => {
  it('no_profile: setup card with a link back to this screen, still a way out', () => {
    h.error = new DancerApiError('no_profile', 'no profile');
    mount(path, C as never);
    expect(screen.getByText('Get your dancer card')).toBeTruthy();
    expect(screen.getByTestId('setup-prompt-go').getAttribute('href')).toBe(`/finish-profile?returnTo=${encodeURIComponent(path)}`);
    expect(screen.queryByText(/message us on whatsapp/i)).toBeNull();
    if (wayOut) expect(screen.getByTestId('no-profile-way-out')).toBeTruthy();
    else expect(screen.getByText(/back to the bachata calendar website/i)).toBeTruthy();
  });
  it('profile_mismatch: Message us, no setup card', () => {
    h.error = new DancerApiError('profile_mismatch', 'mismatch');
    mount(path, C as never);
    expect(screen.queryByTestId('setup-prompt-card')).toBeNull();
    expect(screen.getByText(/message us on whatsapp/i)).toBeTruthy();
  });
  it('other errors: no setup card', () => {
    h.error = new DancerApiError('unknown', 'down');
    mount(path, C as never);
    expect(screen.queryByTestId('setup-prompt-card')).toBeNull();
  });
});
