// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ on: true, send: vi.fn() }));
vi.mock('../../data/dates', async (orig) => ({ ...((await orig()) as object), useSendPlan: () => h.send }));
vi.mock('../../data/sessions', async (orig) => ({ ...((await orig()) as object), useDateProgramme: () => ({ data: undefined, isPending: false }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? h.on : t[k as string]) }) };
});
import { MemoryRouter } from 'react-router-dom';
import { NightDate } from '../NightDate';
import { WhenSheet } from '../WhenSheet';
import { isPeopleRefusal } from '../MoveDateSheet';

type D = { id: string; occurrence_date: string; lifecycle_status: string; version: number; has_override?: boolean; override_keys?: string[] };
const mk = (over: Partial<D> = {}): D => ({ id: 'a', occurrence_date: '2026-12-18', lifecycle_status: 'scheduled', version: 3, has_override: false, override_keys: [], ...over });
const wsOf = (d: D, extra: D[] = [], format = 'recurring'): EventWorkspace =>
  ({ series: { id: 's1', format, name: 'Fridays', lifecycle_status: 'live', recurrence_rule: 'FREQ=WEEKLY', removed_dates: [] }, dates: [d, ...extra] }) as unknown as EventWorkspace;
const show = (ws: EventWorkspace, d: D) => render(<MemoryRouter><NightDate ws={ws} date={d as never} soldCount={0} /></MemoryRouter>);
const people = (msg: string, details?: unknown) => Object.assign(new Error(msg), { details });
const pick = (day: string) => { fireEvent.click(screen.getByTestId('md-open')); fireEvent.change(screen.getByTestId('md-day'), { target: { value: day } }); };
const cmd = (i: number) => (h.send.mock.calls[i][0] as { commands: { kind: string; payload: unknown }[]; version: number }).commands[0];

beforeEach(() => { h.on = true; h.send.mockReset(); });
afterEach(cleanup);

describe('move a date', () => {
  it('no people: sends the plain move, shows the done box', async () => {
    h.send.mockResolvedValue({});
    const d = mk(); show(wsOf(d), d); pick('2027-01-15');
    fireEvent.click(screen.getByTestId('md-go'));
    await waitFor(() => expect(screen.getByTestId('md-done').textContent).toMatch(/^Moved to /));
    expect(cmd(0)).toEqual({ kind: 'occurrence.move_date', payload: { to_date: '2027-01-15' } });
    expect(screen.getByTestId('md-undo')).toBeTruthy();
  });

  it('tickets only: the confirm step names them, Move it anyway sends acknowledge_people', async () => {
    h.send.mockRejectedValueOnce(people('date_has_people: x', JSON.stringify({ guest_list: 0, going: 0, tickets: 5, total: 5 }))).mockResolvedValueOnce({ notices: { queued: 5, guest_list_unreached: 0 } });
    const d = mk(); show(wsOf(d), d); pick('2027-01-15');
    fireEvent.click(screen.getByTestId('md-go'));
    await waitFor(() => expect(screen.getByTestId('md-people-title').textContent).toBe('5 people are on this date'));
    expect(screen.getByTestId('md-people-body').textContent).toBe('5 with tickets.');
    expect(screen.getByTestId('md-people-tell').textContent).toBe('Ticket buyers get an email about the new day.');
    fireEvent.click(screen.getByTestId('md-anyway'));
    await waitFor(() => expect(screen.getByTestId('md-done').textContent).toMatch(/We emailed 5 people/));
    expect(cmd(1)).toEqual({ kind: 'occurrence.move_date', payload: { to_date: '2027-01-15', acknowledge_people: true } });
  });

  it('mixed people: counts show, Choose another day keeps the typed day', async () => {
    h.send.mockRejectedValueOnce(people('date_has_people: x', JSON.stringify({ guest_list: 1, going: 3, tickets: 8, total: 12 })));
    const d = mk(); show(wsOf(d), d); pick('2027-01-15');
    fireEvent.click(screen.getByTestId('md-go'));
    await waitFor(() => expect(screen.getByTestId('md-people-title').textContent).toBe('12 people are on this date'));
    expect(screen.getByTestId('md-people-body').textContent).toBe('1 on the guest list, 3 going and 8 with tickets.');
    fireEvent.click(screen.getByTestId('md-another'));
    expect((screen.getByTestId('md-day') as HTMLInputElement).value).toBe('2027-01-15');
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it('day already taken: blocked, nothing sent', () => {
    const d = mk(); show(wsOf(d, [mk({ id: 'b', occurrence_date: '2027-01-15' })]), d); pick('2027-01-15');
    expect(screen.getByTestId('md-problem')).toBeTruthy();
    expect((screen.getByTestId('md-go') as HTMLButtonElement).disabled).toBe(true);
    expect(h.send).not.toHaveBeenCalled();
  });

  it('same day: nothing sent', () => {
    const d = mk(); show(wsOf(d), d); pick('2026-12-18');
    expect((screen.getByTestId('md-go') as HTMLButtonElement).disabled).toBe(true);
    expect(h.send).not.toHaveBeenCalled();
  });

  it('cancelled and past dates: disabled with the reason', () => {
    for (const d of [mk({ lifecycle_status: 'cancelled' }), mk({ occurrence_date: '2026-11-20' })]) {
      show(wsOf(d), d);
      expect((screen.getByTestId('md-open') as HTMLButtonElement).disabled).toBe(true);
      expect(screen.getByTestId('md-reason').textContent).not.toBe('');
      cleanup();
    }
  });

  it('one-off event and flag off: draws nothing', () => {
    const d = mk(); show(wsOf(d, [], 'one_off'), d);
    expect(screen.queryByTestId('night-date')).toBeNull();
    cleanup(); h.on = false; show(wsOf(d), d);
    expect(screen.queryByTestId('night-date')).toBeNull();
  });

  it('a failed move keeps the typed day and says why', async () => {
    h.send.mockRejectedValueOnce(new Error('network'));
    const d = mk(); show(wsOf(d), d); pick('2027-01-15');
    fireEvent.click(screen.getByTestId('md-go'));
    await waitFor(() => expect(screen.getByTestId('md-error')).toBeTruthy());
    expect((screen.getByTestId('md-day') as HTMLInputElement).value).toBe('2027-01-15');
  });

  it('Undo moves back to the old day, acknowledged, at the new version; a failure keeps the done box', async () => {
    h.send.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({});
    const d = mk(); const w = wsOf(d); const { rerender } = show(w, d); pick('2027-01-15');
    fireEvent.click(screen.getByTestId('md-go'));
    await waitFor(() => screen.getByTestId('md-done'));
    const moved = mk({ occurrence_date: '2027-01-15', version: 4 });
    rerender(<MemoryRouter><NightDate ws={wsOf(moved)} date={moved as never} soldCount={0} /></MemoryRouter>);
    fireEvent.click(screen.getByTestId('md-undo'));
    await waitFor(() => screen.getByTestId('md-undo-error'));
    expect(screen.getByTestId('md-done')).toBeTruthy();
    fireEvent.click(screen.getByTestId('md-undo'));
    await waitFor(() => expect(screen.queryByTestId('md-done')).toBeNull());
    expect(cmd(1)).toEqual({ kind: 'occurrence.move_date', payload: { to_date: '2026-12-18', acknowledge_people: true } });
    expect((h.send.mock.calls[1][0] as { version: number }).version).toBe(4);
  });

  it('Undo targets the moved night; another night on screen shows no done box and sends nothing', async () => {
    h.send.mockResolvedValueOnce({ new_version: 9 }).mockResolvedValueOnce({});
    const d = mk(); const { rerender } = show(wsOf(d), d); pick('2027-01-15');
    fireEvent.click(screen.getByTestId('md-go'));
    await waitFor(() => screen.getByTestId('md-done'));
    const other = mk({ id: 'z', occurrence_date: '2026-12-25', version: 7 });
    rerender(<MemoryRouter><NightDate ws={wsOf(other)} date={other as never} soldCount={0} /></MemoryRouter>);
    expect(screen.queryByTestId('md-done')).toBeNull();
    expect(screen.queryByTestId('md-undo')).toBeNull();
    expect(h.send).toHaveBeenCalledTimes(1);
    const back = mk({ occurrence_date: '2027-01-15', version: 4 });
    rerender(<MemoryRouter><NightDate ws={wsOf(back)} date={back as never} soldCount={0} /></MemoryRouter>);
    fireEvent.click(screen.getByTestId('md-undo'));
    await waitFor(() => expect(h.send).toHaveBeenCalledTimes(2));
    const p = h.send.mock.calls[1][0] as { occurrenceId: string; version: number };
    expect(p.occurrenceId).toBe('a');
    expect(p.version).toBe(9);
  });

  it('the why line names the event weekday, not always Friday', () => {
    const d = mk({ occurrence_date: '2026-12-15' }); show(wsOf(d), d);
    fireEvent.click(screen.getByTestId('md-open'));
    expect(screen.getByTestId('md-sheet').textContent).toContain('Your other Tuesdays stay.');
    expect(screen.getByTestId('md-sheet').textContent).not.toContain('Fridays');
  });

  it('Escape closes the sheet', () => {
    const d = mk(); show(wsOf(d), d);
    fireEvent.click(screen.getByTestId('md-open'));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByTestId('md-sheet')).toBeNull();
  });

  it('one-off with people: the shared runner line is read as the people refusal', () => {
    expect(isPeopleRefusal('Some people are on this date. Open the date and confirm the move to go ahead.')).toBe(true);
    expect(isPeopleRefusal('date_has_people: 3 guest-list, 4 going, 2 tickets')).toBe(true);
    expect(isPeopleRefusal('network')).toBe(false);
  });
});

const oneOffDate = { id: 'a', occurrence_date: '2026-12-18', lifecycle_status: 'scheduled', version: 3 };

describe('one-off date change with people', () => {
  it('shows the confirm step instead of an error, then resends with acknowledge_people', async () => {
    const onSave = vi.fn()
      .mockResolvedValueOnce({ ok: false, error: 'Some people are on this date. Open the date and confirm the move to go ahead.' })
      .mockResolvedValueOnce({ ok: true, error: null });
    const onClose = vi.fn();
    render(<QueryClientProvider client={new QueryClient()}><WhenSheet date={oneOffDate as never} oneOff today="2026-12-01" onSave={onSave} onClose={onClose} /></QueryClientProvider>);
    fireEvent.change(document.getElementById('w-date') as HTMLInputElement, { target: { value: '2027-01-15' } });
    fireEvent.click(screen.getByText(/save date|save the date|^save$/i));
    await waitFor(() => screen.getByTestId('md-people'));
    expect(screen.queryByTestId('when-problem')).toBeNull();
    expect(onSave.mock.calls[0][0][0].command).toEqual({ kind: 'occurrence.move_date', payload: { to_date: '2027-01-15' } });
    fireEvent.click(screen.getByTestId('md-anyway'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSave.mock.calls[1][0][0].command).toEqual({ kind: 'occurrence.move_date', payload: { to_date: '2027-01-15', acknowledge_people: true } });
  });
});
