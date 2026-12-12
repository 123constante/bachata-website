// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// P399 N7 (review 2990-r1): the closing flush (keepalive) sends while the page goes away, so nothing after its await
// runs. The keys it carried must be in `earlyKeys` and its stored copy BEFORE the send, or a field emptied after the
// draft is reopened is never cleared on the server (closeFlushKeysBeforeSend).
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' ? true : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc, from: vi.fn(), storage: { from: vi.fn() },
    auth: { onAuthStateChange: (cb: (e: string, s: { access_token: string; expires_at: number } | null) => void) => { cb('INITIAL_SESSION', { access_token: 'tok', expires_at: Math.floor(Date.now() / 1000) + 3600 }); return { data: { subscription: { unsubscribe: () => undefined } } }; } },
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: vi.fn() }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async (i: { venueCityName: string | null }) => (i.venueCityName ? 'c1' : null) }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import { blankCreate, type CreateDraft } from '../model';
import { EARLY_STORE_KEY, readEarlyResume, useCreateSave, type EarlyResume } from '../useCreateSave';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { target_id: string; command: { kind: string; payload: Record<string, unknown> } };
const SID = '0b0b0b0b-1111-4222-8333-444455556666';
const ORG = { id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] };
const VENUE = { id: 'v1', name: 'The Hall', place: 'Soho', cityName: 'London' };
let landed = 0;
let sent: Env[] = [];
/** The keepalive sends (the closing-page path); `hang`: their reply never comes (the page is gone). */
let kept: Env[] = [];
let hang = false;
const isCreate = (e: Env) => Array.isArray(e.command.payload[['organiser', 'ids'].join('_')]);
const upserts = () => sent.filter((e) => !isCreate(e));
const fetchMock = vi.fn((_url: string, init: RequestInit) => {
  kept.push((JSON.parse(String(init.body)) as { p_envelope: Env }).p_envelope);
  if (hang) return new Promise<never>(() => undefined);
  return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, new_version: (landed += 1) }) });
});

beforeEach(() => {
  landed = 0; sent = []; kept = []; hang = false;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockClear();
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'admin_event_workspace_p5') return landed ? { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version: landed }, []), error: null } : { data: null, error: { message: 'not found' } };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    sent.push(args.p_envelope!);
    return { data: { ok: true, new_version: (landed += 1) }, error: null };
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>
);
const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
const DRAFT: CreateDraft = { ...blankCreate('one_date', SID), name: 'Salsa Sunday', firstDate: '2026-12-05' };
const mount = (draft: CreateDraft, resume: EarlyResume | null = null) =>
  renderHook((p: { draft: CreateDraft }) => useCreateSave({ draft: p.draft, cover: null, organiser: ORG as never, today: '2026-11-02', earlyOn: true, resume }), { wrapper, initialProps: { draft } });
/** The early create lands (its own debounce), then the send log is cleared. */
const createLanded = async (draft: CreateDraft) => {
  const h = mount(draft);
  await pause(1000);
  expect(sent.filter(isCreate)).toHaveLength(1);
  sent = [];
  return h;
};
const pageClose = () => act(() => { window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: false })); });
const storedKeys = () => readEarlyResume(SID)?.keys ?? [];

describe('P399 N7: the closing flush remembers the keys it carries before it sends', () => {
  it('(a) a field sent by the closing flush, emptied after the draft is reopened, is sent as null', async () => {
    const first = await createLanded(DRAFT);
    first.rerender({ draft: { ...DRAFT, description: 'Bring shoes' } });
    hang = true;
    pageClose();
    await pause(20);
    expect(kept).toHaveLength(1);
    expect(kept[0].command.payload.default_description).toBe('Bring shoes');
    // the page is gone: the reply never comes, so only what was stored before the send is left
    first.unmount();
    hang = false;
    const resume = readEarlyResume(SID);
    expect(resume).not.toBeNull();
    // reopened with the description emptied before the first sync: that sync clears it on the server
    mount({ ...DRAFT, description: '' }, resume);
    await pause(1200);
    expect(upserts()).toHaveLength(1);
    expect(upserts()[0].command.payload).toHaveProperty('default_description', null);
  });

  it('(b) the normal send ends with the same stored keys as before (the create keys plus the new one)', async () => {
    const first = await createLanded(DRAFT);
    const createKeys = storedKeys();
    first.rerender({ draft: { ...DRAFT, description: 'Bring shoes' } });
    first.unmount();
    await pause(50);
    expect(upserts()).toHaveLength(1);
    expect(kept).toHaveLength(0);
    expect([...storedKeys()].sort()).toEqual([...new Set([...createKeys, 'default_description'])].sort());
    expect(readEarlyResume(SID)?.sent).toBe(JSON.stringify(upserts()[0].command));
  });

  it('(c) a send skipped as unchanged does not write the store', async () => {
    await createLanded(DRAFT);
    const set = vi.spyOn(Storage.prototype, 'setItem');
    pageClose();
    await pause(20);
    expect(kept).toHaveLength(0);
    expect(upserts()).toHaveLength(0);
    expect(set.mock.calls.filter(([k]) => k === EARLY_STORE_KEY)).toHaveLength(0);
  });

  it('(e) a refused send still keeps its keys, and another series reads none of them', async () => {
    const first = await createLanded(DRAFT);
    rpc.mockImplementation(async () => ({ data: null, error: { code: 'P0001', message: 'name_required' } }));
    first.rerender({ draft: { ...DRAFT, description: 'Bring shoes' } });
    first.unmount();
    await pause(50);
    expect(storedKeys()).toContain('default_description');
    expect(readEarlyResume('other')).toBeNull();
  });

  it('(d) default_city_id is never sent as null, on the closing flush or after a reopen', async () => {
    const withVenue = { ...DRAFT, venue: VENUE };
    const first = await createLanded(withVenue);
    expect(storedKeys()).toContain('default_city_id');
    first.rerender({ draft: { ...DRAFT, venue: null } });
    hang = true;
    pageClose();
    await pause(20);
    expect(kept).toHaveLength(1);
    expect(kept[0].command.payload).toHaveProperty('default_venue_id', null);
    expect(kept[0].command.payload).not.toHaveProperty('default_city_id');
    first.unmount();
    hang = false;
    mount({ ...DRAFT, venue: null, description: 'x' }, readEarlyResume(SID));
    await pause(1200);
    expect(upserts()).toHaveLength(1);
    expect(upserts()[0].command.payload).not.toHaveProperty('default_city_id');
  });
});
