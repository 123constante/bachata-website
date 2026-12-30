// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { requestSwitch } from '@/modules/areas/shared/leaveGuard';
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
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import CreateFlow from '../CreateFlow';
import { heldCover, setHeldCover } from '../sheetsD';
import { blankCreate, DRAFT_STORE_KEY } from '../model';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

let sent: string[] = [];
let cmds: { kind: string; payload: Record<string, unknown> }[] = [];
let refuse = false;
let offline = false;
beforeEach(() => {
  sw.on = true; sent = []; cmds = []; refuse = false; offline = false;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_series_id?: string; p_envelope?: { command: { kind: string; payload: Record<string, unknown> } } }) => {
    if (fn === 'organiser_home_v1') return { data: { today: '2026-11-02', organisers: [{ id: 'org1', name: 'Latin Nights London', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null };
    if (fn === 'admin_event_workspace_p5' && offline) throw new TypeError('Failed to fetch');
    if (fn === 'admin_event_workspace_p5' && refuse) return { data: null, error: { message: 'not found' } };
    if (fn === 'admin_event_workspace_p5') return { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: 1 }, []), error: null };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    sent.push(fn);
    if (args.p_envelope) cmds.push(args.p_envelope.command);
    if (offline) throw new TypeError('Failed to fetch');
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

describe('New night page (organiserMatchCreate)', () => {
  it('flag off: today\'s create, no new page', async () => {
    sw.on = false;
    at(FORM);
    await screen.findByTestId('p3-steps-details');
    expect(screen.queryByTestId('p3-new-night')).toBeNull();
  });

  it('flag on, blank: Pick a date, Name your event, 4 rows, no Saved, no server write', async () => {
    at(FORM);
    await screen.findByTestId('p3-new-night');
    expect(screen.getByTestId('nn-date').textContent).toBe('Pick a date');
    expect(screen.getByTestId('nn-name').textContent).toBe('Name your event');
    for (const l of ['Name', 'Date', 'Music', 'Organisers']) expect(screen.getAllByText(l).length).toBeGreaterThan(0);
    expect(screen.getByTestId('nn-row-organisers').textContent).toContain('Latin Nights London');
    expect(screen.queryByTestId('nn-saved')).toBeNull();
    await new Promise((r) => setTimeout(r, 300));
    expect(sent).toHaveLength(0);
  });

  it('Go live on a named draft opens only the gaps sheet id: no save, no publish after the tap', async () => {
    store({ name: 'Winter Social' });
    at(FORM);
    await waitFor(() => expect(sent.length).toBeGreaterThan(0), { timeout: 3000 });
    await screen.findByTestId('nn-saved');
    const before = sent.length;
    fireEvent.click(screen.getByTestId('nn-golive'));
    await new Promise((r) => setTimeout(r, 400));
    expect(sent).toHaveLength(before);
    expect(screen.getByTestId('p3-new-night')).toBeTruthy();
  });

  it('after the early save the link carries sid by replace, and a reload on it keeps the typed name', async () => {
    const sid = store({ name: 'Winter Social' });
    at(FORM);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toContain(`sid=${sid}`), { timeout: 3000 });
    const url = screen.getByTestId('where').textContent as string;
    cleanup();
    at(url);
    await screen.findByTestId('p3-new-night');
    expect(screen.getByTestId('nn-name').textContent).toBe('Winter Social');
  });

  it('a created draft whose early record is gone redirects to the event', async () => {
    const sid = store({ name: 'Winter Social', created: true });
    at(`${FORM}&sid=${sid}`);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(P3_PATHS.event(sid as string)));
    expect(screen.queryByTestId('p3-new-night')).toBeNull();
  });

  it('no signal on the early save: banner and Try again, the typed name stays', async () => {
    offline = true;
    store({ name: 'Winter Social' });
    at(FORM);
    await screen.findByTestId('p3-new-early-offline', undefined, { timeout: 3000 });
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
    expect(screen.getByTestId('nn-name').textContent).toBe('Winter Social');
    expect(screen.queryByTestId('nn-saved')).toBeNull();
  });

  it('a restored named draft with a server row shows the name and Saved', async () => {
    const sid = store({ name: 'Winter Social', created: true });
    window.sessionStorage.setItem(`${DRAFT_STORE_KEY}:early`, JSON.stringify({ seriesId: sid, keys: [], sent: null }));
    at(`${FORM}&sid=${sid}`);
    await screen.findByTestId('p3-new-night');
    expect(screen.getByTestId('nn-name').textContent).toBe('Winter Social');
    await waitFor(() => expect(screen.getByTestId('nn-saved')).toBeTruthy());
  });

  it('a refused early save shows the refusal and keeps the typed name', async () => {
    refuse = true;
    store({ name: 'Winter Social' });
    at(FORM);
    await waitFor(() => expect(sent.length).toBeGreaterThan(0), { timeout: 3000 });
    await screen.findByTestId('p3-new-early-refused', undefined, { timeout: 3000 });
    expect(screen.getByTestId('nn-name').textContent).toBe('Winter Social');
    expect(screen.queryByTestId('nn-saved')).toBeNull();
  });

  it('changing the When type, then a reload, keeps the name and description', async () => {
    const sid = store({ name: 'Winter Social', description: 'Come dance' });
    at(FORM);
    await screen.findByTestId('p3-new-night');
    fireEvent.click(screen.getByTestId('nn-date'));
    fireEvent.click(screen.getByText('Every week'));
    fireEvent.change(screen.getByTestId('nns-date'), { target: { value: '2026-11-06' } });
    fireEvent.click(screen.getByTestId('nns-done'));
    await waitFor(() => expect(JSON.parse(window.sessionStorage.getItem(DRAFT_STORE_KEY) ?? '{}').kind).toBe('weekly'));
    // Done saves the draft on the server at once, so the link now carries it: a reload opens that link
    await waitFor(() => expect(screen.getByTestId('where').textContent).toContain(sid));
    const link = screen.getByTestId('where').textContent!;
    cleanup();
    at(link);
    await screen.findByTestId('p3-new-night');
    expect(screen.getByTestId('nn-name').textContent).toBe('Winter Social');
    expect(JSON.parse(window.sessionStorage.getItem(DRAFT_STORE_KEY) ?? '{}')).toMatchObject({ seriesId: sid, kind: 'weekly', description: 'Come dance' });
  });

  const back = async () => { act(() => { window.dispatchEvent(new PopStateEvent('popstate')); }); await act(async () => undefined); };
  it('a Switch row or Add asks first; a later Back does not remember where it was heading', async () => {
    at(FORM);
    fireEvent.click(await screen.findByTestId('nn-name'));
    fireEvent.change(screen.getByTestId('nns-sheet-name').querySelector('input')!, { target: { value: 'Half typed' } });
    const go = vi.fn();
    act(() => requestSwitch(go));
    fireEvent.click(await screen.findByTestId('p3-new-keep-editing'));
    await back();
    fireEvent.click(await screen.findByTestId('p3-new-leave-discard'));
    expect(go).not.toHaveBeenCalled();
  });

  it('a saved draft with something typed in an open sheet still asks', async () => {
    store({ name: 'Winter Social', sessions: [] });
    at(FORM);
    await waitFor(() => expect(sent.length).toBeGreaterThan(0), { timeout: 3000 });
    await screen.findByTestId('nn-saved');
    fireEvent.click(screen.getByTestId('nn-name'));
    fireEvent.change(screen.getByTestId('nns-sheet-name').querySelector('input')!, { target: { value: 'Winter Ball' } });
    const stay = vi.fn();
    act(() => requestSwitch(stay)); // typed in an open sheet
    fireEvent.click(await screen.findByTestId('p3-new-keep-editing'));
    expect(stay).not.toHaveBeenCalled();
  });

  it('?pasted=1: the flyer from the admin app becomes the flyer of the form, as if chosen there', async () => {
    const opener = { postMessage: vi.fn() };
    Object.defineProperty(window, 'opener', { value: opener, configurable: true, writable: true });
    const sid = store({ name: 'Winter Social', sessions: [] }) as string;
    at(`${FORM}&pasted=1`);
    await screen.findByTestId('p3-new-night');
    const e = new MessageEvent('message', { data: { type: 'bc-flyer', file: new Blob(['x'], { type: 'image/png' }) }, origin: 'http://localhost:5173' });
    Object.defineProperty(e, 'source', { value: opener });
    act(() => { window.dispatchEvent(e); });
    expect(heldCover(sid)?.type).toBe('image/png');
    setHeldCover(null, sid);
    Object.defineProperty(window, 'opener', { value: null, configurable: true, writable: true });
  });

  it('a saved draft with nothing unsent: a Switch row or Add goes at once', async () => {
    store({ name: 'Winter Social', sessions: [] });
    at(FORM);
    await waitFor(() => expect(sent.length).toBeGreaterThan(0), { timeout: 3000 });
    await screen.findByTestId('nn-saved');
    const go = vi.fn();
    act(() => requestSwitch(go));
    expect(go).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('p3-new-keep-editing')).toBeNull();
  });

  it('a saved draft with a class not sent yet still asks', async () => {
    store({ name: 'Winter Social', firstDate: '2026-12-05', sessions: blankCreate('one_date').sessions.length ? blankCreate('one_date').sessions : [{ type: 'party', title: 'Party', start: '20:00', end: '23:00', levels: [], people: [] }] });
    at(FORM);
    await waitFor(() => expect(sent.length).toBeGreaterThan(0), { timeout: 3000 });
    await screen.findByTestId('nn-saved');
    const go = vi.fn();
    act(() => requestSwitch(go));
    expect(await screen.findByTestId('p3-new-keep-editing')).toBeTruthy();
    expect(go).not.toHaveBeenCalled();
  });

  it('Leave from a Switch row goes where the row was heading', async () => {
    at(FORM);
    fireEvent.click(await screen.findByTestId('nn-name'));
    fireEvent.change(screen.getByTestId('nns-sheet-name').querySelector('input')!, { target: { value: 'Half typed' } });
    const go = vi.fn();
    act(() => requestSwitch(go));
    fireEvent.click(await screen.findByTestId('p3-new-leave-discard'));
    expect(go).toHaveBeenCalledTimes(1);
  });

  it('phone Back with a sheet open asks first and keeps what is typed in it', async () => {
    at(FORM);
    fireEvent.click(await screen.findByTestId('nn-name'));
    const box = screen.getByTestId('nns-sheet-name').querySelector('input')!;
    fireEvent.change(box, { target: { value: 'Half typed' } });
    await back();
    fireEvent.keyDown(await screen.findByTestId('p3-new-keep-editing'), { key: 'Escape' }); // closes the question only
    expect(screen.queryByTestId('p3-new-keep-editing')).toBeNull();
    await back();
    fireEvent.click(await screen.findByTestId('p3-new-keep-editing'));
    expect(screen.getByTestId('nns-sheet-name').querySelector('input')!.value).toBe('Half typed');
    expect(screen.getByTestId('where').textContent).toContain('/create');
    await back();
    fireEvent.click(await screen.findByTestId('p3-new-leave-discard'));
    expect(screen.getByTestId('where').textContent).toBe(P3_PATHS.events);
  });
  it('phone Back with a draft on the server saves the rest of it, then My events', async () => {
    store({ name: 'Winter Social', sessions: [{ type: 'party', title: 'Party', start: '21:00', end: '23:00', levels: [], roomId: null, people: [] }] });
    at(FORM);
    await screen.findByTestId('nn-saved', undefined, { timeout: 3000 });
    expect(cmds.some((c) => c.kind === 'series.set_program')).toBe(false);
    await back();
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(P3_PATHS.events), { timeout: 3000 });
    expect(cmds.some((c) => c.kind === 'series.set_program')).toBe(true);
  });
  it('Back on an untouched page just leaves', async () => {
    at(FORM);
    fireEvent.click(await screen.findByTestId('org-back'));
    expect(screen.getByTestId('where').textContent).toBe(P3_PATHS.events);
  });

  it('a stored draft of ANOTHER new event of a different kind is not resurrected', async () => {
    store({ name: 'Other event', kind: 'weekly' });
    at(FORM);
    await screen.findByTestId('p3-new-night');
    expect(screen.getByTestId('nn-name').textContent).toBe('Name your event');
  });

  it('a type change after the early create: the next send carries the new format (repeat goes with Save, not the sync)', async () => {
    store({ name: 'Winter Social' });
    at(FORM);
    await screen.findByTestId('nn-saved', undefined, { timeout: 3000 });
    const first = cmds.length;
    expect(cmds[0].payload.format).toBe('one_off');
    fireEvent.click(screen.getByTestId('nn-date'));
    fireEvent.click(screen.getByText('Every week'));
    fireEvent.change(screen.getByTestId('nns-date'), { target: { value: '2026-11-06' } });
    fireEvent.click(screen.getByTestId('nns-done'));
    const vis = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(cmds.length).toBeGreaterThan(first), { timeout: 3000 });
    vis.mockRestore();
    const next = cmds[cmds.length - 1];
    expect(next.kind).toBe('series.upsert');
    expect(next.payload.format).toBe('recurring');
  });
});
