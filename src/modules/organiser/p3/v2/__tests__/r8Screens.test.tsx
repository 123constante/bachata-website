// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ on: true, sessions: [] as unknown[] }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [] }));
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
vi.mock('../../../events/eventsApi', async (orig) => ({ ...((await orig()) as object), useOrganiserHome: () => ({ data: { organisers: [] } }) }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [], isError: false, refetch: () => undefined }) }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  fetchDateDetail: async () => ({ cancellationReason: 'Venue closed' }),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-11-26', version: 1, editable: true, notEditableReason: null, sessions: hoisted.sessions, sessionPeople: [] }),
}));
import { EveryBody } from '../EveryBody';
import { NameSheet } from '../NameSheet';
import { EventShell } from '../EventShell';
import { NightBody } from '../NightBody';
import { allNightsCancelled, partialNightsWords } from '../eventStatusModel';

const RULE = { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } };
const night = (id: string, date: string, life = 'scheduled') => ({ id, occurrence_date: date, lifecycle_status: life, version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null });
const ws = (life: string, rule: unknown, dates: unknown[]) => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: life, recurrence_rule: rule, default_venue_id: null, default_description: null, default_cover_image_url: null, default_ticket_url: null, passes: null, default_start_date: '2026-01-01', created_at: null },
  program: [], gallery: [], musicStyles: [], organiserIds: ['a'], endedOn: null, dates,
}) as unknown as EventWorkspace;
const wrap = (el: React.ReactNode) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>;
afterEach(() => { cleanup(); hoisted.on = true; hoisted.sessions = []; });

describe('1. NameSheet shows a refused save', () => {
  it('shows the words, keeps the typed text, caps the input at 120', async () => {
    const onSave = vi.fn(async () => ({ ok: false, error: 'Keep the name under 80 characters.' }));
    render(<NameSheet current="Old" day="Thursday" onSave={onSave} onClose={() => undefined} />);
    const input = document.getElementById('nm-t') as HTMLInputElement;
    expect(input.maxLength).toBe(120);
    fireEvent.change(input, { target: { value: 'New name' } });
    fireEvent.click(screen.getByTestId('name-done'));
    expect((await screen.findByTestId('name-refused')).textContent).toBe('Keep the name under 80 characters.');
    expect(screen.getByTestId('name-refused').getAttribute('role')).toBe('alert');
    expect(input.value).toBe('New name');
  });
  it('a double tap sends one save', async () => {
    let release: (v: { ok: boolean; error: null }) => void = () => undefined;
    const onSave = vi.fn(() => new Promise<{ ok: boolean; error: null }>((r) => { release = r; }));
    render(<NameSheet current="Old" day="Thursday" onSave={onSave} onClose={() => undefined} />);
    fireEvent.change(document.getElementById('nm-t') as HTMLInputElement, { target: { value: 'New' } });
    fireEvent.click(screen.getByTestId('name-done'));
    fireEvent.click(screen.getByTestId('name-done'));
    expect(onSave).toHaveBeenCalledTimes(1);
    release({ ok: true, error: null });
    await waitFor(() => expect(screen.queryByTestId('name-refused')).toBeNull());
  });
});

describe('2. a bulk night save that stops part-way says so', () => {
  it.each([
    [{ landed: 2, total: 5, error: 'Daily limit reached.' }, 'cancelled', 'Cancelled 2 of 5 nights. 3 were not cancelled: Daily limit reached. Tap again to do the rest.'],
    [{ landed: 4, total: 5, error: 'Daily limit reached' }, 'cancelled', 'Cancelled 4 of 5 nights. 1 was not cancelled: Daily limit reached. Tap again to do the rest.'],
    [{ landed: 1, total: 3, error: null }, 'brought back', 'Brought back 1 of 3 events. 2 were not brought back. Tap again to do the rest.'],
    [{ landed: 0, total: 3, error: 'x' }, 'cancelled', null],
    [{ error: 'x' }, 'cancelled', null],
  ] as const)('%j', (r, done, want) => { expect(partialNightsWords(r, done)).toBe(want); });
  it('Make it live again: a part-way stop shows its words in the "Which events?" sheet', async () => {
    const saveNow = vi.fn(async () => ({ ok: false, error: 'Daily limit reached.', landed: 1, total: 2 }));
    render(wrap(<EveryBody ws={ws('live', RULE, [night('a', '2026-11-26', 'cancelled'), night('b', '2026-12-03', 'cancelled')])} day="Thursday" saveNow={saveNow as never} />));
    fireEvent.click((await screen.findByTestId('end-live')).querySelector('button')!);
    const go = await screen.findByTestId('lva-go');
    await waitFor(() => expect(go.textContent).toBe('Bring back 2 events'));
    fireEvent.click(go);
    expect((await screen.findByRole('alert')).textContent).toContain('Brought back 1 of 2 events. 1 was not brought back');
  });
  it('Make it live again: a double tap sends one save and shows no error', async () => {
    let finish: (r: { ok: boolean; error: string | null }) => void = () => undefined;
    // as the real saveNow: a call while a run is going is refused
    const saveNow = vi.fn(async () => ({ ok: false, error: 'Not saved. Try again.' }))
      .mockImplementationOnce(() => new Promise((r) => { finish = r; }));
    render(wrap(<EveryBody ws={ws('live', RULE, [night('a', '2026-11-26', 'cancelled')])} day="Thursday" saveNow={saveNow as never} />));
    const button = (await screen.findByTestId('end-live')).querySelector('button')!;
    fireEvent.click(button);
    fireEvent.click(button);
    await act(async () => { finish({ ok: true, error: null }); });
    expect(saveNow).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('live-again-error')).toBeNull();
  });
});

describe('3. one all-nights-cancelled fact, aligned block', () => {
  const dates = [night('a', '2026-11-26', 'cancelled'), night('b', '2026-12-03', 'cancelled')];
  const shell = (every: boolean, w: EventWorkspace) => render(wrap(<EventShell ws={w} weekly every={every} picked={(w.dates as never[])[0]} coming={w.dates as never} day="Thursday" onPick={() => undefined} sheetLink={null} />));
  it('Every pill says Cancelled when every coming night is cancelled', () => {
    shell(true, ws('live', RULE, dates));
    expect(screen.getByTestId('evs-pill').textContent).toBe('Cancelled');
  });
  it('the night page says the same', () => {
    shell(false, ws('live', RULE, dates));
    expect(screen.getByTestId('evs-pill').textContent).toBe('Cancelled');
  });
  it('one cancelled night out of two stays Live on the Every tab', () => {
    shell(true, ws('live', RULE, [dates[0], night('b', '2026-12-03')]));
    expect(screen.getByTestId('evs-pill').textContent).toBe('Live');
  });
  it('the shared fact', () => {
    expect(allNightsCancelled([])).toBe(false);
    expect(allNightsCancelled([{ lifecycle_status: 'cancelled' }, { lifecycle_status: 'scheduled' }])).toBe(false);
    expect(allNightsCancelled([{ lifecycle_status: 'cancelled' }])).toBe(true);
  });
  it('the Pause, end or cancel block has no second gutter', () => {
    expect(readFileSync('src/modules/organiser/p3/v2/eventShell.css', 'utf8')).toMatch(/\.evs-page \.grp\[data-testid='every-end'\]\s*\{\s*padding:\s*0/);
  });
});

describe('4. ended series Repeats row', () => {
  it.each([
    ['ended', null, 'Weekly on Thursday'],
    ['live', null, 'Repeats on custom dates'],
    ['ended', RULE, 'Weekly on Thursday'],
  ])('%s with rule %j reads %s', (life, rule, want) => {
    render(wrap(<EveryBody ws={ws(life, rule, [night('a', '2026-11-26')])} day="Thursday" saveNow={vi.fn() as never} />));
    const row = [...screen.getByTestId('nb-facts').querySelectorAll('.nb-fact')].find((r) => r.querySelector('.nb-fact-l')?.textContent === 'Repeats');
    expect(row?.querySelector('.nb-fact-v')?.textContent).toBe(want);
  });
});

describe('5. night page on an ended series', () => {
  const body = (life: string) => {
    const w = ws(life, RULE, [night('a', '2026-11-26')]);
    return render(wrap(<NightBody ws={w} date={(w.dates as never[])[0]} onSave={vi.fn() as never} onBack={vi.fn()} onCancelNight={vi.fn() as never} onBringBack={vi.fn() as never} />));
  };
  it.each([['ended', false], ['live', true], ['paused', true]])('%s: cancel button shown = %s', (life, shown) => {
    body(life);
    expect(!!screen.queryByTestId('cancel-open')).toBe(shown);
  });
  const cancelled = () => {
    const w = ws('ended', RULE, [night('a', '2026-11-26', 'cancelled')]);
    return render(wrap(<NightBody ws={w} date={(w.dates as never[])[0]} onSave={vi.fn() as never} onBack={vi.fn()} onCancelNight={vi.fn() as never} onBringBack={vi.fn() as never} />));
  };
  it('ended: a cancelled night still says so and why, with no Bring back button', async () => {
    cancelled();
    await waitFor(() => expect(screen.getByTestId('cancel-area').textContent).toContain('Venue closed'));
    expect(screen.queryByTestId('bring-open')).toBeNull();
  });
  it('flag off: an ended series keeps its buttons', () => {
    hoisted.on = false;
    cancelled();
    expect(screen.queryByTestId('bring-open')).not.toBeNull();
  });
});
