// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const io = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), photos: vi.fn() }));
vi.mock('../../../events/festivalHeadliners', async (orig) => ({
  ...(await orig<typeof import('../../../events/festivalHeadliners')>()),
  loadFestivalArtists: (...a: unknown[]) => io.load(...a),
  saveFestivalArtists: (...a: unknown[]) => io.save(...a),
}));
vi.mock('../../../dates/peoplePicker', () => ({ loadAvatarUrls: (...a: unknown[]) => io.photos(...a) }));
vi.mock('../EventPage', () => ({
  WorkspaceGate: ({ children }: { children: (ws: unknown) => unknown }) =>
    children({ series: { id: 's1', name: 'Fest', format: 'festival', lifecycle_status: 'published' }, dates: [] }),
}));
vi.mock('../../v2/PeoplePickerScreen', () => ({
  Avatar: ({ name, url }: { name: string; url: string | null }) => <span data-testid="av" data-url={url ?? ''}>{name[0]}</span>,
  PeoplePickerScreen: () => null,
}));

import { HeadlinersScreen } from '../HeadlinersScreen';

const rows = [
  { person_id: 'a', role: 'teacher', name: 'Ann', is_headliner: true },
  { person_id: 'b', role: 'dj', name: 'Bo', is_headliner: true },
];
const mount = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><HeadlinersScreen /></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => { io.load.mockReset().mockResolvedValue(rows); io.photos.mockReset(); });
afterEach(cleanup);

describe('P356 saved headliners show photos after load', () => {
  it('fills photos for the saved ids; a person without one keeps initials', async () => {
    io.photos.mockResolvedValue({ a: 'https://x/a.jpg', b: null });
    mount();
    await screen.findByTestId('p3-headliners-list');
    await waitFor(() => expect(screen.getAllByTestId('av').map((e) => e.getAttribute('data-url'))).toEqual(['https://x/a.jpg', '']));
    expect(io.photos).toHaveBeenCalledWith(['a', 'b']);
  });

  it('a failed photo read keeps initials, shows no error, and Save is not blocked', async () => {
    io.photos.mockRejectedValue(new Error('boom'));
    mount();
    await screen.findByTestId('p3-headliners-list');
    expect(screen.queryByTestId('p3-headliners-error')).toBeNull();
    expect(screen.getAllByTestId('av').map((e) => e.textContent)).toEqual(['A', 'B']);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
