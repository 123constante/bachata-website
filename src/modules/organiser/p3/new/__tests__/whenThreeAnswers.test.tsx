// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/*
 * The create page's When sheet: every state of the approved drawing (prototype/when-is-it/screens/create/cases.json),
 * and what its Done does when the save does not reach the server.
 */
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserMatchCreate' || k === 'organiserLookCreate' ? true : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-12-27' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import cases from '../../../../../../prototype/when-is-it/screens/create/cases.json';
import { NewNightPage } from '../NewNightPage';
import { DATES_MAX, DRAFT_STORE_KEY, blankCreate, changeKind, kindInfo, withFirstDate, type CreateDraft, type CreateKind } from '../model';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Cmd = { kind: string; payload: Record<string, unknown> };
let cmds: Cmd[] = [];
let offline = false;
beforeEach(() => {
  cmds = []; offline = false;
  window.sessionStorage.clear();
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_series_id?: string; p_envelope?: { command: Cmd } }) => {
    if (offline) throw new TypeError('Failed to fetch');
    if (fn === 'admin_event_workspace_p5') return { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: 1 }, []), error: null };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    if (args.p_envelope) cmds.push(args.p_envelope.command);
    return { data: { ok: true, new_version: 1 }, error: null };
  });
});
afterEach(cleanup);

const draftOf = (kind: CreateKind, firstDate: string, extra: Partial<CreateDraft> = {}): CreateDraft =>
  ({ ...withFirstDate(changeKind({ ...blankCreate('one_date', 'sid-when'), name: 'Example Night' }, kind), firstDate), ...extra });
const START: Record<string, CreateDraft> = {
  'when-empty': draftOf('one_date', ''),
  'when-one-night': draftOf('other_dates', '2027-01-09'),
  'when-many-dates': draftOf('other_dates', '2027-01-09', { extraDates: ['2027-01-16', '2027-01-30'] }),
  'when-every-week': draftOf('weekly', '2027-01-09'),
  'when-every-month': draftOf('monthly', '2027-01-16'),
  'when-switch-to-month': draftOf('weekly', '2027-01-09'),
  'when-saved-closes': draftOf('other_dates', '2027-01-09'),
  'when-save-error': draftOf('other_dates', '2027-01-09'),
  'when-past-date': draftOf('other_dates', '2026-12-26'),
  'when-flyer-start': draftOf('other_dates', '2027-01-16', { name: 'Example Flyer Night' }),
};
const ORG = { id: 'org1', name: 'Example Dance Page', slug: null, avatar_url: null, city_id: null, lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] } as never;
const open = (draft: CreateDraft) => {
  window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(draft));
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><Routes><Route path="*" element={<NewNightPage kind={kindInfo(draft.kind)!} organiser={ORG} pageCount={1} />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  );
};
const tap = async (sel: string) => {
  const words = /text-is\("(.+)"\)/.exec(sel)?.[1];
  const el = words ? screen.getByRole('button', { name: words }) : document.querySelector(sel);
  await act(async () => { fireEvent.click(el!); });
};
const text = () => document.body.textContent ?? '';
const stored = () => JSON.parse(window.sessionStorage.getItem(DRAFT_STORE_KEY) ?? '{}') as CreateDraft;
const setDate = (id: string, value: string) => fireEvent.change(screen.getByTestId(id), { target: { value } });

describe('every drawn state', () => {
  it.each(cases as { id: string; taps: string[]; shows: string[]; gone?: string[] }[])('$id', async (c) => {
    open(START[c.id]);
    offline = c.id === 'when-save-error';
    for (const t of c.taps) await tap(t);
    for (const w of c.shows) await waitFor(() => expect(text()).toContain(w), { timeout: 3000 });
    for (const w of c.gone ?? []) await waitFor(() => expect(text()).not.toContain(w), { timeout: 3000 });
  });
});

describe('Done', () => {
  const landed = async () => { open(draftOf('one_date', '2027-01-09')); await screen.findByTestId('nn-saved', undefined, { timeout: 3000 }); };

  it('no signal: says not saved, keeps every choice; Try again sends it once and closes', async () => {
    await landed();
    const before = cmds.length;
    await tap('[data-testid="nn-date"]');
    await tap('button:text-is("Every week")');
    offline = true;
    await tap('[data-testid="nns-done"]');
    expect((await screen.findByTestId('nns-save-error')).textContent).toBe('Not saved. Your choices are still here.');
    expect(screen.getByRole('button', { name: 'Every week' }).getAttribute('aria-pressed')).toBe('true');
    offline = false;
    fireEvent.click(screen.getByTestId('nns-retry'));
    fireEvent.click(screen.getByTestId('nns-retry')); // a repeat press
    await waitFor(() => expect(screen.queryByTestId('nns-sheet-date')).toBeNull());
    const sent = cmds.slice(before);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ kind: 'series.upsert', payload: { format: 'recurring', default_start_date: '2027-01-09' } });
  });

  it('nothing changed: closes and sends nothing', async () => {
    await landed();
    const before = cmds.length;
    await tap('[data-testid="nn-date"]');
    await tap('[data-testid="nns-done"]');
    expect(screen.queryByTestId('nns-sheet-date')).toBeNull();
    expect(cmds).toHaveLength(before);
  });

  it('one picked date is a single night; two are picked dates; a typed date counts without Add', async () => {
    open({ ...draftOf('one_date', '2027-01-09'), name: '' });
    await tap('[data-testid="nn-date"]');
    setDate('nns-date', '2027-01-16');
    await tap('[data-testid="nns-done"]');
    await waitFor(() => expect(stored()).toMatchObject({ kind: 'one_date', firstDate: '2027-01-16', extraDates: [] }));
    await tap('[data-testid="nn-date"]');
    setDate('nns-add-date', '2027-01-09');
    await tap('[data-testid="nns-done"]');
    await waitFor(() => expect(stored()).toMatchObject({ kind: 'other_dates', firstDate: '2027-01-09', extraDates: ['2027-01-16'] }));
  });

  it('a workshop with one date stays a workshop', async () => {
    open({ ...draftOf('workshop', '2027-01-09'), name: '' });
    await tap('[data-testid="nn-date"]');
    expect(screen.getByRole('button', { name: 'I pick the dates' }).getAttribute('aria-pressed')).toBe('true');
    setDate('nns-date', '2027-01-16');
    await tap('[data-testid="nns-done"]');
    await waitFor(() => expect(stored()).toMatchObject({ kind: 'workshop', firstDate: '2027-01-16' }));
  });

  it(`more than ${DATES_MAX} dates: says so, Done off`, async () => {
    const extraDates = Array.from({ length: DATES_MAX - 1 }, (_, i) => new Date(Date.UTC(2027, 1, 1 + i)).toISOString().slice(0, 10));
    open(draftOf('other_dates', '2027-01-09', { extraDates }));
    await tap('[data-testid="nn-date"]');
    setDate('nns-add-date', '2027-06-01');
    expect(screen.getByTestId('nns-too-many')).toBeTruthy();
    expect((screen.getByTestId('nns-done') as HTMLButtonElement).disabled).toBe(true);
  });

  it('the fifth Saturday reads as the last one, which is the rule that is saved', async () => {
    open(draftOf('monthly', '2027-01-30'));
    await tap('[data-testid="nn-date"]');
    expect(text()).toContain('Repeats on the last Saturday of every month.');
    expect(stored().repeat.nths).toEqual([-1]);
  });
});

describe('a reload, or signing in again', () => {
  it('comes back to the same sheet with the choices kept; Close forgets them', async () => {
    const d = draftOf('one_date', '2027-01-09');
    open(d);
    await tap('[data-testid="nn-date"]');
    await tap('button:text-is("Every month")');
    cleanup();
    open(d);
    expect(screen.getByRole('button', { name: 'Every month' }).getAttribute('aria-pressed')).toBe('true');
    await tap('[data-testid="nns-close"]');
    cleanup();
    open(d);
    expect(screen.queryByTestId('nns-sheet-date')).toBeNull();
  });
});
