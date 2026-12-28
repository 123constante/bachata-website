// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
const sw = vi.hoisted(() => ({ on: true }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserMatchCreate' ? sw.on : k === 'organiserLookCreate' ? true : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('@/lib/uploadToR2', async (orig) => ({ ...((await orig()) as object), uploadToR2: vi.fn() }));
const upload = vi.hoisted(() => vi.fn());
vi.mock('../../../events/media', () => ({ uploadEventPicture: upload }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
const left = vi.hoisted(() => ({ on: false }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => left.on }));

import CreateFlow from '../CreateFlow';
import { blankCreate, COPY, DRAFT_STORE_KEY, liveBlock } from '../model';
import { uploadToR2 } from '@/lib/uploadToR2';
import { gaps } from '../SheetGaps';
import { setHeldCover } from '../sheetsD';
import { P3_BASE, P3_PATHS, p3StartReview } from '../../shell/paths';
import { commandErrorMessage } from '../../../shared/selfServeErrors';
import { notSavedLine, RESULT_COPY } from '../model';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

let sent: string[] = [];
let cmds: { kind: string; payload: Record<string, unknown> }[] = [];
let refuse = false;
let offline = false;
let hold: Promise<void> | null = null;
let failFrom: string | null = null;
beforeEach(() => {
  sw.on = true; left.on = false; hold = null; failFrom = null; sent = []; cmds = []; refuse = false; offline = false;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset(); upload.mockReset(); upload.mockResolvedValue('https://img/x.jpg'); setHeldCover(null, 'x');
  rpc.mockImplementation(async (fn: string, args: { p_series_id?: string; p_envelope?: { command: { kind: string; payload: Record<string, unknown> } } }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights London', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5' && offline) throw new TypeError('Failed to fetch');
    if (fn === 'admin_event_workspace_p5' && refuse) return { data: null, error: { message: 'not found' } };
    if (fn === 'admin_event_workspace_p5') return { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: 1 }, []), error: null };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    sent.push(fn);
    if (args.p_envelope) cmds.push(args.p_envelope.command);
    if (offline) throw new TypeError('Failed to fetch');
    if (hold && args.p_envelope?.command.kind === 'series.set_lifecycle') await hold;
    if (failFrom && args.p_envelope?.command.kind === failFrom) return { data: null, error: { code: 'P0001', message: 'permission_denied: daily edit cap reached' } };
    return refuse ? { data: null, error: { code: 'P0001', message: 'permission_denied: daily edit cap reached' } } : { data: { ok: true, new_version: 1 }, error: null };
  });
});
afterEach(() => { cleanup(); });

const Where = () => { const l = useLocation(); return <span data-testid="where">{l.pathname + l.search}</span>; };
const FORM = P3_PATHS.createStep('form', 'one_date', null);
const at = (path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Where /><Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const store = (patch: Record<string, unknown>) => {
  const d = { ...blankCreate('one_date'), ...patch };
  window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(d));
  return d.seriesId;
};


const FULL = {
  name: 'Winter Social', firstDate: '2026-12-20', venue: { id: 'v1', name: 'The Hall', place: null, cityName: 'London' }, pay: ['door'],
  sessions: [{ type: 'party', title: 'Party', start: '21:00', end: '23:00', levels: [], roomId: null }],
};
const FLYER = new File(['x'], 'flyer.png', { type: 'image/png' });
const live = (d: object, c = true) => ({ ...blankCreate('one_date'), ...d, ...(c ? {} : {}) });

describe('gaps()', () => {
  it('blank draft: all six, in order; a blank starting row is no class', () => {
    const d = blankCreate('class_party');
    expect(d.sessions.length).toBeGreaterThan(0);
    expect(gaps(d, false).map((g) => g[0])).toEqual(['name', 'date', 'session', 'place', 'price', 'flyer']);
  });
  it('each gap clears on its own', () => {
    const d = live(FULL) as ReturnType<typeof blankCreate>;
    expect(gaps(d, true)).toEqual([]);
    expect(gaps({ ...d, name: ' ' }, true).map((g) => g[0])).toEqual(['name']);
    expect(gaps({ ...d, firstDate: '' }, true).map((g) => g[0])).toEqual(['date']);
    expect(gaps({ ...d, sessions: [] }, true).map((g) => g[0])).toEqual(['session']);
    expect(gaps({ ...d, venue: null }, true).map((g) => g[0])).toEqual(['place']);
    expect(gaps({ ...d, pay: [] }, true).map((g) => g[0])).toEqual(['price']);
    expect(gaps(d, false).map((g) => g[0])).toEqual(['flyer']);
    for (const pay of [['free'], ['ticket_link'], ['door']] as const) expect(gaps({ ...d, pay: [...pay] }, true)).toEqual([]);
  });
});

describe('liveBlock draft words', () => {
  it('this page leaves out both draft sentences; the 4-step create keeps them', () => {
    const noFlyer = live(FULL) as ReturnType<typeof blankCreate>;
    expect(liveBlock(noFlyer, '2026-11-02', false, true, true)).toBe('A flyer is needed to go live.');
    expect(liveBlock(noFlyer, '2026-11-02', false, true)).toBe('A flyer is needed to go live. Save draft works now.');
    expect(liveBlock(noFlyer, '2026-11-02', true, false, true)).toBe('Going live needs the next platform update.');
    expect(liveBlock(noFlyer, '2026-11-02', true, false)).toBe(COPY.draftOnly);
  });
});

describe('Video sheet during an upload', () => {
  it('background tap and Escape leave it open; both close it afterwards', async () => {
    store({ ...FULL });
    let finish: (u: string) => void = () => undefined;
    upload.mockReset();
    vi.mocked(uploadToR2).mockImplementation(() => new Promise<string>((res) => { finish = res; }));
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByText('Video'));
    await screen.findByTestId('nns-sheet-video');
    fireEvent.change(screen.getByTestId('nnd-video-input'), { target: { files: [new File(['v'], 'v.mp4', { type: 'video/mp4' })] } });
    await screen.findByText('Uploading\u2026');
    fireEvent.click(screen.getByTestId('nns-scrim'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('nns-sheet-video')).toBeTruthy();
    finish('https://v/x.mp4');
    await waitFor(() => expect(screen.queryByText('Uploading\u2026')).toBeNull());
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('nns-sheet-video')).toBeNull());
    fireEvent.click(screen.getByText('Video'));
    await screen.findByTestId('nns-sheet-video');
    fireEvent.click(screen.getByTestId('nns-scrim'));
    await waitFor(() => expect(screen.queryByTestId('nns-sheet-video')).toBeNull());
  });
});

describe('Go live checklist (organiserMatchCreate)', () => {
  it('opens the list with the count words, and a row opens its sheet', async () => {
    store({ name: 'Winter Social', firstDate: '2026-12-20', venue: FULL.venue, pay: ['door'], sessions: FULL.sessions });
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    expect(await screen.findByText('1 thing left')).toBeTruthy();
    fireEvent.click(screen.getByTestId('nng-row-flyer'));
    expect(await screen.findByTestId('nns-sheet-flyer')).toBeTruthy();
  });
  it('2 things left, and each row opens its own sheet', async () => {
    store({ name: 'Winter Social', firstDate: '2026-12-20', sessions: FULL.sessions, pay: ['door'] });
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    expect(await screen.findByText('2 things left')).toBeTruthy();
    fireEvent.click(screen.getByTestId('nng-row-place'));
    expect(await screen.findByTestId('nns-sheet-place')).toBeTruthy();
  });
  it('saved line only once the server row exists', async () => {
    store({ name: 'Winter Social' });
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    await screen.findByTestId('nng-list');
    expect(screen.queryByTestId('nng-saved')).toBeNull();
    await screen.findByTestId('nn-saved', undefined, { timeout: 3000 });
    expect(screen.getByTestId('nng-saved').textContent).toBe('Everything you have done is saved.');
  });
  it('no gaps: go live is sent once, and the held flyer file reaches the cover upload', async () => {
    const sid = store({ ...FULL });
    setHeldCover(FLYER, sid);
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1), { timeout: 4000 });
    expect(upload.mock.calls[0][1]).toBe(FLYER);
    expect(screen.queryByTestId('nns-sheet-gaps')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('where').textContent).toContain(P3_PATHS.event(sid)), { timeout: 4000 });
    expect(cmds.filter((c) => c.kind === 'series.set_lifecycle')).toHaveLength(1);
  });
  it('a refused go live shows the server words and keeps the typing', async () => {
    const sid = store({ ...FULL });
    setHeldCover(FLYER, sid);
    refuse = true;
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    await screen.findByTestId('nn-golive-error', undefined, { timeout: 4000 });
    const words = commandErrorMessage({ code: 'P0001', message: 'permission_denied: daily edit cap reached' });
    expect(words).toMatch(/\S/);
    expect(screen.getByTestId('nn-golive-text').textContent).toContain(words);
    expect((screen.getByTestId('nn-golive') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByTestId('nn-name').textContent).toBe('Winter Social');
  });
  it('flag off: the wizard shows, not the one-page night', async () => {
    sw.on = false;
    store({ ...FULL });
    at(FORM);
    await waitFor(() => expect(screen.queryByTestId('p3-new-form') ?? screen.queryByTestId('p3-new-steps')).toBeTruthy(), { timeout: 3000 });
    expect(screen.queryByTestId('p3-new-night')).toBeNull();
    expect(screen.queryByTestId('nn-golive')).toBeNull();
  });
  it('busy: Go live and every sheet opener are disabled, an open sheet closes, one set_lifecycle only', async () => {
    const sid = store({ ...FULL });
    setHeldCover(FLYER, sid);
    let release: () => void = () => undefined;
    hold = new Promise<void>((res) => { release = res; });
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-name'));
    await screen.findByTestId('nns-sheet-name');
    fireEvent.click(screen.getByTestId('nn-golive'));
    await waitFor(() => expect((screen.getByTestId('nn-golive') as HTMLButtonElement).disabled).toBe(true), { timeout: 4000 });
    await waitFor(() => expect(screen.queryByTestId('nns-sheet-name')).toBeNull());
    for (const id of ['nn-name', 'nn-date', 'nn-add']) expect((screen.getByTestId(id) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('nn-name'));
    fireEvent.click(screen.getByTestId('nn-golive'));
    expect(screen.queryByTestId('nns-sheet-name')).toBeNull();
    release();
    await waitFor(() => expect(screen.getByTestId('where').textContent).toContain(P3_PATHS.event(sid)), { timeout: 4000 });
    expect(cmds.filter((c) => c.kind === 'series.set_lifecycle')).toHaveLength(1);
  });
  it('details: the wizard card with the questions link', async () => {
    left.on = true;
    const sid = store({ ...FULL });
    setHeldCover(FLYER, sid);
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    await screen.findByTestId('p3-new-details', undefined, { timeout: 4000 });
    expect(screen.getByText(RESULT_COPY.detailsTitle)).toBeTruthy();
    expect(screen.getByText(RESULT_COPY.detailsBody('Winter Social'))).toBeTruthy();
    expect(screen.getByTestId('p3-new-details-go').getAttribute('href')).toBe(p3StartReview('org1'));
    expect(cmds.filter((c) => c.kind === 'series.set_lifecycle')).toHaveLength(0);
  });
  it('live block with no gaps: the sentence shows, nothing is sent', async () => {
    store({ ...FULL, firstDate: '2026-10-01' });
    setHeldCover(FLYER, (JSON.parse(window.sessionStorage.getItem(DRAFT_STORE_KEY) ?? '{}') as { seriesId: string }).seriesId);
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    const msg = await screen.findByTestId('nn-golive-block');
    expect(msg.getAttribute('role')).toBe('alert');
    expect(msg.textContent).toContain('Pick a first date from today on.');
    expect(msg.textContent).not.toMatch(/draft/i);
    expect(screen.queryByTestId('nns-sheet-gaps')).toBeNull();
    await new Promise((x) => setTimeout(x, 300));
    expect(cmds.filter((c) => c.kind === 'series.set_lifecycle')).toHaveLength(0);
    expect(screen.getByTestId('where').textContent).not.toContain(P3_PATHS.event(''));
  });
  it('live block: a venue with no city says so', async () => {
    const sid = store({ ...FULL, venue: { ...FULL.venue, cityName: null } });
    setHeldCover(FLYER, sid);
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    expect((await screen.findByTestId('nn-golive-block')).textContent).toContain('a city for the venue');
    expect(cmds.filter((c) => c.kind === 'series.set_lifecycle')).toHaveLength(0);
  });
  it('partial: not-saved line, server words and the wizard body', async () => {
    const sid = store({ ...FULL });
    setHeldCover(FLYER, sid);
    failFrom = 'series.set_lifecycle';
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-golive'));
    await screen.findByTestId('nn-golive-left', undefined, { timeout: 4000 });
    expect(screen.getByTestId('nn-golive-left').textContent).toBe(notSavedLine(['live'], '2026-11-02'));
    expect(screen.getByTestId('nn-golive-text').textContent).toContain(commandErrorMessage({ code: 'P0001', message: 'permission_denied: daily edit cap reached' }));
    expect(screen.getByText(RESULT_COPY.partBody)).toBeTruthy();
  });
});
