// @vitest-environment jsdom
/** Sign-up poster S7b: the profile box on /my-tickets. Flag OFF = today; box only for a ready list + a read, unfinished profile. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.fn();
const fetchEdit = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: (...a: unknown[]) => rpc(...a) } }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: unknown }) => children }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined }));
const auth = { user: { id: 'u1' } as { id: string } | null, authStatus: 'ready' as 'ready' | 'resolving' | 'unavailable', retryAuth: vi.fn() };
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
const more = vi.fn();
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => more(...a) }));
const h = vi.hoisted(() => ({ poster: true, viewOnly: false }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<object>()), flags: { get dancerSignupPoster() { return h.poster; }, publicTicketing: true } }));
vi.mock('@/modules/dancer-app/api/rpc', () => ({ fetchMyDancerEdit: (...a: unknown[]) => fetchEdit(...a) }));
vi.mock('@/modules/dancer-app/gate/viewOnly', () => ({ useViewOnly: () => h.viewOnly }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-11-04' }));

import MyTicketsPage from '@/modules/tickets/MyTicketsPage';

const row = {
  order_id: 'ord11111-0000-0000-0000-000000000001', event_series_id: 'ser1', event_title: 'Friday Social', occurrence_date: '2026-11-07',
  start_time: '21:00', ticket_type_name: 'Early bird', ticket_id: 't1', qr_token: 'a'.repeat(64), checked_in: false, checked_in_at: null,
};
const tickets = { data: { tickets: [row], truncated: false, total_count: 1 }, error: null };
const unfinished = { strength: { missing: ['first_name', 'photo'] } };
const finished = { first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', strength: { missing: [] } };
const musts = (...missing: string[]) => ({ data: { profile_id: 'p1', missing, values: {}, not_saved: [] }, error: null });

const mount = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter><MyTicketsPage /></MemoryRouter>
  </QueryClientProvider>,
);
const BOX = 'my-tickets-profile-box';

beforeEach(() => { h.poster = true; h.viewOnly = false; auth.user = { id: 'u1' }; auth.authStatus = 'ready'; rpc.mockResolvedValue(tickets); more.mockResolvedValue(musts()); fetchEdit.mockResolvedValue(unfinished); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('My tickets profile box', () => {
  it('unfinished profile: box under the list, inside the dancer scope', async () => {
    mount();
    const box = await screen.findByTestId(BOX);
    expect(box.getAttribute('data-profile')).toBe('dancer');
    expect(screen.getByTestId('tickets-profile-start')).toBeTruthy();
    expect(screen.getAllByTestId('my-ticket')).toHaveLength(1);
  });
  it('flag OFF: no box and the profile is never read', async () => {
    h.poster = false;
    mount();
    await screen.findAllByTestId('my-ticket');
    expect(screen.queryByTestId(BOX)).toBeNull();
    expect(fetchEdit).not.toHaveBeenCalled();
  });
  it('complete profile: page unchanged', async () => {
    fetchEdit.mockResolvedValue(finished);
    mount();
    await waitFor(() => expect(fetchEdit).toHaveBeenCalled());
    await screen.findAllByTestId('my-ticket');
    expect(screen.queryByTestId(BOX)).toBeNull();
  });
  it('basics done, musts missing: the box counts them and names the first', async () => {
    fetchEdit.mockResolvedValue(finished);
    more.mockResolvedValue(musts('nationality', 'start_year', 'partner'));
    mount();
    expect((await screen.findByTestId(BOX)).textContent).toBe('2 things leftWhen did you start dancing?Start');
  });
  it('photo and one must missing: the box, photo first; the photo alone keeps its card', async () => {
    fetchEdit.mockResolvedValue({ ...finished, avatar_url: null, strength: { missing: ['photo'] } });
    more.mockResolvedValue(musts('photo', 'partner'));
    mount();
    expect((await screen.findByTestId(BOX)).textContent).toBe('2 things leftShow us your faceStart');
    cleanup();
    more.mockResolvedValue(musts('photo'));
    mount();
    expect(await screen.findByTestId('photo-nudge-add')).toBeTruthy();
    expect(screen.queryByTestId('tickets-profile-box')).toBeNull();
  });
  it.each([['fails', () => Promise.resolve({ data: null, error: { message: 'boom' } })], ['is slow', () => new Promise(() => undefined)]])('the read of what is left %s: tickets show, no box', async (_n, answer) => {
    more.mockImplementation(answer);
    mount();
    await screen.findAllByTestId('my-ticket');
    await waitFor(() => expect(more).toHaveBeenCalled());
    expect(screen.queryByTestId(BOX)).toBeNull();
  });
  it('profile read fails: tickets show, no box, no error', async () => {
    fetchEdit.mockRejectedValue(new Error('offline'));
    mount();
    await screen.findAllByTestId('my-ticket');
    await waitFor(() => expect(fetchEdit).toHaveBeenCalled());
    expect(screen.queryByTestId(BOX)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('profile read slow: tickets show, no box', async () => {
    fetchEdit.mockReturnValue(new Promise(() => undefined));
    mount();
    await screen.findAllByTestId('my-ticket');
    expect(screen.queryByTestId(BOX)).toBeNull();
  });
  it('signed out: no box, no profile read', async () => {
    auth.user = null;
    mount();
    await screen.findByTestId('my-tickets-state');
    expect(screen.queryByTestId(BOX)).toBeNull();
    expect(fetchEdit).not.toHaveBeenCalled();
  });
  it('view-only: no box', async () => {
    h.viewOnly = true;
    mount();
    await screen.findAllByTestId('my-ticket');
    expect(screen.queryByTestId(BOX)).toBeNull();
  });
  it('list read fails: error state, no box', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    mount();
    await screen.findByTestId('my-tickets-state');
    expect(screen.queryByTestId(BOX)).toBeNull();
  });
});
