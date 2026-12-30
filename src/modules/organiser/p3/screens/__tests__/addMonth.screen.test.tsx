// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, focusManager, type DefaultOptions } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SHAPES, occ, program, item, weekly, wsRaw } from './wsFixtures';

/*
 * Courses now offer "Teach this course again" on All dates (nextrun/), so the sheet is opened by a
 * small host here, with the state All dates used to hold for it. Everything below the host is real.
 *
 * Add next month through the REAL send path (host -> AddMonthSheet -> useSendPlan ->
 * runAddNextBlock); only supabase.rpc is stood in for. TODAY 2026-10-25; the course fixture
 * runs 8 Wednesdays from 2026-10-07 (last 2026-11-25), so the default first class is 2026-12-02.
 */

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, auth: {}, from: vi.fn() } }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-10-25' }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ isPending: true, data: undefined }) }));

import { useEffect, useState } from 'react';
import type { EventWorkspace } from '../../../events/eventModel';
import { MONTH_COPY, monthAccess, type MonthDraft } from '../../model';
import { AddMonthSheet, dropMonthDraft, firstMonthDraft, keptMonthDraft } from '../AddMonthSheet';
import { AllDatesScreen } from '../AllDatesScreen';
import { WorkspaceGate } from '../EventPage';
import { useToast } from '../Toast';
import { flags } from '@/lib/featureFlags';

afterEach(cleanup);

type Call = Record<string, unknown>;
let shape: Record<string, unknown>;
let calls: Call[];
let reads: number;
let answer: (args: Call) => Promise<{ data: unknown; error: unknown }>;
const ok = async () => ({ data: { ok: true, block_no: 2, new_version: 8 }, error: null });

const PROG = program([item('c', 'class', 'Week by week', '19:00', '20:00', [['Lena Ortiz', 'teaching']])]);
const course = (series: Record<string, unknown> = {}, dates = weekly('2026-10-07', 8).map((d) => occ(d))) =>
  wsRaw({ name: 'Beginners Course', format: 'course', category: 'class', course_total_sessions: 4, ...series }, PROG, dates);

beforeEach(() => {
  shape = course();
  calls = [];
  reads = 0;
  answer = ok;
  window.sessionStorage.clear();
  rpc.mockReset();
  rpc.mockImplementation(async (name: string, args: Call) => {
    if (name === 'admin_event_workspace_p5') { reads++; return { data: shape, error: null }; }
    if (name === 'owner_add_next_block_v1') { calls.push(args); return answer(args); }
    return { data: null, error: null };
  });
});

function Host({ ws }: { ws: EventWorkspace }) {
  const { id, version, lifecycle_status } = ws.series;
  const toast = useToast(id, version);
  const month = monthAccess(lifecycle_status);
  const [kept] = useState(() => keptMonthDraft(id));
  const [open, setOpen] = useState(!!kept);
  const [draft, setDraft] = useState<MonthDraft | null>(kept);
  useEffect(() => { if (kept) dropMonthDraft(id); }, [kept, id]);
  return (
    <>
      {month.can ? <button type="button" onClick={() => { if (!draft) setDraft(firstMonthDraft(ws, '2026-10-25')); setOpen(true); }} data-testid="p3-add-month">{MONTH_COPY.button}</button> : <p>{month.why}</p>}
      {open && draft && (
        <AddMonthSheet ws={ws} today="2026-10-25" draft={draft} onDraft={setDraft} onClose={() => setOpen(false)}
          onAdded={(n) => { setOpen(false); setDraft(null); toast.show({ text: MONTH_COPY.done(n), undo: null }); }} />
      )}
      {toast.node}
    </>
  );
}
const SheetHost = () => <WorkspaceGate>{(ws) => <Host ws={ws} />}</WorkspaceGate>;

function show(queries: DefaultOptions['queries'] = { retry: false }, el = <AllDatesScreen />) {
  const qc = new QueryClient({ defaultOptions: { queries } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/account/p3/events/ser-1/dates']}>
        <Routes><Route path="/account/p3/events/:seriesId/dates" element={el} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const btn = (id: string) => screen.getByTestId(id) as HTMLButtonElement;
async function openSheet(queries?: DefaultOptions['queries']) {
  show(queries, <SheetHost />);
  await waitFor(() => screen.getByTestId('p3-add-month'));
  fireEvent.click(btn('p3-add-month'));
}

describe('All dates foot, by situation', () => {
  // The button itself, by role and state: nextrun/__tests__/teachAgain.screen.test.tsx
  it('a course has no Add next month and no Add a date; the role is not known yet, so nothing else either', async () => {
    show();
    await waitFor(() => screen.getByTestId('p3-all-dates-screen'));
    for (const id of ['p3-add-date', 'p3-add-month', 'next-entry', 'next-why']) expect(screen.queryByTestId(id)).toBeNull();
  });
  it('a weekly event keeps Add a date and has no Add next month', async () => {
    shape = SHAPES.weekly;
    show();
    await waitFor(() => screen.getByTestId('p3-add-date'));
    expect(screen.queryByTestId('p3-add-month')).toBeNull();
    expect(screen.queryByTestId('next-entry')).toBeNull();
  });
  it('course rows read Class n of N inside the block; a cancelled class is not counted; Done rows keep Done', async () => {
    shape = course({}, [...weekly('2026-10-07', 8).map((d) => (d === '2026-11-04' ? occ(d, 'cancelled') : occ(d))), occ('2026-12-02', 'scheduled', { block_no: 2 })]);
    show();
    await waitFor(() => screen.getAllByTestId('p3-date-row'));
    const text = screen.getAllByTestId('p3-date-row').map((r) => r.textContent);
    expect(text[0]).toContain('Class 4 of 7'); // 28 Oct: 3 done before it, 4 Nov cancelled
    expect(text.some((t) => t?.includes('Class 1 of 1'))).toBe(true);
    fireEvent.click(btn('p3-filter-past'));
    expect(screen.getAllByTestId('p3-date-row').every((r) => !/Class \d/.test(r.textContent ?? ''))).toBe(true);
  });
});

describe('the sheet', () => {
  it('defaults, preview, one save with one key; Adding… while sending; success closes it with the note', async () => {
    let release: () => void = () => {};
    answer = () => new Promise((r) => { release = () => r({ data: { ok: true }, error: null }); });
    await openSheet();
    expect((screen.getByTestId('p3-month-first') as HTMLInputElement).value).toBe('2026-12-02');
    expect(screen.getByTestId('p3-month-count').textContent).toBe('4');
    expect(screen.getByTestId('p3-month-intro').textContent).toBe('Classes repeat weekly, 7pm to 8pm, like this month. Pick the first date and how many. Dancers see nothing until you tap Add.');
    expect(screen.getByTestId('p3-month-preview').textContent).toContain('Class 4 of 4 \u00b7 Wednesday 23 December');
    expect(btn('p3-month-go').textContent).toBe('Add 4 classes');
    fireEvent.click(btn('p3-month-go'));
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(btn('p3-month-go').textContent).toBe('Adding\u2026'));
    expect(btn('p3-month-go').disabled).toBe(true);
    await act(async () => { release(); });
    await waitFor(() => screen.getByTestId('p3-toast'));
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ p_first_date: '2026-12-02', p_count: 4, p_skip: [], p_envelope: { target_id: 'ser-1', expected_version: 7 } });
    expect(screen.getByTestId('p3-toast').textContent).toContain('4 classes added');
    expect(screen.queryByTestId('p3-month-go')).toBeNull();
  });

  it('1 class: singular words; the 16 cap refuses the seventeenth', async () => {
    shape = course({ course_total_sessions: 16 });
    await openSheet();
    fireEvent.click(btn('p3-month-plus'));
    expect(screen.getByTestId('p3-month-count').textContent).toBe('16');
    expect(screen.getByTestId('p3-month-error').textContent).toBe('A course can have 16 classes at most.');
    for (let i = 0; i < 15; i++) fireEvent.click(btn('p3-month-minus'));
    expect(btn('p3-month-go').textContent).toBe('Add 1 class');
    expect(btn('p3-month-minus').disabled).toBe(true);
  });

  it('a past first date is refused before sending', async () => {
    await openSheet();
    fireEvent.change(screen.getByTestId('p3-month-first'), { target: { value: '2026-10-21' } });
    expect(screen.getByTestId('p3-month-error').textContent).toBe('Wednesday 21 October has passed. Pick today or later.');
    expect(btn('p3-month-go').disabled).toBe(true);
  });

  it('a date that exists: Skip this date drops it; changing the count clears skips', async () => {
    await openSheet();
    fireEvent.change(screen.getByTestId('p3-month-first'), { target: { value: '2026-11-18' } });
    expect(screen.getByTestId('p3-month-error').textContent).toBe('Wednesday 18 November already has a date.');
    fireEvent.click(btn('p3-month-skip'));
    fireEvent.click(btn('p3-month-skip')); // 25 Nov too
    expect(screen.queryByTestId('p3-month-error')).toBeNull();
    expect(screen.getByTestId('p3-month-preview').textContent).toContain('Class 2 of 2');
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].p_skip).toEqual(['2026-11-18', '2026-11-25']);
  });

  it.each([
    ['no signal', () => Promise.reject(new TypeError('Failed to fetch')), 'Not added. No signal. Your changes are kept.', 'p3-month-go', 'Try again'],
    ['edited elsewhere', async () => ({ data: null, error: { message: 'version_conflict: expected 7 found 8', code: 'P0001' } }), 'Not added. Someone else just changed this course. Your changes are kept. Check them, then tap Add again.', 'p3-month-go', 'Add 3 classes'],
    ['signed out', async () => ({ data: null, error: { message: 'permission_denied: authentication_required', code: 'P0001' } }), 'Not added. You were signed out. Your changes are kept.', 'p3-month-signin', 'Sign in again'],
    ['date cap', async () => ({ data: null, error: { message: 'invalid_transition: date_cap: the block would add 1 instead of 3', code: 'P0001' } }), 'No date can be added or brought back while 30 or more dates are coming up. Cancel or remove one first.', 'p3-month-go', 'Add 3 classes'],
  ] as const)('%s: nothing added, typed input kept, course re-read first', async (_n, fail, text, button, words) => {
    answer = fail as typeof answer;
    await openSheet();
    fireEvent.click(btn('p3-month-minus'));
    fireEvent.change(screen.getByTestId('p3-month-first'), { target: { value: '2026-12-09' } });
    const before = reads;
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(screen.getByTestId('p3-month-error').textContent).toBe(text));
    // signed out: add() does not re-read; the one read is useSendPlan's invalidation, cancelled by add()
    if (_n === 'signed out') expect(reads).toBe(before + 1);
    else if (_n !== 'no signal') expect(reads).toBeGreaterThan(before);
    expect((screen.getByTestId('p3-month-first') as HTMLInputElement).value).toBe('2026-12-09');
    expect(screen.getByTestId('p3-month-count').textContent).toBe('3');
    expect(btn(button).textContent).toBe(words);
  });

  it('signed out, and the course read is refused too: the sheet stays with Sign in again', async () => {
    let signedOut = false;
    const base = rpc.getMockImplementation()!;
    rpc.mockImplementation(async (name: string, args: Call) =>
      signedOut && name === 'admin_event_workspace_p5'
        ? { data: null, error: { message: 'permission denied for function admin_event_workspace_p5', code: '42501' } }
        : base(name, args));
    answer = async () => { signedOut = true; return { data: null, error: { message: 'permission_denied: authentication_required', code: 'P0001' } }; };
    await openSheet();
    fireEvent.change(screen.getByTestId('p3-month-first'), { target: { value: '2026-11-25' } });
    fireEvent.click(btn('p3-month-minus'));
    fireEvent.click(btn('p3-month-skip'));
    fireEvent.click(btn('p3-month-go'));
    await act(() => new Promise((r) => setTimeout(r, 50))); // let every re-read settle
    expect(screen.queryByTestId('p3-event-error')).toBeNull();
    expect(screen.queryByText('We couldn\u2019t load this event')).toBeNull();
    expect(screen.getByTestId('p3-month-error').textContent).toBe('Not added. You were signed out. Your changes are kept.');
    expect(btn('p3-month-signin').textContent).toBe('Sign in again');
    expect((screen.getByTestId('p3-month-first') as HTMLInputElement).value).toBe('2026-11-25');
    expect(screen.getByTestId('p3-month-count').textContent).toBe('3');
    expect(screen.getByTestId('p3-month-preview').textContent).toBe('Class 1 of 2 \u00b7 Wednesday 2 DecemberClass 2 of 2 \u00b7 Wednesday 9 December');
  });

  it('signed out, then back to the tab: the failed re-read keeps the sheet, and the draft is already stored', async () => {
    let signedOut = false;
    let refused = 0;
    const base = rpc.getMockImplementation()!;
    rpc.mockImplementation(async (name: string, args: Call) => {
      if (!signedOut || name !== 'admin_event_workspace_p5') return base(name, args);
      refused++;
      return { data: null, error: { message: 'permission denied for function admin_event_workspace_p5', code: '42501' } };
    });
    answer = async () => { signedOut = true; return { data: null, error: { message: 'permission_denied: authentication_required', code: 'P0001' } }; };
    // the live client's defaults (App.tsx createQueryClient), the retry without its wait
    await openSheet({ staleTime: 60_000, retry: 1, retryDelay: 0, refetchOnWindowFocus: true });
    fireEvent.change(screen.getByTestId('p3-month-first'), { target: { value: '2026-12-09' } });
    fireEvent.click(btn('p3-month-minus'));
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => screen.getByTestId('p3-month-signin'));
    // stored without tapping "Sign in again", so an auth redirect keeps it
    expect(JSON.parse(window.sessionStorage.getItem('p3-add-month:ser-1')!)).toEqual({ first: '2026-12-09', count: 3, skip: [] });
    const before = refused;
    try {
      await act(async () => { focusManager.setFocused(false); focusManager.setFocused(true); await new Promise((r) => setTimeout(r, 50)); });
    } finally {
      focusManager.setFocused(undefined);
    }
    expect(refused).toBe(before + 2); // the focus refetch and its one retry
    expect(screen.queryByTestId('p3-event-error')).toBeNull();
    expect(screen.getByTestId('p3-month-error').textContent).toBe('Not added. You were signed out. Your changes are kept.');
    expect(btn('p3-month-signin').textContent).toBe('Sign in again');
    expect((screen.getByTestId('p3-month-first') as HTMLInputElement).value).toBe('2026-12-09');
    expect(screen.getByTestId('p3-month-count').textContent).toBe('3');
  });

  it('no signal during Add, then the re-read fails with no signal too: the sheet stays, and Add again sends the same key', async () => {
    let offline = false;
    const base = rpc.getMockImplementation()!;
    rpc.mockImplementation(async (name: string, args: Call) => {
      if (offline && name === 'admin_event_workspace_p5') throw new TypeError('Failed to fetch');
      return base(name, args);
    });
    let n = 0;
    answer = () => { if (n++ === 0) { offline = true; return Promise.reject(new TypeError('Failed to fetch')); } return ok(); };
    await openSheet({ staleTime: 60_000, retry: false, refetchOnWindowFocus: true });
    fireEvent.change(screen.getByTestId('p3-month-first'), { target: { value: '2026-12-09' } });
    fireEvent.click(btn('p3-month-minus'));
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(screen.getByTestId('p3-month-error').textContent).toBe('Not added. No signal. Your changes are kept.'));
    try {
      await act(async () => { focusManager.setFocused(false); focusManager.setFocused(true); await new Promise((r) => setTimeout(r, 50)); });
    } finally {
      focusManager.setFocused(undefined);
    }
    expect(screen.queryByTestId('p3-event-error')).toBeNull();
    expect(screen.getByTestId('p3-month-error').textContent).toBe('Not added. No signal. Your changes are kept.');
    expect((screen.getByTestId('p3-month-first') as HTMLInputElement).value).toBe('2026-12-09');
    expect(screen.getByTestId('p3-month-count').textContent).toBe('3');
    offline = false;
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => screen.getByTestId('p3-toast'));
    expect(calls).toHaveLength(2);
    const key = (c: Call) => (c.p_envelope as Call).idempotency_key;
    expect(key(calls[1])).toBe(key(calls[0]));
  });

  it('signed out, then signed in again and added: no stored draft is left behind', async () => {
    let n = 0;
    answer = () => (n++ === 0 ? Promise.resolve({ data: null, error: { message: 'permission_denied: authentication_required', code: 'P0001' } }) : ok());
    await openSheet();
    fireEvent.click(btn('p3-month-minus'));
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => screen.getByTestId('p3-month-signin'));
    expect(window.sessionStorage.getItem('p3-add-month:ser-1')).not.toBeNull();
    fireEvent.click(btn('p3-month-minus')); // the session came back: a change clears the note and Add shows again
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => screen.getByTestId('p3-toast'));
    expect(calls).toHaveLength(2);
    expect(window.sessionStorage.getItem('p3-add-month:ser-1')).toBeNull();
  });

  it('offline retry reuses the key; a change makes a new one', async () => {
    let n = 0;
    answer = () => (n++ < 2 ? Promise.reject(new TypeError('Failed to fetch')) : ok());
    await openSheet();
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => screen.getByText('Try again'));
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(calls).toHaveLength(2));
    await waitFor(() => screen.getByText('Try again'));
    fireEvent.click(btn('p3-month-plus'));
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(calls).toHaveLength(3));
    const key = (c: Call) => (c.p_envelope as Call).idempotency_key;
    expect(key(calls[0])).toBe(key(calls[1]));
    expect(key(calls[2])).not.toBe(key(calls[0]));
  });

  it('paused while the sheet is open: the server refuses, the re-read hides the button', async () => {
    answer = async () => { shape = course({ lifecycle_status: 'paused' }); return { data: null, error: { message: 'invalid_transition: paused', code: 'P0001' } }; };
    await openSheet();
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(screen.getAllByText('Make the course live again to add next month.').length).toBeGreaterThan(0));
    expect(screen.queryByTestId('p3-month-go')).toBeNull();
    expect(screen.queryByTestId('p3-add-month')).toBeNull();
  });

  it('date taken by the server: same note with Skip this date', async () => {
    answer = async () => ({ data: null, error: { message: 'date_taken: 2026-12-09', code: 'P0001' } });
    await openSheet();
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(screen.getByTestId('p3-month-error').textContent).toBe('Wednesday 9 December already has a date.'));
    fireEvent.click(btn('p3-month-skip'));
    expect(screen.queryByTestId('p3-month-error')).toBeNull();
  });

  it('stale sheet: a version conflict over a date added elsewhere shows the taken date with Skip this date', async () => {
    answer = async () => {
      shape = course({}, [...weekly('2026-10-07', 8), '2026-12-16'].map((d) => occ(d)));
      return { data: null, error: { message: 'version_conflict: expected 1, got 2', code: 'P0001' } };
    };
    await openSheet();
    fireEvent.click(btn('p3-month-minus'));
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(screen.getByTestId('p3-month-error').textContent).toBe('Wednesday 16 December already has a date.'));
    expect(btn('p3-month-go').disabled).toBe(true);
    fireEvent.click(btn('p3-month-skip'));
    expect(screen.queryByTestId('p3-month-error')).toBeNull();
    expect(screen.queryByTestId('p3-month-skip')).toBeNull();
    expect(btn('p3-month-go').disabled).toBe(false);
    expect(btn('p3-month-go').textContent).toBe('Add 2 classes');
    expect((screen.getByTestId('p3-month-first') as HTMLInputElement).value).toBe('2026-12-02');
    expect(screen.getByTestId('p3-month-count').textContent).toBe('3');
  });

  it('stale sheet with an earlier skip: the earlier skip is kept and the new clash offered', async () => {
    answer = async () => {
      shape = course({}, [...weekly('2026-10-07', 8), '2026-12-09'].map((d) => occ(d)));
      return { data: null, error: { message: 'version_conflict: expected 1, got 2', code: 'P0001' } };
    };
    await openSheet();
    fireEvent.change(screen.getByTestId('p3-month-first'), { target: { value: '2026-11-25' } });
    fireEvent.click(btn('p3-month-skip'));
    fireEvent.click(btn('p3-month-go'));
    await waitFor(() => expect(screen.getByTestId('p3-month-error').textContent).toBe('Wednesday 9 December already has a date.'));
    fireEvent.click(btn('p3-month-skip'));
    expect(screen.queryByTestId('p3-month-error')).toBeNull();
    expect(screen.getByTestId('p3-month-preview').textContent).toBe('Class 1 of 2 \u00b7 Wednesday 2 DecemberClass 2 of 2 \u00b7 Wednesday 16 December');
  });

  it('Close then re-open keeps the typed draft', async () => {
    await openSheet();
    fireEvent.click(btn('p3-month-plus'));
    fireEvent.change(screen.getByTestId('p3-month-first'), { target: { value: '2026-12-16' } });
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    fireEvent.click(btn('p3-add-month'));
    expect((screen.getByTestId('p3-month-first') as HTMLInputElement).value).toBe('2026-12-16');
    expect(screen.getByTestId('p3-month-count').textContent).toBe('5');
  });

  it('sign-in round trip keeps date, count and skips', async () => {
    answer = async () => ({ data: null, error: { message: 'permission_denied: authentication_required', code: 'P0001' } });
    const assign = vi.fn();
    const loc = window.location;
    Object.defineProperty(window, 'location', { configurable: true, value: { ...loc, pathname: '/account/p3/events/ser-1/dates', assign } });
    try {
      await openSheet();
      fireEvent.change(screen.getByTestId('p3-month-first'), { target: { value: '2026-11-25' } });
      fireEvent.click(btn('p3-month-minus'));
      fireEvent.click(btn('p3-month-skip'));
      fireEvent.click(btn('p3-month-go'));
      await waitFor(() => screen.getByTestId('p3-month-signin'));
      fireEvent.click(btn('p3-month-signin'));
      expect(assign).toHaveBeenCalledWith(`/auth?returnTo=${encodeURIComponent('/account/p3/events/ser-1/dates?addMonth=1')}`);
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: loc });
    }
    cleanup();
    show(undefined, <SheetHost />);
    await waitFor(() => screen.getByTestId('p3-month-first'));
    expect((screen.getByTestId('p3-month-first') as HTMLInputElement).value).toBe('2026-11-25');
    expect(screen.getByTestId('p3-month-count').textContent).toBe('3');
    expect(screen.getByTestId('p3-month-preview').textContent).toBe('Class 1 of 2 \u00b7 Wednesday 2 DecemberClass 2 of 2 \u00b7 Wednesday 9 December');
    expect(screen.queryByTestId('p3-month-error')).toBeNull();
  });
});

describe.each([['kit states', true], ['plain states', false]] as const)('the workspace gate, %s', (_n, kit) => {
  const was = flags.organiserMatchStates;
  beforeEach(() => { (flags as { organiserMatchStates: boolean }).organiserMatchStates = kit; });
  afterEach(() => { (flags as { organiserMatchStates: boolean }).organiserMatchStates = was; });
  const ERRORS = [
    ['access refusal', 'permission_denied: not_owner', 'p3-event-notyours'],
    ['not found', 'series_not_found', 'p3-event-notfound'],
    ['any other failure', 'boom', 'p3-event-error'],
    ['signed out', 'permission_denied: authentication_required', 'p3-event-error'],
  ] as const;
  const failReads = (message: string) => rpc.mockImplementation(async () => ({ data: null, error: { message, code: 'P0001' } }));

  it.each(ERRORS)('first load, %s: its own screen', async (_e, message, testId) => {
    failReads(message);
    show();
    await waitFor(() => screen.getByTestId(testId));
    expect(screen.queryByTestId('p3-all-dates-screen')).toBeNull();
  });

  it.each(ERRORS)('a re-read over held data, %s', async (name, message, testId) => {
    show({ retry: false });
    await waitFor(() => screen.getByTestId('p3-all-dates-screen'));
    failReads(message);
    try {
      await act(async () => { focusManager.setFocused(false); focusManager.setFocused(true); await new Promise((r) => setTimeout(r, 50)); });
    } finally {
      focusManager.setFocused(undefined);
    }
    // only a refusal or not-found takes the screen away; signed out, no signal or a server error keep it
    if (name === 'signed out' || name === 'any other failure') {
      expect(screen.queryByTestId(testId)).toBeNull();
      expect(screen.getByTestId('p3-all-dates-screen')).toBeTruthy();
    } else await waitFor(() => screen.getByTestId(testId));
  });
});
