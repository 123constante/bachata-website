// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const fl = vi.hoisted(() => ({ organiserLookNight: false, organiserTicketing: false, organiserCancelRefund: false, refLinks: true }));
vi.mock('@/lib/featureFlags', () => ({ flags: fl }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
const hq = vi.hoisted(() => ({ v: {} as Record<string, unknown>, codePage: vi.fn() }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => hq.v, useP3ShareCode: (id?: string) => { hq.codePage(id); return { data: undefined }; } }));
vi.mock('../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown, place: string | null) => unknown }) => children({ series: { id: 's2', name: 'Sunday Social', version: 1 }, dates: [] }, null) }));
vi.mock('../../data/eventPage', () => ({ eventPageOf: () => ({ status: { key: 'live' } }), cancelPlan: () => null }));
vi.mock('../../data/dates', () => ({ repeatShapeOf: () => ({ from: 'once' }) }));
vi.mock('../../model/repeat', () => ({ repeatWords: () => null }));
vi.mock('../../../shared/runCommands', () => ({ useSendOnce: () => vi.fn() }));
vi.mock('../../screens/Toast', () => ({ useToast: () => ({ show: vi.fn(), node: null }) }));
vi.mock('../../screens/P3Going', () => ({ P3NightGoing: () => null }));
vi.mock('../R4GuestList', () => ({ R4GuestList: () => null, useGuestListLine: () => null }));
vi.mock('../../events/raffle/RaffleParts', () => ({ RaffleRow: () => null }));
vi.mock('../../onboarding/keptDraft', () => ({ KEPT_BACK_STATE: {}, cameBackForKept: () => false, dropKept: vi.fn(), keptDraft: () => null }));
import { EventChoiceProvider } from '../EventChoice';
import { R4Night } from '../R4Night';

const series = (id: string, name: string, date: string) => ({
  id, name, slug: id, format: 'social', category: 'social', lifecycle_status: 'live', default_local_start_time: '20:00', default_cover_image_url: null,
  created_at: '2026-12-01T10:00:00Z', default_venue_name: 'The Studio', upcoming_count: 1, cancelled_upcoming_count: 0, latest_decision: null,
  next_dates: [{ occurrence_id: `${id}-d`, occurrence_date: date, lifecycle_status: 'scheduled', materialised_start_utc: `${date}T20:00:00`, has_own_changes: false }],
});
const page = (id: string, name: string, s: unknown) => ({ id, name, role: 'owner', series: [s] });
const one = page('a', 'Aaa', series('s2', 'Sunday Social', '2026-12-13'));
const two = [page('a', 'Aaa', series('s1', 'Friday Social', '2026-12-11')), page('b', 'Bbb', series('s2', 'Sunday Social', '2026-12-13'))];

const show = () => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter><EventChoiceProvider><R4Night /></EventChoiceProvider></MemoryRouter></QueryClientProvider>,
);
afterEach(() => { cleanup(); fl.organiserLookNight = false; hq.codePage.mockClear(); });

describe.each([['old look', false], ['Timeline look', true]])('night screen opened by link: %s', (_n, look) => {
  // The first page by name is the selected one, so with two pages the event is on the other.
  it.each([['one page', [one], 'a'], ['two pages, event on the unselected one', two, 'b']])('%s: shows its date, can share', (_c, organisers, own) => {
    fl.organiserLookNight = look;
    hq.v = { data: { today: '2026-12-10', organisers }, isPending: false, isError: false, refetch: () => undefined };
    show();
    expect(screen.getByTestId('r4-night').textContent).toContain('13 December');
    expect((screen.getByTestId(look ? 'r4-night-primary' : 'r4-night-share') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByTestId('r4-night-share-why')).toBeNull();
    expect(hq.codePage).toHaveBeenLastCalledWith(own);
  });
  it('home still loading: never "once it is live"', () => {
    fl.organiserLookNight = look;
    hq.v = { data: undefined, isPending: true, isError: false, refetch: () => undefined };
    show();
    expect(screen.getByTestId('r4-night').textContent).not.toContain('once it is live');
    expect(screen.getByTestId('r4-night-share-why').textContent).toContain('Still loading');
  });
});
