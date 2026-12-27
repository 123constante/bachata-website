// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

/*
 * One picked date (PR 3065 review r1): the server refuses a repeating row turned into one_off (format_needs_collapse),
 * so the When sheet writes one night by the format the SERVER holds: one_date, or "other dates" with one date. Also: the plain Drafts list is white (organiserMatchDrafts).
 */
const st = vi.hoisted(() => ({ rpc: vi.fn(), choice: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => st.rpc(...a), from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => null }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null }));
vi.mock('../../r4/r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
vi.mock('../../r4/EventChoice', () => ({ useEventChoice: () => st.choice }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserLookEvents' || k === 'organiserMatchMyEvents' || k === 'organiserDraftV2' || k === 'organiserMatchDrafts' ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});

import { NewNightSheets } from '../newNightSheets';
import { blankCreate, type CreateDraft } from '../model';
import type { SheetId } from '../NewNightPage';
import { forgetServerFormat, noteServerFormat, useCreateSave } from '../useCreateSave';
import { R4Events } from '../../r4/R4Events';

const formatsSent = () => st.rpc.mock.calls.filter((c) => c[0] === 'series_command_p5').map((c) => (c[1] as { p_envelope: { command: { payload?: { format?: string } } } }).p_envelope.command.payload?.format);

beforeEach(() => {
  window.sessionStorage.clear();
  st.rpc.mockReset();
  st.rpc.mockImplementation(async (fn: string) => (fn === 'series_command_p5' ? { data: { ok: true, new_version: 1 }, error: null } : { data: null, error: { message: 'no' } }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); forgetServerFormat('sid'); });

let last: CreateDraft;
function Host({ init }: { init?: Partial<CreateDraft> }) {
  const [d, setD] = useState<CreateDraft>({ ...blankCreate('weekly', 'sid'), firstDate: '2026-11-06', ...init });
  last = d;
  return (
    <>
      <button type="button" data-testid="land" onClick={() => setD((x) => ({ ...x, created: true }))} />
      <NewNightSheets sheet={'date' as SheetId} draft={d} commit={(f) => setD(f)} close={() => undefined} today="2026-11-02" />
    </>
  );
}
const pickOne = () => { fireEvent.click(chip('I pick the dates')); fireEvent.change(screen.getByTestId('nns-date'), { target: { value: '2026-11-07' } }); fireEvent.click(screen.getByTestId('nns-done')); };
const chip = (label: string) => screen.getByText(label) as HTMLButtonElement;

describe('When sheet lock follows the format the server holds', () => {
  it('one date picked before the row existed is written by the format held after it exists', () => {
    render(<Host init={{ kind: 'weekly' }} />);
    fireEvent.click(chip('I pick the dates'));
    expect(chip('I pick the dates').getAttribute('aria-pressed')).toBe('true');
    noteServerFormat('sid', 'recurring');
    fireEvent.click(screen.getByTestId('land'));
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.kind).toBe('other_dates');
  });
  it('a server row that is still one_off is not locked', () => {
    noteServerFormat('sid', 'one_off');
    render(<Host init={{ kind: 'weekly', created: true }} />);
    fireEvent.click(chip('I pick the dates'));
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.kind).toBe('one_date');
  });
  it('a row the server holds as repeating keeps a repeating kind for one date', () => {
    noteServerFormat('sid', 'recurring');
    render(<Host init={{ kind: 'weekly', created: true }} />);
    pickOne();
    expect(last.kind).toBe('other_dates');
  });
});

describe('the early create sends the current format', () => {
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>;
  it('type changed within 800 ms of the name: the create sends the current format, never one_off to a weekly row', async () => {
    vi.useFakeTimers();
    const organiser = { id: 'org1', lifecycle_status: 'live', role: 'owner' } as never;
    const first: CreateDraft = { ...blankCreate('one_date', 'sid'), name: 'Salsa' };
    const hook = renderHook((p: { draft: CreateDraft }) => useCreateSave({ draft: p.draft, cover: null, organiser, today: '2026-11-02', earlyOn: true }), { wrapper, initialProps: { draft: first } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    hook.rerender({ draft: { ...first, kind: 'weekly' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    const sent = formatsSent();
    expect(sent.length).toBeGreaterThan(0);
    expect(sent).not.toContain('one_off');
    expect(sent[0]).toBe('recurring');
  });
});

describe('Done while the early create is on the wire', () => {
  it('weekly draft, create held pending: one date then Done never sends one_off', async () => {
    vi.useFakeTimers();
    let release: (v: unknown) => void = () => undefined;
    st.rpc.mockImplementation((fn: string) => (fn === 'series_command_p5' ? new Promise((r) => { release = r; }) : Promise.resolve({ data: null, error: { message: 'no' } })));
    const organiser = { id: 'org1', lifecycle_status: 'live', role: 'owner' } as never;
    const qc = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>;
    function Both() {
      const [d, setD] = useState<CreateDraft>({ ...blankCreate('weekly', 'sid'), firstDate: '2026-11-06', name: 'Salsa' });
      last = d;
      useCreateSave({ draft: d, cover: null, organiser, today: '2026-11-02', earlyOn: true });
      return <NewNightSheets sheet={'date' as SheetId} draft={d} commit={(f) => setD(f)} close={() => undefined} today="2026-11-02" />;
    }
    render(<Both />, { wrapper });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(formatsSent()).toEqual(['recurring']);
    fireEvent.click(chip('I pick the dates'));
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.kind).toBe('other_dates');
    await act(async () => { release({ data: { ok: true, new_version: 1 }, error: null }); await vi.advanceTimersByTimeAsync(2000); });
    expect(last.kind).toBe('other_dates');
    expect(formatsSent()).not.toContain('one_off');
  });
});

describe('a refused create still lets one date be a single night (fix 5)', () => {
  const refuse = () => st.rpc.mockImplementation(async (fn: string) => (fn === 'series_command_p5' ? { data: null, error: { code: 'P0001', message: 'quota' } } : { data: null, error: { message: 'no' } }));
  const organiser = { id: 'org1', lifecycle_status: 'live', role: 'owner' } as never;
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>;
  let api: ReturnType<typeof useCreateSave>;
  function Both({ earlyOn }: { earlyOn: boolean }) {
    const [d, setD] = useState<CreateDraft>({ ...blankCreate('weekly', 'sid'), firstDate: '2026-11-06', name: 'Salsa', repeat: { ...blankCreate('weekly').repeat, weekdays: [2, 5] } });
    last = d;
    api = useCreateSave({ draft: d, cover: null, organiser, today: '2026-11-02', earlyOn });
    return <NewNightSheets sheet={'date' as SheetId} draft={d} commit={(f) => setD(f)} close={() => undefined} today="2026-11-02" />;
  }
  it('early create refused with P0001: one picked date commits one_date', async () => {
    vi.useFakeTimers();
    refuse();
    render(<Both earlyOn />, { wrapper });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(formatsSent()).toContain('recurring');
    fireEvent.click(chip('I pick the dates'));
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.kind).toBe('one_date');
  });
  it("Save's create step refused with P0001 (early switch off): one picked date commits one_date", async () => {
    refuse();
    render(<Both earlyOn={false} />, { wrapper });
    await act(async () => { await api.run(false); });
    expect(formatsSent()).toContain('recurring');
    fireEvent.click(chip('I pick the dates'));
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.kind).toBe('one_date');
  });
});

describe('a refused or unsent fields sync still lets one date be a single night (fix 6)', () => {
  const organiser = { id: 'org1', lifecycle_status: 'live', role: 'owner' } as never;
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>;
  function Both() {
    const [d, setD] = useState<CreateDraft>({ ...blankCreate('one_date', 'sid'), firstDate: '2026-11-06', name: 'Salsa' });
    last = d;
    useCreateSave({ draft: d, cover: null, organiser, today: '2026-11-02', earlyOn: true });
    return (
      <>
        <button type="button" data-testid="name" onClick={() => setD((x) => ({ ...x, name: 'Salsa 2' }))} />
        <button type="button" data-testid="weekly" onClick={() => setD((x) => ({ ...x, kind: 'weekly', repeat: { ...blankCreate('weekly').repeat, weekdays: [2, 5] } }))} />
        <NewNightSheets sheet={'date' as SheetId} draft={d} commit={(f) => setD(f)} close={() => undefined} today="2026-11-02" />
      </>
    );
  }
  const hide = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(61_000); }); };
  const land = async () => {
    vi.useFakeTimers();
    render(<Both />, { wrapper });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(formatsSent()).toEqual(['one_off']);
  };
  const reply = (sync: () => unknown) => {
    let n = 0;
    st.rpc.mockImplementation(async (fn: string) => (fn === 'series_command_p5' ? (n++ === 0 ? { data: { ok: true, new_version: 1 }, error: null } : sync()) : { data: null, error: { message: 'no' } }));
  };
  it('after a one-event create, a refused sync (P0001) lets one date be a single night', async () => {
    reply(() => ({ data: null, error: { code: 'P0001', message: 'quota' } }));
    await land();
    fireEvent.click(screen.getByTestId('weekly'));
    await hide();
    expect(formatsSent()).toContain('recurring');
    pickOne();
    expect(last.kind).toBe('one_date');
  });
  it('a read-back that throws before the send lets one date be a single night', async () => {
    reply(() => { throw new TypeError('Failed to fetch'); });
    await land();
    fireEvent.click(screen.getByTestId('name'));
    await hide();
    fireEvent.click(screen.getByTestId('weekly'));
    await hide();
    expect(formatsSent()).not.toContain('recurring');
    pickOne();
    expect(last.kind).toBe('one_date');
  });
  it('a lost reply keeps one date a repeating kind', async () => {
    reply(() => { throw new TypeError('Failed to fetch'); });
    await land();
    fireEvent.click(screen.getByTestId('weekly'));
    await hide();
    expect(formatsSent()).toContain('recurring');
    pickOne();
    expect(last.kind).toBe('other_dates');
  });
});

describe('plain Drafts list is white', () => {
  const row = (id: string) => ({ id, name: 'D', lifecycle: 'draft', kind: 'oneoff', place: null, upcoming: 0, status: { key: 'hidden', past: false, label: 'Draft' }, next: null, nextTime: 'No time yet', nextStart: null });
  const mount = (rows: unknown[]) => {
    st.choice = { loading: false, error: false, page: { id: 'o1', role: 'owner', series: (rows as { id: string }[]).map((r) => ({ id: r.id })) }, rows, today: '2026-12-11', retry: () => {}, eventId: null, event: null, choose: () => {}, noPage: false };
    return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><R4Events /></MemoryRouter></QueryClientProvider>);
  };
  it('the plain view shows the draft rows; the normal list does not', () => {
    const v = mount([row('d1')]);
    expect(v.container.querySelector('[data-face="drafts-plain"] [data-testid="r4-drafts-plain"]')).toBeTruthy();
    cleanup();
    const w = mount([row('d1'), { ...row('l1'), lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, upcoming: 1, next: { date: '2026-12-18', status: 'scheduled' } }]);
    expect(w.container.querySelector('[data-face="drafts-plain"]')).toBeNull();
  });
});
