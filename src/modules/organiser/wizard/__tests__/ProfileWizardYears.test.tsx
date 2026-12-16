// @vitest-environment jsdom
/**
 * A-WEB1b wizard matrix (C15, C16, D26, D27, D50). The server's step list is a
 * fake at the RPC boundary; the writers are fakes injected at the save
 * boundary, so "sends nothing" and "sends one key" are counted on them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<{ flags: Record<string, unknown> }>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'yearsLadder' ? flag.on : t[k as string]) }) };
});
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, session: null }) }));
vi.mock('@/modules/profile/organiserPublicProfile', async (orig) => ({
  ...(await orig<object>()),
  fetchOwnOrganiserEntity: async (id: string) => ({ id, name: 'Ritmo', city_id: 'c1', avatar_url: null, bio: null, instagram: null, website: null, socials: {}, organisation_category: null, founded_year: null }),
}));
vi.mock('@/modules/organiser/shared/ownershipApi', async (orig) => ({
  ...(await orig<object>()),
  fetchContactSettings: async () => ({ contact_email: null, contact_phone: null, show_phone_publicly: true, show_email_publicly: false, claim_email: null }),
}));

import type { ProgressStep } from '@/modules/organiser/shared/profileProgress';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { ProfileWizardScreen } from '../ProfileWizard';
import { REQUIRED_HINT, SKIP_LABEL } from '../stepKinds';
import type { WizardWriters } from '../wizardApi';

type Step = [area: ProgressStep['area'], field: string, required: boolean, done: boolean];
const steps = (rows: Step[]) => rows.map(([area, field, required, done]) => ({ area, field, required, done }));

let dancerRow: Record<string, unknown>;
let progress: { percent: number; required_left: number; publish_ready: boolean; steps: ReturnType<typeof steps>; declined: string[] };
let saveDancer: ReturnType<typeof vi.fn>;
let saveOrganiser: ReturnType<typeof vi.fn>;

function Where() {
  const l = useLocation();
  return <span data-testid="where">{l.pathname}</span>;
}

function mount(extra: Partial<WizardWriters> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const writers = { saveDancer, saveOrganiser, ...extra } as unknown as WizardWriters;
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/account/o/complete']}>
        <Routes>
          <Route path="/account/o/complete" element={<ProfileWizardScreen writers={writers} uploadLogo={async () => 'https://img.example/logo.jpg'} />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const question = () => screen.getByTestId('wizard-question').textContent;
const onStep = async (q: string) => waitFor(() => expect(question()).toBe(q));

beforeEach(() => {
  flag.on = true;
  try { window.localStorage.clear(); } catch { /* jsdom */ }
  // A prod-shaped my_dancer_edit_v1 row (the keys the wizard reads).
  dancerRow = { profile_id: 'p1', user_id: 'u1', first_name: 'Ana', surname: 'Diaz', based_city_id: null, dance_role: null, avatar_url: null, nationality: null, languages: [], instagram: null, whatsapp: null, dance_started_year: null, bio: null, website_url: null, favorite_styles: ['Moderna'], achievements: [], other_roles: ['organiser'] };
  saveDancer = vi.fn(async (delta: Record<string, unknown>) => ({ ...dancerRow, ...delta }));
  saveOrganiser = vi.fn(async () => ({ kind: 'saved', stored: null, row: null, unmatched: [] }));
  progress = {
    percent: 40, required_left: 3, publish_ready: false, declined: [],
    steps: steps([
      ['dancer', 'first_name', true, true],
      ['dancer', 'languages', true, false],
      ['organiser', 'name', true, true],
      ['organiser', 'founded_year', true, false],
      ['teacher', 'years_teaching', false, false],
      ['dancer', 'surname', false, false],
      ['dancer', 'favourite_styles', false, false],
      ['dancer', 'bio', false, false],
    ]),
  };
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-10-20', organisers: [{ id: 'org-1', name: 'Ritmo', slug: 'ritmo', avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [], team: [] }] }, error: null };
    if (fn === 'my_profile_progress_v1') return { data: progress, error: null };
    if (fn === 'my_dancer_edit_v1') return { data: dancerRow, error: null };
    return { data: null, error: { message: `unexpected ${fn}` } };
  });
});
afterEach(cleanup);

const NOW = new Date().getFullYear();
const row = (n: number) => document.querySelector<HTMLElement>(`[role=radio][data-n="${n}"]`)!;
const YEAR_Q = 'What year did you start dancing?';

describe('wizard year step, ladder on (W3)', () => {
  it('shows the list, not a text box; Continue waits for a pick', async () => {
    progress.steps = steps([['dancer', 'dance_started_year', true, false]]);
    mount();
    await onStep(YEAR_Q);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect((screen.getByTestId('step-continue') as HTMLButtonElement).disabled).toBe(true);
  });

  it('pick + Continue saves the same field with now-N', async () => {
    progress.steps = steps([['dancer', 'dance_started_year', true, false]]);
    mount();
    await onStep(YEAR_Q);
    fireEvent.click(row(9));
    fireEvent.click(screen.getByTestId('step-continue'));
    await waitFor(() => expect(saveDancer).toHaveBeenCalledTimes(1));
    expect(saveDancer.mock.calls[0][0]).toEqual({ dance_started_year: NOW - 9 });
  });

  it('a stored year reopens on its row', async () => {
    dancerRow.dance_started_year = NOW - 4;
    progress.steps = steps([['dancer', 'dance_started_year', true, false]]);
    mount();
    await onStep(YEAR_Q);
    expect(row(4).getAttribute('aria-checked')).toBe('true');
  });
});

describe('wizard year step, failure list (W3c-1)', () => {
  const openYear = async (required = true) => {
    progress.steps = steps([['dancer', 'dance_started_year', required, false]]);
    mount();
    await onStep(YEAR_Q);
  };

  it('flag OFF still shows the typed textbox', async () => {
    flag.on = false;
    await openYear();
    expect(screen.getByRole('textbox')).toBeTruthy();
    expect(document.querySelector('[role=radiogroup]')).toBeNull();
  });

  it('a failed save keeps the pick on screen and shows the error', async () => {
    saveDancer.mockRejectedValueOnce(new Error('network down'));
    await openYear();
    fireEvent.click(row(6));
    fireEvent.click(screen.getByTestId('step-continue'));
    await waitFor(() => expect(screen.getByTestId('step-error')).toBeTruthy());
    expect(question()).toBe(YEAR_Q);
    expect(row(6).getAttribute('aria-checked')).toBe('true');
  });

  it('a double tap on Continue sends one save', async () => {
    let release: (v: unknown) => void = () => {};
    saveDancer.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    await openYear();
    fireEvent.click(row(3));
    const go = screen.getByTestId('step-continue');
    fireEvent.click(go);
    fireEvent.click(go);
    release({ ...dancerRow, dance_started_year: NOW - 3 });
    await waitFor(() => expect(saveDancer).toHaveBeenCalledTimes(1));
  });

  it.each([1949, 2099, 'abc'])('stored junk %s selects nothing and Continue is disabled', async (junk) => {
    dancerRow.dance_started_year = junk;
    await openYear();
    expect(document.querySelectorAll('[role=radio][aria-checked="true"]').length).toBe(0);
    expect((screen.getByTestId('step-continue') as HTMLButtonElement).disabled).toBe(true);
  });

  it('a required step offers no Skip', async () => {
    await openYear(true);
    expect(screen.queryByTestId('step-skip')).toBeNull();
  });

  it('an optional step: Skip works and sends nothing', async () => {
    await openYear(false);
    fireEvent.click(screen.getByTestId('step-skip'));
    await waitFor(() => expect(question()).not.toBe(YEAR_Q));
    expect(saveDancer).not.toHaveBeenCalled();
  });

  it('saving an untouched stored year sends no command', async () => {
    dancerRow.dance_started_year = NOW - 4;
    await openYear();
    fireEvent.click(screen.getByTestId('step-continue'));
    await waitFor(() => expect(question()).not.toBe(YEAR_Q));
    expect(saveDancer).not.toHaveBeenCalled();
  });
});
