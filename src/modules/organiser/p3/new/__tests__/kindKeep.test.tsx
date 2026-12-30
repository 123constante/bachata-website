// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { requestSwitch } from '@/modules/areas/shared/leaveGuard';
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// B80: another kind of night keeps what was typed and the same server draft. P761: Back on a saved draft saves it all, as Cancel does.
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' || k === 'organiserLookCreate' ? true : k === 'organiserMatchCreate' ? false : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { COPY, DRAFT_STORE_KEY, blankCreate, changeKind, dateStays, parseStoredDraft, withFirstDate, type CreateDraft, type CreateKind } from '../model';
import { forgetServerFormat } from '../useCreateSave';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { rawWorkspace } from '../../../events/__tests__/fixtures';
import { howOften, nextButton, picked, type Often } from './howOften';

type Env = { target_id: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } };
type Row = { id: string; occurrence_date: string; lifecycle_status: string; version: number };
/** The draft as prod keeps it (format rules, the one-date row, move a date), read from the admin functions 2026-12-26. */
const srv = { version: 0, format: '', start: '', rule: null as unknown, rows: [] as Row[], removed: [] as string[] };
let sent: Env[] = [];
let collapses: Env[] = [];
let refused = 0;
let moves = 0;
/** What the server answers instead, for one call kind (a refused put-back, a read that fails). */
let broken: 'restore' | 'read' | null = null;
const on = (r: Row) => r.lifecycle_status === 'scheduled';
const addRow = (day: string) => { if (!srv.rows.some((r) => r.occurrence_date === day)) srv.rows.push({ id: `row-${srv.rows.length}-${day}`, occurrence_date: day, lifecycle_status: 'scheduled', version: 1 }); };
/** A move leaves its old date in removed_dates; only an add, or a move back onto it, clears it. */
const unremove = (day: string) => { srv.removed = srv.removed.filter((d) => d !== day); };
/** The rule makes its first two weeks from the first date, up to its end, and skips every removed date. */
const ruleRows = () => {
  const { end } = srv.rule as { end: { kind: string; date?: string; count?: number } };
  [0, 7].slice(0, end.count ?? 2).map((n) => new Date(Date.parse(srv.start) + n * 86_400_000).toISOString().slice(0, 10))
    .filter((d) => !srv.removed.includes(d) && (!end.date || d <= end.date)).forEach(addRow);
};
/** _ensure_first_date_occurrence_p5_v1 on a draft with no rule: a row on the day counts as present, a cancelled one too. */
const ensureFirst = (was: string) => {
  if (srv.format !== 'one_off' || !srv.start || srv.rows.some((r) => r.occurrence_date === srv.start)) return;
  const old = srv.rows.find((r) => on(r) && r.occurrence_date === was);
  if (old) old.occurrence_date = srv.start;
  else if (!srv.rows.length) addRow(srv.start);
};
/** Slow signal: how long a command waits before the server takes it, and how long a read's answer travels back. */
let slow = { command: 0, read: 0 };
const wait = (ms: number) => (ms ? new Promise<void>((r) => { setTimeout(r, ms); }) : null);
const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);
const refuse = (message: string) => { refused += 1; return { data: null, error: { code: 'P0001', message } }; };
const ok = () => ({ data: { ok: true, new_version: (srv.version += 1) }, error: null });

function command(e: Env) {
  const { kind, payload } = e.command;
  sent.push(e);
  if (!isCreate(e) && e.expected_version !== undefined && e.expected_version !== srv.version) return refuse('version_conflict');
  if (kind === 'series.upsert') {
    if (srv.format === 'recurring' && payload.format === 'one_off') return refuse('permission_denied: format_needs_collapse');
    if (typeof payload.format === 'string') srv.format = payload.format;
    const was = srv.start;
    if (typeof payload.default_start_date === 'string') srv.start = payload.default_start_date;
    ensureFirst(was);
  }
  if (kind === 'series.set_recurrence') { srv.rule = payload; ruleRows(); }
  if (kind === 'series.add_date') { unremove(String(payload.date)); addRow(String(payload.date)); }
  return ok();
}

let stall = false;
let refuseProgramme = false;
beforeEach(() => {
  stall = false; refuseProgramme = false;
  Object.assign(srv, { version: 0, format: '', start: '', rule: null, rows: [], removed: [] });
  broken = null;
  sent = []; collapses = []; refused = 0; moves = 0; slow = { command: 0, read: 0 };
  window.sessionStorage.clear();
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5') {
      if (broken === 'read') return { data: null, error: { code: '500', message: 'server error' } };
      const answer = srv.version
        ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: srv.version, format: srv.format, recurrence_rule: srv.rule, removed_dates: [...srv.removed] }, srv.rows.map((r) => ({ ...r }))), error: null }
        : { data: null, error: { message: 'not found' } };
      await wait(slow.read);
      return answer;
    }
    if (fn === 'admin_collapse_series_to_one_off_p5') {
      const e = args.p_envelope!;
      collapses.push(e);
      const keep = srv.rows.find((r) => r.id === e.command.payload.survivor_occurrence_id && r.lifecycle_status === 'scheduled');
      if (!keep || srv.format === 'one_off' || e.expected_version !== srv.version) return refuse('invalid_payload');
      Object.assign(srv, { format: 'one_off', rule: null });
      srv.rows.filter((r) => on(r) && r !== keep).forEach((r) => { r.lifecycle_status = 'cancelled'; r.version += 1; });
      return ok();
    }
    if (fn === 'occurrence_command_p5') {
      const e = args.p_envelope!;
      const row = srv.rows.find((r) => r.id === e.target_id);
      if (row && e.expected_version === row.version && e.command.kind === 'occurrence.cancel' && e.command.payload.cancelled === false) {
        if (broken === 'restore') return refuse('permission_denied: date_cap: this series already has 30 upcoming dates (cap 30)');
        row.version += 1; row.lifecycle_status = 'scheduled';
        return ok();
      }
      if (e.command.kind !== 'occurrence.move_date' || row?.lifecycle_status !== 'scheduled' || e.expected_version !== row.version) return refuse('invalid_transition');
      if (srv.rows.some((r) => r.occurrence_date === e.command.payload.to_date)) return refuse('invalid_transition: date_taken');
      srv.removed.push(row.occurrence_date);
      moves += 1; row.version += 1; row.occurrence_date = String(e.command.payload.to_date);
      unremove(row.occurrence_date);
      return ok();
    }
    if (fn === 'series_command_p5' && stall) return new Promise(() => undefined);
    if (fn === 'series_command_p5' && refuseProgramme && args.p_envelope!.command.kind === 'series.set_program') return refuse('invalid_payload');
    if (fn === 'series_command_p5') { await wait(slow.command); return command(args.p_envelope!); }
    return { data: [], error: null };
  });
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

function Where() { const { pathname, search } = useLocation(); return <output data-testid="where">{pathname + search}</output>; }
const open = (kind: CreateKind) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[`${P3_PATHS.createStep('form', kind, null)}&step=2`]}>
      <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes><Where />
    </MemoryRouter>
  </QueryClientProvider>,
);
const where = () => screen.getByTestId('where').textContent ?? '';
const type = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });
const date = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-first'), { target: { value: v } });
const SLOW = { timeout: 4000 };
/** The dates that are on. */
const dates = () => srv.rows.filter(on).map((r) => r.occurrence_date);

async function savedDraft(kind: CreateKind, first = '2026-12-05') {
  open(kind);
  await type('Salsa Saturday');
  await date(first);
  await waitFor(() => expect(where()).toContain('sid='), SLOW);
}
/** Back from step 2 to the kinds. */
async function toKinds() {
  fireEvent.click(screen.getByTestId('org-back'));
  await screen.findByTestId('p3-ask-next');
}
async function pickKind(kind: Often) {
  await toKinds();
  await howOften(kind);
  await screen.findByTestId('p3-steps-details');
  await waitFor(() => expect(where()).toContain(`kind=${kind}`));
}
const oneDraft = () => {
  expect(sent.filter(isCreate)).toHaveLength(1);
  expect(new Set([...sent, ...collapses].map((e) => e.target_id)).size).toBe(1);
};

describe('changeKind', () => {
  const typed: CreateDraft = {
    ...withFirstDate(blankCreate('one_date', 's1'), '2026-12-05'), name: 'Salsa', description: 'Bring shoes', ticketUrl: 'https://t.example/1',
    pay: ['door'] as unknown as CreateDraft['pay'], created: true,
  };

  it('keeps the draft and everything typed; the new kind brings its own repeat rule', () => {
    const w = changeKind(typed, 'weekly');
    expect(w).toMatchObject({ seriesId: 's1', kind: 'weekly', name: 'Salsa', firstDate: '2026-12-05', description: 'Bring shoes', ticketUrl: 'https://t.example/1', pay: ['door'], created: true, hadOneDate: true });
    expect(w.repeat).toEqual(withFirstDate(blankCreate('weekly', 's1'), '2026-12-05').repeat);
  });
  it('drops what cannot fit: extra dates go with "Other dates", the rule with weekly', () => {
    expect(changeKind({ ...typed, kind: 'other_dates', extraDates: ['2026-12-12'] }, 'one_date').extraDates).toEqual([]);
    const back = changeKind(changeKind(typed, 'weekly'), 'one_date');
    expect(back.repeat).toEqual(blankCreate('one_date', 's1').repeat);
  });
  it('sessions nobody touched become the new kind\u2019s own; typed ones stay', () => {
    expect(changeKind(typed, 'class_party').sessions).toEqual(blankCreate('class_party', 's1').sessions);
    const sessions = typed.sessions.map((s) => ({ ...s, title: 'My own party' }));
    expect(changeKind({ ...typed, sessions }, 'class_party').sessions).toEqual(sessions);
  });
  it('a reload still knows the server may hold the old date', () => {
    expect(parseStoredDraft(JSON.stringify(changeKind(typed, 'weekly')))?.hadOneDate).toBe(true);
  });
  it('dateStays: only the dates the new rule makes, from the first date on', () => {
    const w = changeKind(typed, 'weekly');
    expect(['2026-12-05', '2026-12-12', '2026-11-28', '2026-12-06'].map((x) => dateStays(w, x))).toEqual([true, true, false, false]);
    const two = { ...w, repeat: { ...w.repeat, interval: 2 } };
    expect(['2026-12-12', '2026-12-19'].map((x) => dateStays(two, x))).toEqual([false, true]);
  });
  // Expected dates: the server's own loop (v_anchor + n * interval * 7, then each weekday inside that block of 7 days).
  it.each([['2026-12-02', [1, 3]], ['2026-12-05', [0, 2, 6]], ['2026-12-06', [0, 1, 5]], ['2026-12-07', [1, 4, 0]]] as const)('every 2 weeks from %s on days %j: the same dates as the server', (first, weekdays) => {
    const w = changeKind({ ...typed, firstDate: first }, 'weekly');
    const two: CreateDraft = { ...w, firstDate: first, repeat: { ...w.repeat, interval: 2, weekdays: [...weekdays] } };
    const day = (n: number) => new Date(Date.parse(`${first}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
    const server = [0, 1, 2].flatMap((n) => weekdays.map((wd) => day(n * 14 + ((wd - new Date(`${first}T00:00:00Z`).getUTCDay() + 7) % 7)))).sort();
    expect(Array.from({ length: 42 }, (_, i) => day(i)).filter((x) => dateStays(two, x))).toEqual(server);
  });
});

describe('B80: the kind changes after the draft is on the server', () => {
  it('weekly to one date: same draft, the text stays, the server ends with the one date', async () => {
    await savedDraft('weekly');
    await pickKind('one_date');
    expect((screen.getByTestId('p3-new-name') as HTMLInputElement).value).toBe('Salsa Saturday');
    expect((screen.getByTestId('p3-new-first') as HTMLInputElement).value).toBe('2026-12-05');
    await waitFor(() => expect(srv.format).toBe('one_off'), SLOW);
    expect(dates()).toEqual(['2026-12-05']);
    expect(collapses).toHaveLength(1);
    expect(refused).toBe(0);
    oneDraft();
  });

  it('weekly to one date after a reload (format not known here): the refusal is recovered from, no error shown', async () => {
    await savedDraft('weekly');
    forgetServerFormat(sent[0].target_id);
    await pickKind('one_date');
    await waitFor(() => expect(srv.format).toBe('one_off'), SLOW);
    expect(refused).toBe(1);
    expect(screen.queryByTestId('p3-new-early-refused')).toBeNull();
    oneDraft();
  });

  it('slow signal: the old form\u2019s last save and the new form\u2019s first never overlap, so no Try again card', async () => {
    await savedDraft('one_date');
    await type('Salsa Saturday Special');
    slow = { command: 1000, read: 400 };
    await pickKind('weekly');
    await waitFor(() => expect(srv.format).toBe('recurring'), { timeout: 6000 });
    expect(refused).toBe(0);
    expect(screen.queryByTestId('p3-new-early-refused')).toBeNull();
    expect(sent[sent.length - 1].command.payload).toMatchObject({ name: 'Salsa Saturday Special', format: 'recurring' });
    oneDraft();
  }, 12000);

  it('while Back is saving, the kinds cannot be picked (a second form would save over the first)', async () => {
    await savedDraft('one_date');
    await toKinds();
    slow = { command: 200, read: 0 };
    fireEvent.click(screen.getByTestId('org-back'));
    await waitFor(() => expect(nextButton().disabled).toBe(true));
    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
  });

  it('Back while an earlier sync is still going: no kind can be picked until it has finished', async () => {
    await savedDraft('weekly');
    await pickKind('one_date'); // a form that reopened sends its fields by itself
    const n = sent.length;
    slow = { command: 1200, read: 0 };
    await type('Salsa Saturday Special');
    await toKinds();
    const weekly = nextButton;
    await waitFor(() => expect(weekly().disabled).toBe(true), SLOW);
    expect(where()).toContain('/create');
    await waitFor(() => expect(weekly().disabled).toBe(false), { timeout: 6000 });
    expect(sent.length).toBeGreaterThan(n);
  }, 12000);

  it('one date to weekly with a new first date: the old date moves onto it, none deleted', async () => {
    await savedDraft('one_date');
    expect(dates()).toEqual(['2026-12-05']);
    await pickKind('weekly');
    await date('2026-12-11');
    await toKinds();
    fireEvent.click(screen.getByTestId('org-back'));
    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
    expect(srv.format).toBe('recurring');
    expect(srv.rule).toBeTruthy();
    expect(dates()).toEqual(['2026-12-11', '2026-12-18']);
    expect(moves).toBe(1);
    expect(refused).toBe(0);
    oneDraft();
  });
});

describe('a date chosen again ends up on, never quietly on another date', () => {
  /** Back from step 2 saves all of it and goes to My events. */
  const saveAll = async () => { await toKinds(); fireEvent.click(screen.getByTestId('org-back')); };
  const saved = () => waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
  /** What an earlier collapse left: `gone` cancelled, the 12th on. */
  const leftover = (gone: string) => {
    srv.start = '2026-12-12';
    srv.rows = [{ id: 'a', occurrence_date: gone, lifecycle_status: 'cancelled', version: 2 }, { id: 'b', occurrence_date: '2026-12-12', lifecycle_status: 'scheduled', version: 1 }];
  };

  it('5 Dec, weekly from 12 Dec, one night again: the date moves, none is cancelled, and 5 Dec can be chosen again', async () => {
    await savedDraft('one_date');
    await pickKind('weekly');
    await date('2026-12-12');
    await pickKind('one_date');
    await waitFor(() => expect(srv.format).toBe('one_off'), SLOW);
    expect(srv.rows.map((r) => [r.occurrence_date, r.lifecycle_status])).toEqual([['2026-12-12', 'scheduled']]);
    await date('2026-12-05');
    await saveAll();
    await saved();
    expect(srv.start).toBe('2026-12-05');
    expect(dates()).toEqual(['2026-12-05']);
    expect(refused).toBe(0);
    oneDraft();
  }, 15000);

  it.each([['2026-12-05', '2026-12-12'], ['2026-12-12', '2026-12-05']])(
    'one night on %s, weekly from %s, one night again, then weekly from 5 Dec: the rule skips neither date',
    async (first, other) => {
      await savedDraft('one_date', first);
      await pickKind('weekly');
      await date(other);
      await pickKind('one_date');
      await waitFor(() => expect(srv.format).toBe('one_off'), SLOW);
      await pickKind('weekly');
      await date('2026-12-05');
      await saveAll();
      await saved();
      expect(dates().sort()).toEqual(['2026-12-05', '2026-12-12']);
      expect(srv.removed).toEqual([]);
      expect(refused).toBe(0);
      oneDraft();
    }, 15000);

  it.each([['Stops on a date', '#p3-repeat-until', '2026-12-19'], ['Stops after', '#p3-repeat-count', '3']])(
    'a date left by a move is not added back past the end (%s)',
    async (end, box, value) => {
      await savedDraft('one_date', '2026-12-26');
      await pickKind('weekly');
      await date('2026-12-05');
      await pickKind('one_date');
      await waitFor(() => expect(srv.format).toBe('one_off'), SLOW);
      expect(srv.removed).toEqual(['2026-12-26']);
      await pickKind('weekly');
      await date('2026-12-05');
      fireEvent.click(screen.getByTestId('p3-new-row-repeat'));
      fireEvent.click(screen.getByRole('button', { name: end }));
      fireEvent.change(document.querySelector(box)!, { target: { value } });
      fireEvent.click(screen.getByTestId('p3-new-repeat-done'));
      await saveAll();
      await saved();
      expect(dates().sort()).toEqual(['2026-12-05', '2026-12-12']);
      expect(srv.removed).toEqual(['2026-12-26']);
    }, 15000);

  it.each([['Stops on a date', '#p3-repeat-until', '2026-12-12'], ['Stops after', '#p3-repeat-count', '2']])(
    'a cancelled date past the end stays cancelled (%s)',
    async (end, box, value) => {
      await savedDraft('one_date');
      await pickKind('weekly');
      srv.rows.push({ id: 'late', occurrence_date: '2026-12-19', lifecycle_status: 'cancelled', version: 2 });
      fireEvent.click(screen.getByTestId('p3-new-row-repeat'));
      fireEvent.click(screen.getByRole('button', { name: end }));
      fireEvent.change(document.querySelector(box)!, { target: { value } });
      fireEvent.click(screen.getByTestId('p3-new-repeat-done'));
      await saveAll();
      await saved();
      expect(dates().sort()).toEqual(['2026-12-05', '2026-12-12']);
      expect(refused).toBe(0);
    }, 15000);

  it('a date still on past the end moves onto one of the night\u2019s own dates, never past the end', async () => {
    await savedDraft('one_date');
    await pickKind('weekly');
    srv.rows.push({ id: 'late', occurrence_date: '2026-12-26', lifecycle_status: 'scheduled', version: 1 });
    fireEvent.click(screen.getByTestId('p3-new-row-repeat'));
    fireEvent.click(screen.getByRole('button', { name: 'Stops after' }));
    fireEvent.change(document.querySelector('#p3-repeat-count')!, { target: { value: '3' } });
    fireEvent.click(screen.getByTestId('p3-new-repeat-done'));
    await saveAll();
    await saved();
    expect(dates().sort()).toEqual(['2026-12-05', '2026-12-12']);
    expect(moves).toBe(1);
    expect(refused).toBe(0);
  }, 15000);

  it('a date an earlier collapse cancelled is brought back when chosen, and the event leaves the other one', async () => {
    await savedDraft('one_date');
    leftover('2026-12-06');
    await date('2026-12-06');
    await saveAll();
    await saved();
    expect(dates()).toEqual(['2026-12-06']);
    expect(srv.format).toBe('one_off');
    expect(refused).toBe(0);
  });

  it('every date cancelled and a new one chosen: the event ends up on the new one', async () => {
    await savedDraft('one_date');
    leftover('2026-12-05');
    srv.rows.pop();
    await date('2026-12-06');
    await saveAll();
    await saved();
    expect(dates()).toEqual(['2026-12-06']);
  });

  it('weekly from a cancelled date: it is brought back, and the old one moves to a date of the rule', async () => {
    await savedDraft('one_date');
    await pickKind('weekly');
    leftover('2026-12-05');
    srv.rows[1].occurrence_date = '2026-12-09';
    await saveAll();
    await saved();
    expect(dates()).toEqual(['2026-12-05', '2026-12-12']);
    expect(refused).toBe(0);
  });

  it.each(['restore', 'read'] as const)('the %s fails: an error, no date cancelled, and Try again finishes it', async (what) => {
    await savedDraft('one_date');
    leftover('2026-12-06');
    await date('2026-12-06');
    broken = what;
    await saveAll();
    await screen.findByTestId('p3-new-retry', undefined, SLOW);
    expect(where()).toContain('/create');
    expect(collapses).toHaveLength(0);
    expect(dates()).toEqual(['2026-12-12']);
    broken = null;
    fireEvent.click(screen.getByTestId('p3-new-retry'));
    await waitFor(() => expect(where()).not.toContain('/create'), SLOW);
    expect(dates()).toEqual(['2026-12-06']);
  });

  it('the same draft opened again sends nothing new', async () => {
    await savedDraft('weekly');
    await pickKind('one_date');
    await waitFor(() => expect(srv.format).toBe('one_off'), SLOW);
    const before = [srv.version, sent.length, collapses.length, moves];
    await pickKind('one_date');
    await act(() => new Promise<void>((r) => { setTimeout(r, 1200); })); // past the reopened form's own first sync
    expect([srv.version, sent.length, collapses.length, moves]).toEqual(before);
  });
});

describe('P761: leaving step 1 with a draft on the server', () => {
  const programme = () => sent.some((e) => e.command.kind === 'series.set_program');

  it('Back saves all of it, no warning, then My events', async () => {
    await savedDraft('one_date');
    await toKinds();
    expect(programme()).toBe(false);
    fireEvent.click(screen.getByTestId('org-back'));
    expect(screen.queryByTestId('p3-new-leave-discard')).toBeNull();
    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
    expect(programme()).toBe(true);
    oneDraft();
  });

  it('the phone back does the same', async () => {
    await savedDraft('one_date');
    await toKinds();
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
    expect(programme()).toBe(true);
  });

  it.each(['true', 'false'])('a blocked row (look %s): the sheet says the draft is saved, never that all is lost', async (look) => {
    vi.stubEnv('VITE_ENABLE_ORGANISER_CREATE_LOOK', look);
    await savedDraft('one_date');
    await type('');
    await toKinds();
    fireEvent.click(screen.getByTestId('org-back'));
    await screen.findByTestId('p3-new-leave-discard');
    expect(document.body.textContent).toContain(COPY.leaveSavedTitle);
    expect(document.body.textContent).toContain(COPY.leaveSavedBody);
    expect(document.body.textContent).not.toContain(COPY.leaveLookBody);
    expect(where()).toContain('/create');
  });
});

describe('P761: the real phone Back, guard armed before the draft was on the server (stale leave guard)', () => {
  const phoneBack = async () => { act(() => { window.history.back(); }); await act(() => new Promise<void>((r) => { setTimeout(r, 50); })); };
  const guards = () => (window.history.state as { p3LeaveGuard?: number } | null)?.p3LeaveGuard;

  /** My events, then the kind picker, as a person gets here; the tile goes straight to step 2. */
  const fromKinds = async () => {
    vi.stubEnv('VITE_ENABLE_ORGANISER_CREATE_LOOK', 'true');
    window.history.replaceState(null, '', P3_PATHS.events);
    window.history.pushState(null, '', `${P3_BASE}/create`);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <BrowserRouter><Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes><Where /></BrowserRouter>
      </QueryClientProvider>,
    );
    // step 1 starts with no class or party now, and these cases need one unsent: the party already in the draft is kept by it
    window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(blankCreate('one_date')));
    await howOften('one_date');
    await type('Salsa Saturday');
    expect(guards()).toBe(1);
    await date('2026-12-05');
    await waitFor(() => expect(where()).toContain('sid='), SLOW);
  };
  const programmes = () => sent.filter((e) => e.command.kind === 'series.set_program');

  it('from step 2, Back goes to step 1, then Back saves all of it before My events', async () => {
    await fromKinds();
    await phoneBack();
    await screen.findByTestId('p3-ask-next');
    expect(where()).toContain('step=1');
    expect(guards()).toBe(1);
    expect(programmes()).toHaveLength(0);
    await phoneBack();
    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
    expect(programmes()).toHaveLength(1);
    oneDraft();
  }, 12000);

  it('Back with the sessions sheet open asks first; Keep editing still has the typed rows', async () => {
    await fromKinds();
    fireEvent.click(screen.getByTestId('p3-new-row-sessions'));
    fireEvent.change((await screen.findAllByTestId('p3-new-sess-title'))[0], { target: { value: 'Typed class' } });
    await phoneBack();
    await screen.findByTestId('p3-new-keep-editing');
    expect(screen.queryByTestId('v2-sheet')).toBeNull(); // it is portalled over the page, so it would cover the question
    fireEvent.click(screen.getByTestId('p3-new-keep-editing'));
    expect((screen.getAllByTestId('p3-new-sess-title')[0] as HTMLInputElement).value).toBe('Typed class');
    expect(where()).toContain('step=2');
    await phoneBack(); // the guard is on again: a second Back asks too
    expect(await screen.findByTestId('p3-new-keep-editing')).toBeTruthy();
    expect(where()).toContain('step=2');
  }, 12000);

  it('a Switch row or Add with typing unsaved asks first; only Leave goes on', async () => {
    await fromKinds();
    fireEvent.click(screen.getByTestId('p3-new-row-sessions'));
    fireEvent.change((await screen.findAllByTestId('p3-new-sess-title'))[0], { target: { value: 'Typed class' } });
    const go = vi.fn();
    act(() => requestSwitch(go));
    fireEvent.click(await screen.findByTestId('p3-new-keep-editing'));
    expect(go).not.toHaveBeenCalled();
    act(() => requestSwitch(go));
    fireEvent.click(await screen.findByTestId('p3-new-leave-discard'));
    expect(go).toHaveBeenCalledTimes(1);
  }, 12000);

  it('a saved draft with nothing unsent: a Switch row or Add goes at once', async () => {
    vi.stubEnv('VITE_ENABLE_ORGANISER_CREATE_LOOK', 'true');
    window.history.replaceState(null, '', P3_PATHS.createStep('form', 'one_date', null));
    window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...blankCreate('one_date'), name: 'Salsa Saturday', sessions: [] }));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <BrowserRouter><Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes><Where /></BrowserRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(where()).toContain('sid='), SLOW);
    const go = vi.fn();
    await waitFor(() => { act(() => requestSwitch(go)); expect(go).toHaveBeenCalled(); }, SLOW);
    expect(screen.queryByTestId('p3-new-keep-editing')).toBeNull();
  }, 12000);

  it('parts left unsent: Back, however often, asks and forgets nothing', async () => {
    await fromKinds();
    await phoneBack();
    await screen.findByTestId('p3-ask-next');
    refuseProgramme = true;
    await phoneBack();
    await screen.findByTestId('p3-new-partial-left', undefined, SLOW);
    for (let i = 0; i < 3; i += 1) await phoneBack();
    expect(screen.getByTestId('p3-new-leave-discard')).toBeTruthy();
    fireEvent.click(screen.getByTestId('p3-new-keep-editing'));
    refuseProgramme = false;
    fireEvent.click(screen.getByTestId('p3-new-retry'));
    await waitFor(() => expect(where()).not.toContain('/create'), SLOW);
    oneDraft();
  }, 12000);

  it('a save that stalls ends with Try again instead of staying busy for ever', async () => {
    await fromKinds();
    await phoneBack();
    await screen.findByTestId('p3-ask-next');
    const real = globalThis.setTimeout;
    // the 20 s limit, at test speed
    const spy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((f: () => void, ms?: number) => real(f, ms === 20000 ? 300 : ms)) as never);
    stall = true;
    await phoneBack();
    await screen.findByTestId('p3-new-retry', undefined, SLOW);
    stall = false;
    spy.mockRestore();
    fireEvent.click(screen.getByTestId('p3-new-retry'));
    await waitFor(() => expect(where()).not.toContain('/create'), SLOW);
    oneDraft();
  }, 12000);

  it('a second phone Back while saving stays on the screen: one save', async () => {
    await fromKinds();
    await phoneBack();
    await screen.findByTestId('p3-ask-next');
    expect(where()).toContain('step=1');
    expect(guards()).toBe(1);
    slow = { command: 300, read: 0 };
    await phoneBack();
    await phoneBack();
    expect(where()).toContain('/create');
    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
    expect(programmes()).toHaveLength(1);
    oneDraft();
  }, 12000);
});
