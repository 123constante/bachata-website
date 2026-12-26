// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// B80: another kind of night keeps what was typed and the same server draft. P761: Back on a saved draft saves it all, as Cancel does.
const rpc = vi.hoisted(() => vi.fn());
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
import { COPY, blankCreate, changeKind, dateStays, parseStoredDraft, withFirstDate, type CreateDraft, type CreateKind } from '../model';
import { forgetServerFormat } from '../useCreateSave';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { target_id: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } };
type Row = { id: string; occurrence_date: string; lifecycle_status: string; version: number };
/** The draft as prod keeps it (format rules, the one-date row, move a date), read from the admin functions 2026-12-26. */
const srv = { version: 0, format: '', rule: null as unknown, rows: [] as Row[] };
let sent: Env[] = [];
let collapses: Env[] = [];
let refused = 0;
let moves = 0;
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
    const day = payload.default_start_date;
    if (srv.format === 'one_off' && typeof day === 'string') srv.rows = [{ id: 'first', occurrence_date: day, lifecycle_status: 'scheduled', version: 1 }];
  }
  if (kind === 'series.set_recurrence') srv.rule = payload;
  if (kind === 'series.add_date') srv.rows.push({ id: `row-${payload.date}`, occurrence_date: String(payload.date), lifecycle_status: 'scheduled', version: 1 });
  return ok();
}

beforeEach(() => {
  Object.assign(srv, { version: 0, format: '', rule: null, rows: [] });
  sent = []; collapses = []; refused = 0; moves = 0; slow = { command: 0, read: 0 };
  window.sessionStorage.clear();
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5') {
      const answer = srv.version
        ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: srv.version, format: srv.format, recurrence_rule: srv.rule }, srv.rows.map((r) => ({ ...r }))), error: null }
        : { data: null, error: { message: 'not found' } };
      await wait(slow.read);
      return answer;
    }
    if (fn === 'admin_collapse_series_to_one_off_p5') {
      const e = args.p_envelope!;
      collapses.push(e);
      const keep = srv.rows.find((r) => r.id === e.command.payload.survivor_occurrence_id && r.lifecycle_status === 'scheduled');
      if (!keep || srv.format === 'one_off' || e.expected_version !== srv.version) return refuse('invalid_payload');
      Object.assign(srv, { format: 'one_off', rule: null, rows: [keep] });
      return ok();
    }
    if (fn === 'occurrence_command_p5') {
      const e = args.p_envelope!;
      const row = srv.rows.find((r) => r.id === e.target_id);
      if (e.command.kind !== 'occurrence.move_date' || row?.lifecycle_status !== 'scheduled' || e.expected_version !== row.version) return refuse('invalid_transition');
      if (srv.rows.some((r) => r.occurrence_date === e.command.payload.to_date)) return refuse('invalid_transition: date_taken');
      moves += 1; row.version += 1; row.occurrence_date = String(e.command.payload.to_date);
      return ok();
    }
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
const dates = () => srv.rows.map((r) => r.occurrence_date);

async function savedDraft(kind: CreateKind) {
  open(kind);
  await type('Salsa Saturday');
  await date('2026-12-05');
  await waitFor(() => expect(where()).toContain('sid='), SLOW);
}
/** Back from step 2 to the kinds. */
async function toKinds() {
  fireEvent.click(screen.getByTestId('org-back'));
  await screen.findByTestId('p3-new-kind-one_date');
}
async function pickKind(kind: CreateKind) {
  await toKinds();
  fireEvent.click(screen.getByTestId(`p3-new-kind-${kind}`));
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
    await waitFor(() => expect((screen.getByTestId('p3-new-kind-weekly') as HTMLButtonElement).disabled).toBe(true));
    await waitFor(() => expect(where()).toBe(P3_PATHS.events), SLOW);
  });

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
    expect(dates()).toEqual(['2026-12-11']);
    expect(moves).toBe(1);
    expect(refused).toBe(0);
    oneDraft();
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
