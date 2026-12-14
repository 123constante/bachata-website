// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ fetchOrganiserPages: async () => [], useSeriesRole: () => ({ role: 'owner', loading: false, myPages: [] }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
vi.mock('../../data/sessions', async (orig) => ({ ...((await orig()) as object), useVenueRooms: () => ({ data: [] }) }));
vi.mock('../../tickets/data', () => ({
  useSeriesTypes: () => ({ data: [], isSuccess: true, isError: false, refetch: () => {} }),
  useSummary: () => ({ data: { ok: true, types: [] }, isSuccess: true, isError: false, refetch: () => {} }),
}));
const inv = (n: number, name: string, forward: boolean) => ({ invite_id: `i${n}`, display_name: name, program_item_id: 'c1', added_session_id: null, forward, made_on_date: '2026-11-20', last_sent_at: null, expires_at: null, status: 'open' });
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [], listClassInvites: async () => [inv(1, 'Marco', true), inv(2, 'Zed', false)] }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' || k === 'organiserClassInvites' ? true : t[k as string]) }) };
});
import { EveryBody } from '../EveryBody';

const RULE = { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } };
const date = (id: string, d: string) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null });
const program = [{ day: { id: 'd1' }, sections: [
  { section: { id: 's1', kind: 'classes' }, items: [{ item: { id: 'c1', type: 'class', title: 'Beginners class', start_time: '20:00', end_time: '21:00', level_keys: [] }, people: [{ profile_id: 'p-ana', display_name: 'Ana', profile_type: 'teacher', role: 'teaching', level: null }] }] },
  { section: { id: 's2', kind: 'party' }, items: [{ item: { id: 'soc', type: 'party', title: 'Party night', start_time: '21:00', end_time: '02:00', level_keys: [] }, people: [] }] },
] }];
const ws = { series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', recurrence_rule: RULE, default_venue_id: null, default_description: null, default_cover_image_url: null, default_ticket_url: null }, program,
  gallery: [], musicStyles: [], organiserIds: ['org1'], endedOn: null, dates: [date('a', '2026-11-26'), date('b', '2026-12-03')] } as unknown as EventWorkspace;
const mount = () => {
  const saveNow = vi.fn(async () => ({ ok: true, error: null }));
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><EveryBody ws={ws} day="Thursday" saveNow={saveNow as never} /></MemoryRouter></QueryClientProvider>);
  return saveNow;
};
afterEach(cleanup);

describe('sessions match: the Every tab', () => {
  it('4: a stored session\'s sheet title is its type', async () => {
    mount();
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    expect(document.querySelector('.ev2-sheet-title')?.textContent).toBe('Class');
  });
  it('6b: the timeline shows only invites for every date, once', async () => {
    mount();
    await waitFor(() => expect(screen.getAllByTestId('nb-person').map((p) => p.textContent)).toContain('MMarcoInvited'));
    expect(screen.queryByText('Zed')).toBeNull();
  });
  it('7b: the sheet lists the every-date invite with Resend and Remove, and offers no new invite', async () => {
    mount();
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    const chip = await screen.findByTestId('class-invite-chip');
    expect(within(chip).getByText('Marco')).toBeTruthy();
    expect(within(chip).getByText('Resend')).toBeTruthy();
    expect(within(chip).getByText('Remove')).toBeTruthy();
    expect(screen.getAllByTestId('class-invite-chip')).toHaveLength(1);
    expect(screen.queryByText(/Invite on WhatsApp/)).toBeNull();
  });
  it('7a: after a save the saved banner says it is live for every weekday', async () => {
    const saveNow = mount();
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Beginners 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish change' }));
    await waitFor(() => expect(saveNow).toHaveBeenCalledTimes(1));
    expect((await screen.findByTestId('nc-saved')).textContent).toBe('Live now for every Thursday.');
  });
});
