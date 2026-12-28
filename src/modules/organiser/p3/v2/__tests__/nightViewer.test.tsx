// @vitest-environment jsdom
// The night screen reads its date as 'admin' for an admin and 'organiser' for a member: the server refuses the wrong one (viewer_role_mismatch).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ admin: false, pending: false, rpc: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, authStatus: 'ready' }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: h.pending }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => { h.rpc(...a); return new Promise(() => undefined); }, from: () => ({ select: () => ({ in: () => new Promise(() => undefined), eq: () => new Promise(() => undefined) }) }) } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('../../data/sessions', async (orig) => ({ ...((await orig()) as object), useVenueRooms: () => ({ data: [] }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
import { NightBody } from '../NightBody';

const date = { id: 'a', occurrence_date: '2026-12-04', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 };
const item = (id: string, title: string, s: string, e: string, lv: string) => ({ item: { id, type: 'class', title, start_time: s, end_time: e, level_keys: [lv] } });
const program = [{ day: { id: 'd1' }, sections: [{ section: { id: 'c1', kind: 'classes' }, items: [item('i1', 'Beginners class', '20:00:00', '21:00:00', 'beginner'), item('i2', 'Improvers class', '21:00:00', '22:00:00', 'improver')] }] }];
const ws = { series: { id: 's1', format: 'recurring', name: 'Fridays', lifecycle_status: 'live', slug: 'fridays', default_venue_id: 'v1' }, dates: [date], program } as unknown as EventWorkspace;
const stored = (id: string, title: string, start: string, end: string, extra: object = {}) => ({ series_item_id: id, type: 'class', title, start_time: start, end_time: end, level_keys: [id === 'i1' ? 'beginner' : 'improver'], removed: false, ...extra });
const mount = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><NightBody ws={ws} date={date as never} onSave={vi.fn() as never} onBack={vi.fn()} onCancelNight={vi.fn()} onBringBack={vi.fn()} /></MemoryRouter></QueryClientProvider>);
const viewers = () => h.rpc.mock.calls.filter((c) => c[0] === 'event_view_p5').map((c) => (c[1] as { p_viewer: unknown }).p_viewer);
beforeEach(() => { h.rpc.mockReset(); h.pending = false; });
afterEach(cleanup);

it.each([[true, 'admin'], [false, 'organiser']])('admin %s reads as %s', async (admin, role) => {
  h.admin = admin;
  mount();
  await waitFor(() => expect(viewers()).toEqual([{ role }]));
});
it('nothing is read until the admin answer is in', async () => {
  h.admin = false; h.pending = true;
  mount();
  await new Promise((r) => { setTimeout(r, 20); });
  expect(viewers()).toEqual([]);
});
