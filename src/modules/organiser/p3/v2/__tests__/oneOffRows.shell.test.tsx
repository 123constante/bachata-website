// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ on: false }));
vi.mock('../../../shared/runCommands', async (orig) => ({ ...((await orig()) as object), eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-19', version: 1, editable: true, notEditableReason: null, sessions: [], sessionPeople: [] }),
}));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [{ id: 'org1', name: 'Casa Bachata' }] }));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({ ...((await orig()) as object), useGoLiveCheck: () => ({ data: { ready: true, eventMissing: [] }, isError: false }) }));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [] }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', async (orig) => ({ ...((await orig()) as object), useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) });
  return { ...m, flags };
});
import { EditorV2 } from '../EditorV2';
import { OneOffRows } from '../OneOffBody';

const date = { id: 'a', occurrence_date: '2026-12-19', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 };
const ws = (format: string) => ({ series: { id: 's1', version: 3, format, name: 'Winter Social', lifecycle_status: 'live', slug: 'ws' }, dates: [date], organiserIds: ['org1'], musicStyles: ['Bachata', 'Sensual'] }) as unknown as EventWorkspace;
const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/e']}>{ui}</MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); hoisted.on = false; });

const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('one-off rows (flag on)', () => {
  it('four rows in order with values, between the hub and the cancel line; pause link last', async () => {
    hoisted.on = true;
    wrap(<EditorV2 ws={ws('one_off')} />);
    const facts = await screen.findByTestId('nb-facts');
    const rows = [...facts.querySelectorAll('.nb-fact')];
    expect(rows.map((r) => r.querySelector('.nb-fact-l')?.textContent)).toEqual(['Name', 'Date', 'Music', 'Organisers']);
    await waitFor(() => expect(rows[3].querySelector('.nb-fact-v')?.textContent).toBe('Casa Bachata'));
    expect(rows.map((r) => r.querySelector('.nb-fact-v')?.textContent)).toEqual(['Winter Social', 'Saturday 19 December', 'Bachata, Sensual', 'Casa Bachata']);
    expect(before(screen.getByTestId('nb-chips'), facts)).toBe(true);
    expect(before(facts, screen.getByTestId('nb-quiet'))).toBe(true);
    const cancel = screen.getByTestId('cancel-area');
    expect(before(facts, cancel)).toBe(true);
    const link = await screen.findByTestId('evs-link');
    expect(link.textContent).toBe('Pause or end it');
    expect(before(cancel, link)).toBe(true);
  });
  it('a failed name save leaves the sheet open with the typed text', async () => {
    const saveNow = vi.fn().mockResolvedValue({ ok: false, error: 'Not saved. Try again.' });
    wrap(<OneOffRows ws={ws('one_off')} date={date as never} saveNow={saveNow} />);
    fireEvent.click(screen.getByTestId('nb-fact-name'));
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'New name' } });
    fireEvent.click(screen.getByTestId('name-done'));
    await waitFor(() => expect(saveNow).toHaveBeenCalled());
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('New name');
    expect(screen.getByTestId('name-done')).toBeTruthy();
  });
  it('weekly night: no rows, no pause link', async () => {
    hoisted.on = true;
    wrap(<EditorV2 ws={ws('recurring')} />);
    await screen.findByTestId('night-body');
    expect(screen.queryByTestId('nb-facts')).toBeNull();
    expect(screen.queryByTestId('evs-link')).toBeNull();
  });
  it('flag off: no rows', () => {
    wrap(<EditorV2 ws={ws('one_off')} />);
    expect(screen.queryByTestId('nb-facts')).toBeNull();
  });
});
