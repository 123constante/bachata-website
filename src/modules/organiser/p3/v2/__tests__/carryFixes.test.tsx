// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const hoisted = vi.hoisted(() => ({ on: false }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: 'London' }], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [{ id: 'a', name: 'Casa Bachata' }] }));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [], listClassInvites: async () => [] }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) });
  return { ...m, flags };
});
vi.mock('../../tickets/data', () => ({
  useSeriesTypes: () => ({ data: [], isSuccess: true, isError: false, refetch: () => {} }),
  useSummary: () => ({ data: { ok: true, types: [] }, isSuccess: true, isError: false, refetch: () => {} }),
}));
vi.mock('../../../events/eventsApi', async (orig) => ({ ...((await orig()) as object), useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [{ key: 'no_reason', label: 'No reason' }], isError: false, refetch: () => undefined }) }));
import { EveryBody } from '../EveryBody';
import { OneOffRows } from '../OneOffBody';
import { pillOf } from '../EventShell';

const every = () => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } }, default_venue_id: 'v1', default_description: null, default_cover_image_url: null, default_ticket_url: null, passes: null, default_start_date: '2026-01-01', created_at: null },
  program: [{ day: { id: 'd1' }, sections: [{ section: { id: 's1', kind: 'class' }, items: [{ item: { id: 'early', type: 'class', title: 'Salsa basics', start_time: '19:30', end_time: '21:00' } }] }] }],
  gallery: [], musicStyles: ['Bachata'], organiserIds: ['a'], endedOn: null, dates: [{ id: 'a', occurrence_date: '2026-11-26', lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null }],
}) as unknown as EventWorkspace;
const date = { id: 'a', occurrence_date: '2026-12-19', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 } as unknown as WorkspaceDate;
const oneOff = (lifecycle: string) => ({ series: { id: 's1', version: 3, format: 'one_off', name: 'Winter Social', lifecycle_status: lifecycle, slug: 'ws' }, dates: [date], organiserIds: ['a'], musicStyles: ['Bachata'] }) as unknown as EventWorkspace;
const qc = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); hoisted.on = false; });

describe('carry fixes: one-off way back, archived pill, session sheet Done', () => {
  it('paused one-off on the new page: Make it live again sends series lifecycle live', async () => {
    hoisted.on = true;
    const saveNow = vi.fn(async () => ({ ok: true, error: null }));
    qc(<OneOffRows ws={oneOff('paused')} date={date} saveNow={saveNow as never} />);
    fireEvent.click(await screen.findByText('Make it live again'));
    await waitFor(() => expect(saveNow).toHaveBeenCalledTimes(1));
    const step = (saveNow.mock.calls[0] as unknown as [{ target: string; command: unknown }[]])[0][0];
    expect(step.target).toBe('series');
    expect(JSON.stringify(step.command)).toContain('live');
  });
  it('a refused make-live shows the error on screen', async () => {
    hoisted.on = true;
    const saveNow = vi.fn(async () => ({ ok: false, error: 'Not saved. Try again.' }));
    qc(<OneOffRows ws={oneOff('ended')} date={date} saveNow={saveNow as never} />);
    fireEvent.click(await screen.findByText('Make it live again'));
    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
  });
  it('a live one-off shows no end card', () => {
    qc(<OneOffRows ws={oneOff('live')} date={date} saveNow={vi.fn() as never} />);
    expect(screen.queryByTestId('oneoff-end')).toBeNull();
  });
  it('pillOf archived is a grey Archived pill', () => {
    const p = pillOf('archived', false);
    expect(p?.word).toBe('Archived');
    expect(p?.bg).toBe(pillOf('ended', false)?.bg);
  });
  it('untouched Done sends nothing and closes the sheet', async () => {
    hoisted.on = true;
    const saveNow = vi.fn(async () => ({ ok: true, error: null }));
    qc(<EveryBody ws={every()} day="Thursday" saveNow={saveNow as never} />);
    fireEvent.click(screen.getByTestId('nn-block-0'));
    await screen.findByDisplayValue('Salsa basics');
    fireEvent.click(screen.getByText('Publish change'));
    await waitFor(() => expect(screen.queryByDisplayValue('Salsa basics')).toBeNull());
    expect(saveNow).not.toHaveBeenCalled();
  });
  it('a second Done while the save is in flight sends one command', async () => {
    hoisted.on = true;
    let release: (v: { ok: boolean; error: null }) => void = () => undefined;
    const saveNow = vi.fn(() => new Promise<{ ok: boolean; error: null }>((r) => { release = r; }));
    qc(<EveryBody ws={every()} day="Thursday" saveNow={saveNow as never} />);
    fireEvent.click(screen.getByTestId('nn-block-0'));
    fireEvent.change(await screen.findByDisplayValue('Salsa basics'), { target: { value: 'Salsa two' } });
    fireEvent.click(screen.getByText('Publish change'));
    fireEvent.click(screen.getByText('Publish change'));
    await waitFor(() => expect(saveNow).toHaveBeenCalledTimes(1));
    release({ ok: true, error: null });
    await waitFor(() => expect(screen.queryByDisplayValue('Salsa two')).toBeNull());
    expect(saveNow).toHaveBeenCalledTimes(1);
  });
});
