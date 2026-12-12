// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// S2.14 (review 2978-r1 G3, review 2986-r1 N3): the keys a create carried outlive a reload; the close-flush send has the same headers.
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: async () => 'https://img.example/cover.jpg' }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async (i: { venueCityName: string | null }) => (i.venueCityName ? 'cv' : null) }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import { blankCreate } from '../model';
import { readSentKeys, SENT_STORE_KEY, useCreateSave } from '../useCreateSave';
import { runSeriesCommandKeepalive } from '../../../shared/selfServeApi';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { target_id: string; idempotency_key: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } };
let landed = 0;
let readFails = false;
let sent: Env[] = [];
let reply: (n: number) => { message: string; code?: string } | 'lost' | null = () => null;

beforeEach(() => {
  landed = 0; readFails = false; sent = []; reply = () => null;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'admin_event_workspace_p5') {
      if (readFails) throw new TypeError('Failed to fetch');
      return landed ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    }
    if (fn !== 'series_command_p5') return { data: [], error: null };
    sent.push(args.p_envelope!);
    const r = reply(sent.length);
    if (r === 'lost') { landed += 1; throw new TypeError('Failed to fetch'); }
    if (r) return { data: null, error: { code: 'P0001', ...r } };
    return { data: { ok: true, new_version: (landed += 1) }, error: null };
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const SID = '0b0b0b0b-1111-4222-8333-444455556666';
const ROW_EXISTS = { message: 'permission_denied: series.upsert keys are admin-only' };
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/account/p3/create/form']}>{children}</MemoryRouter></QueryClientProvider>
);
const org = { id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] };
const first = { ...blankCreate('one_date', SID), name: 'Salsa Sunday', description: 'Bring shoes' };
const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);
const creates = () => sent.filter(isCreate);
const upserts = () => sent.filter((e) => e.command.kind === 'series.upsert' && !isCreate(e));
const mount = (draft: typeof first, earlyOn: boolean) =>
  renderHook(({ d }) => useCreateSave({ draft: d, cover: null, organiser: org as never, today: '2026-11-02', earlyOn }), { wrapper, initialProps: { d: draft } });

describe('S2.14 G3: a reload between a lost create and the emptying still clears the field', () => {
  it('(a) probe D, switch ON: lost early create, read-back fails, reload, description emptied, Save sends it as null', async () => {
    reply = (n) => (n === 1 ? 'lost' : n === 2 ? ROW_EXISTS : null);
    readFails = true;
    const one = mount(first, true);
    await waitFor(() => expect(one.result.current.early).toMatchObject({ s: 'refused' }), { timeout: 2000 });
    expect(creates()[0].command.payload.default_description).toBe('Bring shoes');
    one.unmount();
    readFails = false;
    const two = mount({ ...first, description: '' }, true);
    await waitFor(() => expect(creates()).toHaveLength(2), { timeout: 2000 });
    await waitFor(() => expect(two.result.current.early).toMatchObject({ s: 'idle' }));
    await act(async () => { await two.result.current.run(false); });
    expect(upserts().at(-1)?.command.payload).toHaveProperty('default_description', null);
    expect(window.sessionStorage.getItem(SENT_STORE_KEY)).toBeNull();
  });
  it('(b) probe D2, switch OFF: Save create lost, read-back fails, reload, description emptied, Save + Try again sends it as null', async () => {
    reply = (n) => (n === 1 ? 'lost' : n === 2 ? ROW_EXISTS : null);
    readFails = true;
    const one = mount(first, false);
    await act(async () => { await one.result.current.run(false); });
    expect(one.result.current.state).toMatchObject({ s: 'failed' });
    one.unmount();
    readFails = false;
    const two = mount({ ...first, description: '' }, false);
    await act(async () => { await two.result.current.run(false); });
    expect(two.result.current.state).toMatchObject({ s: 'partial' });
    await act(async () => { await two.result.current.retry(); });
    expect(creates()).toHaveLength(2);
    expect(upserts().at(-1)?.command.payload).toHaveProperty('default_description', null);
  });
  it('(c) a create refused with no row keeps nothing: after a reload, a later lost create with the row found clears no field', async () => {
    reply = (n) => (n === 1 ? { message: 'name_required' } : n === 2 ? 'lost' : null);
    const one = mount(first, true);
    await waitFor(() => expect(one.result.current.early).toMatchObject({ s: 'refused' }), { timeout: 2000 });
    expect(creates()[0].command.payload.default_description).toBe('Bring shoes');
    expect(window.sessionStorage.getItem(SENT_STORE_KEY)).toBeNull();
    one.unmount();
    const two = mount({ ...first, description: '' }, true);
    await waitFor(() => expect(creates()).toHaveLength(2), { timeout: 2000 });
    await waitFor(() => expect(two.result.current.early).toMatchObject({ s: 'idle' }));
    await act(async () => { await two.result.current.run(false); });
    expect(upserts().at(-1)?.command.payload).not.toHaveProperty('default_description');
  });
});

describe('P415: which stored keys a create may read, undo or keep', () => {
  const REFUSED = { message: 'name_required' };
  const store = (seriesId: string, keys: string[]) => window.sessionStorage.setItem(SENT_STORE_KEY, JSON.stringify({ seriesId, keys }));
  const stored = () => JSON.parse(window.sessionStorage.getItem(SENT_STORE_KEY) ?? 'null') as { seriesId: string; keys: string[] } | null;
  const saveOnce = async (draft: typeof first) => {
    const h = mount(draft, false);
    await act(async () => { await h.result.current.run(false); });
    return h;
  };

  it('(N1) keys stored for another series are never sent as null on this one', async () => {
    store('other', ['default_description']);
    reply = (n) => (n === 1 ? 'lost' : null);
    const h = mount({ ...first, description: '' }, true);
    await waitFor(() => expect(h.result.current.early).toMatchObject({ s: 'idle' }), { timeout: 2000 });
    await waitFor(() => expect(creates()).toHaveLength(1), { timeout: 2000 });
    await act(async () => { await h.result.current.run(false); });
    expect(upserts().length).toBeGreaterThan(0);
    for (const u of upserts()) expect(u.command.payload).not.toHaveProperty('default_description');
  });

  it('(N2) a refused Save create puts the entry back as it was, not empty', async () => {
    store(SID, ['default_ticket_url']);
    reply = () => REFUSED;
    await saveOnce(first);
    expect(creates()).toHaveLength(1);
    expect(stored()).toEqual({ seriesId: SID, keys: ['default_ticket_url'] });
  });

  it('(N3) a coded error that is not a RAISE keeps the keys: the row may have landed', async () => {
    reply = () => ({ message: 'connection lost', code: 'PGRST003' });
    readFails = true;
    await saveOnce(first);
    expect(stored()?.keys).toContain('default_description');
  });

  it('(N5) the undo leaves the entry of a newer draft alone', async () => {
    reply = () => { store('newer', ['default_ticket_url']); return REFUSED; };
    await saveOnce(first);
    expect(stored()).toEqual({ seriesId: 'newer', keys: ['default_ticket_url'] });
  });

  it('(N6) a stored key no send can clear is dropped on read', () => {
    store(SID, ['old_key', 'default_description']);
    expect(readSentKeys(SID)).toEqual(['default_description']);
  });
});

describe('S2.14 N3: the close-flush direct send is the same request as the normal send', () => {
  it('(d) carries Content-Profile: public, apikey and the bearer token', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co/');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'pk_test');
    const fetchMock = vi.fn(async (_u: string, _i: RequestInit) => new Response(JSON.stringify({ ok: true, new_version: 2 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await runSeriesCommandKeepalive({ target_id: SID } as never, 'tok');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://x.supabase.co/rest/v1/rpc/series_command_p5');
    expect(init.keepalive).toBe(true);
    expect(init.headers).toMatchObject({ 'Content-Profile': 'public', apikey: 'pk_test', Authorization: 'Bearer tok' });
  });
});
