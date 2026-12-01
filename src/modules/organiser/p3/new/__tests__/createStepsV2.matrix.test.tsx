// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/*
 * p3-create slice 1: P3's New event, rendered. 0 / 1 / 2+ pages, the kind picker, the form, an
 * untouched save (nothing sent), a draft, going live (the fixed order, versions chained), the
 * onboarding refusal (organiser_onboarding_gate on) against success (off), a failure midway
 * (Open the draft / Discard it / Try again), venue not found, and Cancel. Copy never points at a
 * control that is not on screen.
 */

const rpc = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
const profileLeft = vi.hoisted(() => ({ value: false }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: upload }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => profileLeft.value }));

import CreateFlow from '../CreateFlow';
import { flags } from '@/lib/featureFlags';
import { P3_BASE, P3_PATHS, p3StartReview } from '../../shell/paths';
import { COPY, RESULT_COPY } from '../model';
import { rawWorkspace } from '../../../events/__tests__/fixtures';
import { closeGate, getGate, subscribeGate } from '../../onboarding/gate';

const page = (id: string, name: string, lifecycle = 'live') => ({ id, name, slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: lifecycle, role: 'owner', latest_decision: null, series: [] });
const VENUES = [
  { id: 'v1', name: 'Studio One', neighbourhood: 'Soho', city_name: 'London', address: null, postcode: null },
  { id: 'v2', name: 'Salsa Hall', neighbourhood: 'Leith', city_name: 'Edinburgh', address: null, postcode: null },
];

let pages: ReturnType<typeof page>[] = [];
/** How many commands had been sent when each upload ran (F-15: never before the create). */
let uploadedAfter: number[] = [];
let commandFails: (env: { command: { kind: string } }, n: number) => { message: string } | null = () => null;
/** Commands the server took (the series' version); 0 = no row yet. */
let landed = 0;
let sent: Array<{ target_id: string; expected_version?: number; idempotency_key: string; command: { kind: string; payload: Record<string, unknown> } }> = [];

beforeEach(() => {
  pages = [page('org1', 'Latin Nights')];
  commandFails = () => null;
  sent = [];
  landed = 0;
  profileLeft.value = false;
  upload.mockReset();
  upload.mockImplementation(async () => { uploadedAfter.push(sent.length); return 'https://img.example/cover.jpg'; });
  uploadedAfter = [];
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: (typeof sent)[number] }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: pages }, error: null };
    if (fn === 'get_organiser_venue_options_v1') return { data: VENUES, error: null };
    // the series as the server has it now (a retry reads its version again): one version per command that landed
    if (fn === 'admin_event_workspace_p5') {
      return landed ? { data: rawWorkspace({ id: (args as { p_series_id?: string }).p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    }
    if (fn === 'series_command_p5') {
      const env = args.p_envelope!;
      sent.push(env);
      const fail = commandFails(env, sent.length);
      if (fail) return { data: null, error: fail };
      landed += 1;
      return { data: { ok: true, new_version: landed }, error: null };
    }
    return { data: null, error: { message: 'unexpected ' + fn } };
  });
});
const lookWas = flags.organiserLookCreate;
afterEach(() => { cleanup(); flags.organiserLookCreate = lookWas; });

function Where() {
  const { pathname, search, state } = useLocation();
  return <output data-testid="where" data-toast={(state as { p3Toast?: string } | null)?.p3Toast ?? ''}>{pathname + search}</output>;
}

function at(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <div className="p3-theme p3-frame" data-testid="p3-shell">
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={`${P3_BASE}/create`} element={<CreateFlow />} />
            <Route path="*" element={<span data-testid="elsewhere" />} />
          </Routes>
          <Where />
        </MemoryRouter>
      </div>
    </QueryClientProvider>,
  );
}
const where = () => screen.getByTestId('where').textContent;
const form = (kind: string, o: string | null = null) => P3_PATHS.createStep('form', kind, o);


const step = (kind: string, n: number, o: string | null = null) => `${form(kind, o)}&step=${n}`;
const click = (id: string) => fireEvent.click(screen.getByTestId(id));
const typeName = async (v: string) => fireEvent.change(await screen.findByTestId('p3-new-name'), { target: { value: v } });

describe('organiserLookCreate', () => {
  it('flag off renders today’s form', async () => {
    flags.organiserLookCreate = false;
    at(form('one_date'));
    await screen.findByTestId('p3-new-name');
    expect(screen.queryByTestId('p3-steps-next')).toBeNull();
    expect(screen.getByTestId('p3-new-go-live')).toBeTruthy();
  });

  it('flag on, step 1: 3 tiles and a More kinds row; the rest are behind it', async () => {
    flags.organiserLookCreate = true;
    at(P3_PATHS.create);
    await screen.findByTestId('p3-steps-kinds');
    expect(document.body.textContent).toContain('Step 1 of 4');
    for (const k of ['one_date', 'weekly', 'workshop']) expect(screen.getByTestId(`p3-new-kind-${k}`)).toBeTruthy();
    expect(screen.queryByTestId('p3-new-kind-monthly')).toBeNull();
    fireEvent.click(screen.getByTestId('p3-steps-more'));
    for (const k of ['monthly', 'class_party', 'other_dates']) expect((screen.getByTestId(`p3-new-kind-${k}`) as HTMLButtonElement).disabled).toBe(false);
    for (const k of ['course', 'festival', 'online']) expect((screen.getByTestId(`p3-new-kind-${k}`) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('p3-new-kind-weekly'));
    expect(where()).toBe(step('weekly', 2));
  });

  it('2 pages: the page pick is still asked after step 1', async () => {
    flags.organiserLookCreate = true;
    pages = [page('org1', 'Latin Nights'), page('org2', 'Bachata Lab')];
    at(P3_PATHS.create);
    fireEvent.click(await screen.findByTestId('p3-new-kind-one_date'));
    expect(where()).toBe(P3_PATHS.createStep('page', 'one_date', null));
    expect(await screen.findAllByTestId('p3-new-page-row')).toHaveLength(2);
  });

  it('Next is off with a reason until the name is in; Back keeps the typed name', async () => {
    flags.organiserLookCreate = true;
    at(step('one_date', 2));
    const next = (await screen.findByTestId('p3-steps-next')) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    expect(screen.getByTestId('p3-steps-why').textContent).toBe(COPY.nameFirst);
    expect(screen.getByTestId('org-back').getAttribute('href')).toBe(step('one_date', 1));
    await typeName('Salsa Sunday');
    expect((screen.getByTestId('p3-steps-next') as HTMLButtonElement).disabled).toBe(false);
    click('p3-steps-next');
    expect(where()).toBe(step('one_date', 3));
    fireEvent.click(screen.getByTestId('org-back'));
    expect(where()).toBe(step('one_date', 2));
    expect((await screen.findByTestId('p3-new-name') as HTMLInputElement).value).toBe('Salsa Sunday');
  });

  it('step 4 Save as draft sends the same commands as today; nothing before it', async () => {
    flags.organiserLookCreate = true;
    at(step('one_date', 2));
    await typeName('Salsa Sunday');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-tickets');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-review');
    expect(sent).toEqual([]);
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    await waitFor(() => expect(where()).toMatch(/^\/account\/p3\/events\//));
    expect(sent.map((e) => e.command.kind)).toEqual(['series.upsert', 'series.set_program']);
    expect(sent[0].command.payload).toMatchObject({ name: 'Salsa Sunday', format: 'one_off' });
  });

  it('step 4 shows why Go live is off, and untouched sends no command', async () => {
    flags.organiserLookCreate = true;
    at(step('one_date', 4));
    await screen.findByTestId('p3-steps-review');
    expect((screen.getByTestId('p3-new-go-live') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('p3-new-live-why').textContent).toMatch(/^Go live needs a name/);
    fireEvent.click(screen.getByTestId('p3-new-go-live'));
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    expect(sent).toEqual([]);
  });

  it('a failed save keeps everything typed and says so', async () => {
    flags.organiserLookCreate = true;
    commandFails = () => ({ message: 'Server said no' });
    at(step('one_date', 2));
    await typeName('Salsa Sunday');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-tickets');
    click('p3-steps-next'); await screen.findByTestId('p3-steps-review');
    fireEvent.click(screen.getByTestId('p3-new-save-draft'));
    expect((await screen.findByTestId('p3-new-failed-error')).textContent).toContain('What you typed is still here');
    fireEvent.click(screen.getByTestId('org-back'));
    await screen.findByTestId('p3-steps-tickets');
    fireEvent.click(screen.getByTestId('org-back'));
    expect((await screen.findByTestId('p3-new-name') as HTMLInputElement).value).toBe('Salsa Sunday');
  });
});
