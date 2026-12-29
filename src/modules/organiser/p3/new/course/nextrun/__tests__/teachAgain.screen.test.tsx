// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SHAPES, item, occ, program, weekly, wsRaw } from '@/modules/organiser/p3/screens/__tests__/wsFixtures';

/* The whole flow over a made-up site: only supabase.rpc is stood in for. The last class on now is Wed 25 Nov 2026. */
type Args = Record<string, unknown>;
const { rpc, home } = vi.hoisted(() => ({ rpc: vi.fn(), home: { role: 'owner' as string | null } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, auth: {}, from: vi.fn() } }));
vi.mock('@/modules/organiser/shared/selfServeApi', async (orig) => ({ ...(await orig<typeof import('@/modules/organiser/shared/selfServeApi')>()), linkedOrganiserIds: () => ['org-1'] }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-10-25', londonMinutesOfDay: () => 720 }));
vi.mock('@/modules/organiser/shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/p3/events/raffle/RaffleParts', () => ({ useRaffleNights: () => ({ all: null }) }));
vi.mock('@/modules/organiser/p3/data/useP3Data', () => ({
  useP3Home: () => (home.role === null ? { data: undefined, isError: false, refetch: vi.fn() } : { data: { organisers: [{ id: 'org-1', name: 'Example', role: home.role, series: [{ id: 'ser-1', format: 'course' }] }] }, isError: false }),
}));
vi.mock('../../coursePreview', () => ({ default: ({ nextDates }: { nextDates: string[] }) => <p data-testid="preview">{nextDates.join()}</p> }));
import { AllDatesScreen } from '@/modules/organiser/p3/screens/AllDatesScreen';
import { FinishedBlock } from '@/modules/organiser/p3/r4/MatchStates';
import { TeachAgainFlow } from '../TeachAgainFlow';

const PROG = program([item('c', 'class', 'Week by week', '19:30', '20:30', [['Ana Example', 'teaching']])]);
const course = (series: Args = {}) => ({ ...wsRaw({ name: 'Example course', format: 'course', category: 'class', ...series }, PROG, weekly('2026-10-07', 8).map((d) => occ(d))) });
let shape: Args;
let sent: Args[];
let answer: () => Promise<{ data: unknown; error: unknown }>;
const OK = async () => ({ data: { ok: true, already_saved: false, classes: 8, first_date: '2026-12-02', last_date: '2027-01-20' }, error: null });
const refuse = (message: string) => async () => ({ data: null, error: { message, code: 'P0001' } });

beforeEach(() => {
  localStorage.clear();
  window.scrollTo = vi.fn() as never;
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  home.role = 'owner';
  shape = course();
  sent = [];
  answer = OK;
  rpc.mockReset();
  rpc.mockImplementation(async (name: string, args: Args) => {
    if (name === 'admin_event_workspace_p5') return { data: shape, error: null };
    if (name === 'organiser_teach_course_again_v1') { sent.push(args); return answer(); }
    return { data: null, error: null };
  });
});
afterEach(cleanup);

const Where = () => <p data-testid="where">{useLocation().pathname + useLocation().search}</p>;
function open(at: 'dates' | 'again' = 'again') {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/account/p3/events/ser-1/${at}`]}>
        <Routes>
          <Route path="/account/p3/events/:seriesId/dates" element={<AllDatesScreen />} />
          <Route path="/account/p3/events/:seriesId/again" element={<TeachAgainFlow />} />
          <Route path="*" element={null} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
async function toLook() {
  await screen.findByTestId('next-step-1');
  tap('Every week');
  type('First class', '2026-12-02');
  tap('Next');
  await screen.findByTestId('next-step-2');
  type('Whole course', '85');
  tap('Next');
  await screen.findByTestId('next-look');
}
const save = () => tap(/Save new dates|Try again/);

describe('the entry', () => {
  it.each([
    ['live, owner', 'owner', {}, 'on'], ['live, manager', 'manager', {}, 'on'], ['ended', 'owner', { lifecycle_status: 'ended' }, 'on'],
    ['paused', 'owner', { lifecycle_status: 'paused' }, 'Restart the course first.'], ['draft', 'owner', { lifecycle_status: 'draft' }, 'Put the course live first.'],
    ['a helper', 'helper', {}, 'none'], ['role not known yet', null, {}, 'none'],
  ])('%s', async (_n, role, series, want) => {
    home.role = role;
    shape = course(series);
    open('dates');
    await screen.findByTestId('p3-all-dates-screen');
    const b = screen.queryByTestId('next-entry') as HTMLButtonElement | null;
    if (want === 'none') { expect(b).toBeNull(); expect(screen.queryByTestId('next-why')).toBeNull(); return; }
    expect(b?.textContent).toBe('Teach this course again');
    expect(b?.disabled).toBe(want !== 'on');
    if (want === 'on') { fireEvent.click(b!); await screen.findByTestId('next-step-1'); } else expect(screen.getByTestId('next-why').textContent).toBe(want);
  });
  it('a weekly event keeps Add a date', async () => {
    shape = SHAPES.weekly as unknown as Args;
    open('dates');
    await screen.findByTestId('p3-add-date');
    expect(screen.queryByTestId('next-entry')).toBeNull();
  });
  it('the address on its own is no way round: a helper and a paused course land on All dates', async () => {
    home.role = 'helper';
    open();
    await screen.findByTestId('p3-all-dates-screen');
    cleanup();
    home.role = 'owner';
    shape = course({ lifecycle_status: 'paused' });
    open();
    await screen.findByTestId('p3-all-dates-screen');
  });
  it('the finished block: a course gets it as the main button; another event keeps Add an event', () => {
    const block = (id: string) => render(
      <QueryClientProvider client={new QueryClient()}><MemoryRouter>
        <FinishedBlock id={id} name="Example course" canRestart onLive={vi.fn()} onAdd={vi.fn()} onPast={vi.fn()} store={{ keyFor: () => 'k', done: vi.fn(), errors: {}, setError: vi.fn() }} />
      </MemoryRouter></QueryClientProvider>);
    block('ser-1');
    expect(screen.getByTestId('next-entry')).toBeTruthy();
    expect(screen.queryByTestId('r4me-fin-add')).toBeNull();
    cleanup();
    block('other');
    expect(screen.queryByTestId('next-entry')).toBeNull();
    expect(screen.getByTestId('r4me-fin-add')).toBeTruthy();
  });
});

describe('the flow', () => {
  it('dates, price, look, done: one call, however often it is tapped, and no "run" on any screen', async () => {
    let release = () => {};
    answer = () => new Promise((ok) => { release = () => void OK().then(ok); });
    open();
    await toLook();
    expect((await screen.findByTestId('preview')).textContent).toMatch(/^2026-12-02,.*2027-01-20$/);
    expect(document.body.textContent).not.toMatch(/\bruns?\b/i);
    const b = screen.getByRole('button', { name: 'Save new dates' });
    fireEvent.click(b);
    fireEvent.click(b);
    await waitFor(() => expect(sent).toHaveLength(1));
    release();
    const done = await screen.findByTestId('next-done');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ p_series_id: 'ser-1', p_payload: { classes: 8, pattern: 'weekly', first_date: '2026-12-02', skip_dates: [] } });
    expect(done.textContent).toContain('8 classes \u00b7 Wed 2 Dec to Wed 20 Jan');
    expect(done.textContent).toContain('\u00a385 for the whole course');
    expect(done.textContent).not.toMatch(/undo|not twice/i);
    expect(localStorage.getItem('org-course:again:u1:ser-1')).toBeNull();
  });
  it('a typed price says it also shows for the classes on now', async () => {
    open();
    await screen.findByTestId('next-step-1');
    tap('Every week');
    type('First class', '2026-12-02');
    tap('Next');
    await screen.findByTestId('next-step-2');
    const line = 'This price also shows for the classes on now.';
    expect(screen.queryByText(line)).toBeNull();
    type('Whole course', '85');
    expect(screen.getByText(line)).toBeTruthy();
  });

  it('saved before: once, not twice', async () => {
    answer = async () => ({ data: { ok: true, already_saved: true, classes: 8, first_date: '2026-12-02', last_date: '2027-01-20' }, error: null });
    open();
    await toLook();
    save();
    expect((await screen.findByTestId('next-done')).textContent).toContain('It was already saved. Your new dates are there once, not twice.');
  });
  it('refused: the words, typing kept, the same key again, also after a reload; a change makes a new key', async () => {
    answer = refuse('something_new: SERVER TEXT');
    open();
    await toLook();
    save();
    await screen.findByText('Could not save. Nothing changed. What you typed is kept.');
    expect(document.body.textContent).not.toContain('SERVER TEXT');
    save();
    await waitFor(() => expect(sent).toHaveLength(2));
    cleanup();
    open();
    await screen.findByTestId('next-look');
    save();
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(new Set(sent.map((s) => s.p_idempotency_key)).size).toBe(1);
    await screen.findByRole('button', { name: 'Try again' });
    tap(/Back$/);
    expect((screen.getByLabelText('Whole course') as HTMLInputElement).value).toBe('85');
    type('Whole course', '90');
    tap('Next');
    await screen.findByTestId('next-look');
    save();
    await waitFor(() => expect(sent).toHaveLength(4));
    expect(sent[3].p_idempotency_key).not.toBe(sent[0].p_idempotency_key);
  });
  it('a date the site refuses opens the dates with its words', async () => {
    answer = refuse('invalid_payload: dates_not_after_last: x');
    open();
    await toLook();
    save();
    expect((await screen.findByTestId('next-step-1')).textContent).toContain('Pick a later date.');
    expect((screen.getByLabelText('First class') as HTMLInputElement).value).toBe('2026-12-02');
  });
  it('signed out: the sign-in message; coming back opens the same step', async () => {
    answer = refuse('permission denied for function organiser_teach_course_again_v1');
    open();
    await toLook();
    save();
    fireEvent.click(await screen.findByRole('button', { name: /sign in/i }));
    expect(screen.getByTestId('where').textContent).toContain(encodeURIComponent('/account/p3/events/ser-1/again'));
    cleanup();
    open();
    await screen.findByTestId('next-look');
  });
  it('profile not finished: the questions open, typing kept', async () => {
    answer = refuse('onboarding_incomplete: x');
    open();
    await toLook();
    save();
    await waitFor(() => expect(screen.getByTestId('where').textContent).toContain('at=review'));
    expect(localStorage.getItem('org-course:again:u1:ser-1')).toContain('"85"');
  });
  it('no signal: Not saved yet, nothing sent', async () => {
    const line = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      open();
      await toLook();
      expect(screen.getByText('Not saved yet')).toBeTruthy();
      save();
      expect(sent).toHaveLength(0);
    } finally { line.mockRestore(); }
  });
  it('too early, or past 30 coming dates: said at once, and Next stays', async () => {
    shape = { ...course(), ...{ occurrences: weekly('2026-10-28', 25).map((d) => occ(d)).reverse() } };
    open();
    await screen.findByTestId('next-step-1');
    tap('Every week');
    type('First class', '2027-04-14');
    expect(screen.getByText('The last class is Wed 14 Apr. Pick a later date.')).toBeTruthy();
    type('First class', '2027-04-21');
    expect(screen.getByRole('alert').textContent).toBe('That is more than 30 dates coming. Pick fewer classes.');
    tap('Try again');
    expect(screen.getByTestId('next-step-1')).toBeTruthy();
    for (let i = 0; i < 11; i += 1) tap('One class fewer');
    tap('Next');
    await screen.findByTestId('next-step-2');
  });
});
