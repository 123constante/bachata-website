// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ people: [] as unknown[], invites: [] as unknown[],  missing: [] as { code: string; section: string }[], on: false, sessions: [] as unknown[], detail: null as unknown, fail: false }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => (hoisted.fail ? Promise.reject(new Error('net')) : hoisted.detail ? Promise.resolve(hoisted.detail) : new Promise(() => undefined)),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-04', version: 1, editable: true, notEditableReason: null, sessions: hoisted.sessions, sessionPeople: hoisted.people }),
}));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({
  ...((await orig()) as object),
  useGoLiveCheck: () => ({ data: { ready: false, eventMissing: hoisted.missing }, isError: false }),
}));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [{ profile_id: 'p3', link_sent_at: null }], listClassInvites: async () => hoisted.invites }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) });
  return { ...m, flags };
});
import { NightBody } from '../NightBody';

const date = { id: 'a', occurrence_date: '2026-12-04', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 };
const w = { series: { id: 's1', format: 'recurring', name: 'Fridays', lifecycle_status: 'live', slug: 'fridays' }, dates: [date] } as unknown as EventWorkspace;
const cls = [{ id: 'x1', series_item_id: 'i1', type: 'class', title: 'Beginners class', start_time: '20:00:00', end_time: '21:00:00', level_keys: ['beginner'] }];
const person = (id: string, n: string) => ({ profile_id: id, display_name: n, role: 'teaching' });
const body = (onSave: unknown) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>
    <NightBody ws={w} date={date as never} onSave={onSave as never} onBack={vi.fn()} onCancelNight={vi.fn()} onBringBack={vi.fn()}><i data-testid="hub-stub" /></NightBody>
  </MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); hoisted.on = false; hoisted.sessions = []; hoisted.people = []; hoisted.invites = []; hoisted.fail = false; hoisted.detail = null; });

describe('night body (flag on)', () => {
  it('teacher tags: Invited, Expired, Not claimed', async () => {
    hoisted.sessions = cls;
    hoisted.people = [{ series_item_id: 'i1', people: [person('p1', 'Ana'), person('p2', 'Ben'), person('p3', 'Cy')] }];
    hoisted.invites = [
      { invite_id: 'v1', display_name: 'Ana', program_item_id: 'i1', added_session_id: null, status: 'open' },
      { invite_id: 'v2', display_name: 'Ben', program_item_id: 'i1', added_session_id: null, status: 'expired' },
    ];
    body(vi.fn());
    await waitFor(() => expect(screen.getAllByTestId('nb-tag').map((t) => t.textContent)).toEqual(['Invited', 'Expired', 'Not claimed']));
    // inside the white pill
    expect(screen.getAllByTestId('nb-tag')[0].parentElement?.className).toBe('nb-pill');
  });
  it('order: add, chips, hub, quiet lines, cancel line', async () => {
    body(vi.fn());
    const cancel = await screen.findByTestId('cancel-open');
    expect(cancel.textContent).toBe('Cancel Fri 4 Dec');
    const order = ['nb-add', 'nb-chips', 'hub-stub', 'nb-quiet', 'cancel-open'].map((id) => screen.getByTestId(id));
    order.slice(1).forEach((el, i) => expect(order[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
  });
  it('a second Done while the save is in flight sends one write', async () => {
    hoisted.sessions = cls;
    let release: (v: { ok: boolean; error: null }) => void = () => undefined;
    const onSave = vi.fn(() => new Promise((r) => { release = r as never; }));
    body(onSave);
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'New title' } });
    fireEvent.click(screen.getByText('Done'));
    fireEvent.click(screen.getByText('Done'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    release({ ok: true, error: null });
    await waitFor(() => expect(screen.queryByLabelText('Title')).toBeNull());
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe('night body before the date is read (B78)', () => {
  const chips = ['nb-chip-venue', 'nb-chip-flyer', 'nb-chip-about', 'nb-price'];
  it.each([['loading', false], ['failed', true]] as const)('%s: no sheet opens and nothing is saved', async (_n, fail) => {
    hoisted.fail = fail;
    const onSave = vi.fn();
    body(onSave);
    await screen.findByTestId('cancel-open');
    if (fail) await screen.findByTestId('nb-load-fail');
    else expect(screen.queryByTestId('nb-load-fail')).toBeNull();
    for (const id of chips) {
      fireEvent.click(screen.getByTestId(id));
      expect(screen.queryByRole('dialog')).toBeNull();
    }
    expect(onSave).not.toHaveBeenCalled();
  });
});
