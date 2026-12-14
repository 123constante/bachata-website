// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';


const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
const getSession = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
const reencode = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() }, auth: { getSession }, functions: { invoke } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-08' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: upload }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));
vi.mock('../../../shared/flyerModel', async (orig) => ({ ...(await orig<typeof import('../../../shared/flyerModel')>()), reencodeFlyer: reencode }));

import CreateFlow from '../CreateFlow';
import { flags } from '@/lib/featureFlags';
import { P3_BASE } from '../../shell/paths';
import { DRAFT_STORE_KEY, parseStoredDraft, type CreateDraft } from '../model';
import { flyerHandoffFor, forgetFlyerHandoff } from '../useFlyerRead';
import { heldCover, setHeldCover } from '../sheetsD';
import { ROWS, TODAY, VENUES } from './flyerReadFixtures';

const page = { id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] };
let sent: Array<{ command: { kind: string; payload: Record<string, unknown> } }> = [];
const flagWas = { r: flags.organiserFlyerReader, p: flags.organiserP3, s: flags.organiserSelfServe, m: flags.organiserMatchCreate };
const setFlags = (r: boolean, m = true) => Object.assign(flags, { organiserFlyerReader: r, organiserP3: true, organiserSelfServe: true, organiserMatchCreate: m });

const ok = (body: unknown) => async () => ({ data: body, error: null });
const refuse = (status: number, body: unknown) => async () => ({ data: null, error: { name: 'FunctionsHttpError', context: new Response(JSON.stringify(body), { status }) } });

beforeEach(() => {
  setFlags(true);
  setHeldCover(null, 'x');
  sent = [];
  forgetFlyerHandoff();
  try { window.sessionStorage.clear(); } catch { /* none */ }
  (window as unknown as { dataLayer: unknown[] }).dataLayer = [];
  Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  upload.mockReset();
  upload.mockResolvedValue('https://img.example/flyer.webp');
  reencode.mockReset();
  reencode.mockResolvedValue({ blob: new Blob(['flyer'], { type: 'image/webp' }), mime: 'image/webp', ext: 'webp', width: 10, height: 10 });
  getSession.mockReset();
  getSession.mockResolvedValue({ data: { session: { access_token: 'user-token' } } });
  invoke.mockReset();
  rpc.mockReset();
  let landed = 0;
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: (typeof sent)[number] }) => {
    if (fn === 'organiser_home_v1') return { data: { today: TODAY, organisers: [page] }, error: null };
    if (fn === 'get_organiser_venue_options_v1') return { data: VENUES, error: null };
    if (fn === 'series_command_p5') { sent.push(args.p_envelope!); landed += 1; return { data: { ok: true, new_version: landed }, error: null }; }
    return { data: null, error: { message: 'unexpected ' + fn } };
  });
});
afterEach(() => { cleanup(); Object.assign(flags, { organiserFlyerReader: flagWas.r, organiserP3: flagWas.p, organiserSelfServe: flagWas.s, organiserMatchCreate: flagWas.m }); });

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}
function at(path = `${P3_BASE}/create`) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <div className="p3-theme p3-frame">
        <MemoryRouter initialEntries={[path]}>
          <Routes><Route path={`${P3_BASE}/create`} element={<CreateFlow />} /><Route path="*" element={<span data-testid="elsewhere" />} /></Routes>
          <Where />
        </MemoryRouter>
      </div>
    </QueryClientProvider>,
  );
}
const photo = (type = 'image/jpeg') => new File(['x'.repeat(100)], 'flyer.jpg', { type });
async function openFlyer() {
  at();
  fireEvent.click(await screen.findByTestId('p3-new-flyer'));
  return screen.findByTestId('p3-flyer-choose');
}
async function readWith(answer: () => Promise<unknown>, file = photo()) {
  invoke.mockImplementation(answer);
  await openFlyer();
  fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [file] } });
}
const stored = (): CreateDraft => parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORE_KEY))!;

const URLS: string[] = [];
const revoked: string[] = [];
beforeEach(() => {
  URLS.length = 0; revoked.length = 0;
  Object.assign(URL, { createObjectURL: vi.fn(() => { const u = `blob:t${URLS.length}`; URLS.push(u); return u; }), revokeObjectURL: vi.fn((u: string) => { revoked.push(u); }) });
});
const hold = () => new Promise(() => {});

describe('reading state', () => {
  it('flags on: title, thumb of the picked photo, no button, no Cancel', async () => {
    invoke.mockImplementation(hold);
    await openFlyer();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [photo()] } });
    const r = await screen.findByTestId('p3-flyer-reading');
    expect(r.querySelector('[role="status"]')?.textContent).toBe('Reading your flyer \u2026');
    expect(r.querySelector('img.nn-reading-thumb')).toBeTruthy();
    expect(r.querySelectorAll('button, input').length).toBe(0);
    expect(screen.queryByTestId('p3-flyer-cancel')).toBeNull();
  });
  it('matchCreate off: today\'s reading card keeps Cancel', async () => {
    setFlags(true, false);
    invoke.mockImplementation(hold);
    await openFlyer();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [photo()] } });
    await screen.findByTestId('p3-flyer-reading');
    expect(screen.getByTestId('p3-flyer-cancel')).toBeTruthy();
    expect(document.querySelector('.nn-reading')).toBeNull();
  });
});

describe('the page it fills', () => {
  async function good() {
    invoke.mockImplementation(async () => ({ data: ROWS[0].read, error: null }));
    await openFlyer();
    const f = photo();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [f] } });
    await screen.findByTestId('p3-new-night');
    return f;
  }
  it('a good read holds the cover for that series; done chips only for filled facts; thumb opens the flyer sheet', async () => {
    const f = await good();
    const sid = JSON.parse(window.sessionStorage.getItem(DRAFT_STORE_KEY)!).seriesId as string;
    expect(heldCover(sid)).toBe(f);
    expect(flyerHandoffFor(sid)).toBeTruthy();
    const chips = Array.from(document.querySelectorAll('.nn-chip'));
    const flyerChip = chips.find((c) => /Flyer/.test(c.textContent ?? ''))!;
    expect(flyerChip.classList.contains('nn-done')).toBe(true);
    expect(flyerChip.textContent).toBe('\u2713 Flyer');
    expect(chips.find((c) => c.textContent === 'Video')!.classList.contains('nn-done')).toBe(false);
    expect(chips.find((c) => c.textContent === 'Description')!.classList.contains('nn-done')).toBe(false);
    const pic = screen.getByLabelText('Your main picture');
    fireEvent.click(pic);
    await waitFor(() => expect(document.querySelector('.nns-root')).toBeTruthy());
  });
  it('venue the flyer named but we could not match shows as a muted note', async () => {
    invoke.mockImplementation(async () => ({ data: ROWS[1].read, error: null }));
    await openFlyer();
    fireEvent.change(screen.getByTestId('p3-flyer-pick'), { target: { files: [photo()] } });
    await screen.findByTestId('p3-new-night');
    expect(screen.getByTestId('nn-flyer-notes').textContent).toMatch(/Flyer says: /);
  });
  it('no held file (reload): no main picture, no notes', async () => {
    await good();
    cleanup();
    setHeldCover(null, 'x');
    forgetFlyerHandoff();
    at(`${P3_BASE}/create`);
    await screen.findByTestId('p3-new-night').catch(() => null);
    expect(screen.queryByLabelText('Your main picture')).toBeNull();
    expect(screen.queryByTestId('nn-flyer-notes')).toBeNull();
  });
});

describe('flags off', () => {
  it('no done class, no main picture on the page', async () => {
    setFlags(false, true);
    at(`${P3_BASE}/create`);
    await waitFor(() => expect(document.querySelector('.nn-root') || document.querySelector('[data-testid="p3-new-kinds"]')).toBeTruthy());
    expect(document.querySelector('.nn-done')).toBeNull();
    expect(screen.queryByLabelText('Your main picture')).toBeNull();
  });
});
