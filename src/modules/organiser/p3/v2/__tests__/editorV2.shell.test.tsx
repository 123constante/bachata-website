// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { EventWorkspace } from '../../../events/eventModel';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
}));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
import { EditorV2 } from '../EditorV2';
import { V2Sheet } from '../V2Sheet';
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));

vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));

const date = (id: string, d: string, extra: Record<string, unknown> = {}) => ({
  id, occurrence_date: d, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...extra,
});
const ws = (format: string, dates: unknown[]) => ({ series: { id: 's1', format, name: 'Thursdays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', weekdays: [4], end: { kind: 'none' } } }, dates }) as unknown as EventWorkspace;
const weeklyDates = ['2026-11-26', '2026-12-03', '2026-12-10', '2026-12-17', '2026-12-24', '2026-12-31', '2027-01-07'].map((d, i) =>
  date(`o${i}`, d, i === 1 ? { lifecycle_status: 'cancelled' } : i === 2 ? { has_override: true } : {}));
function Where() { const l = useLocation(); return <output data-testid="where">{l.search}</output>; }
const at = (w: EventWorkspace, url = '/e') => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}><EditorV2 ws={w} /><Where /></MemoryRouter></QueryClientProvider>);
afterEach(cleanup);

describe('EditorV2', () => {
  it('weekly: first coming night, arrows, cancelled pill', () => {
    at(ws('recurring', weeklyDates));
    expect(screen.getByTestId('evs-l1').textContent).toBe('Thu 26 Nov');
    expect(screen.getByTestId('evs-l2').textContent).toBe('Thursdays');
    expect(document.querySelector('[data-ev2-slot="night"]')).toBeTruthy();
    fireEvent.click(screen.getByTestId('evs-next'));
    expect(screen.getByTestId('evs-pill').textContent).toBe('Cancelled');
  });
  it('arrow pick sets ?night=; the every view has no arrows and keeps ?night=', () => {
    at(ws('recurring', weeklyDates));
    fireEvent.click(screen.getByTestId('evs-next'));
    fireEvent.click(screen.getByTestId('evs-next'));
    expect(screen.getByTestId('where').textContent).toBe('?night=o2');
    expect(screen.getByTestId('evs-l1').textContent).toBe('Thu 10 Dec');
    cleanup();
    at(ws('recurring', weeklyDates), '/e?tab=every&night=o2');
    expect(screen.getByTestId('evs-l1').textContent).toBe('Every Thursday');
    expect(screen.queryByTestId('evs-next')).toBeNull();
    expect(document.querySelector('[data-ev2-slot="every"]')).toBeTruthy();
    expect(screen.getByTestId('where').textContent).toBe('?tab=every&night=o2');
  });
  it('one-off: no tabs, no arrows, date title', () => {
    at(ws('one_off', [date('o9', '2026-12-05')]));
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByTestId('evs-next')).toBeNull();
    expect(screen.getByTestId('evs-l1').textContent).toBe('Sat 5 Dec');
  });
});

describe('EditorV2 repeating day with a hand-added date', () => {
  const withExtra = (all = false) => ws('recurring', [
    date('o0', '2026-11-26', all ? { added_by_hand: true } : {}),
    date('x1', '2026-11-28', { added_by_hand: true }),
    date('o2', '2026-12-03', all ? { added_by_hand: true } : {}),
  ]);
  it('picking the hand-added Saturday: title keeps Saturday', () => {
    at(withExtra(), '/e?night=x1');
    expect(screen.getByTestId('evs-l1').textContent).toMatch(/^Sat /);
  });
  it('?tab=every&night=<Saturday id>: title says Thursday', () => {
    at(withExtra(), '/e?tab=every&night=x1');
    expect(screen.getByTestId('evs-l1').textContent).toBe('Every Thursday');
  });
  it('every coming date hand-added: falls back to the picked date weekday', () => {
    at(withExtra(true), '/e?tab=every&night=x1');
    expect(screen.getByTestId('evs-l1').textContent).toBe('Every Saturday');
  });
});

describe('V2Sheet', () => {
  it('closes on x, scrim and Escape and does nothing else', () => {
    const close = vi.fn();
    render(<V2Sheet open title="All dates" onClose={close}><button type="button">in</button></V2Sheet>);
    expect(screen.getByRole('dialog', { name: 'All dates' })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Close'));
    fireEvent.click(screen.getByTestId('v2-sheet-scrim'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(3);
  });
  it('renders nothing when closed', () => {
    render(<V2Sheet open={false} title="x" onClose={() => undefined} />);
    expect(screen.queryByTestId('v2-sheet')).toBeNull();
  });
});
