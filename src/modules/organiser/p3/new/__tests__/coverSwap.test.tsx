// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// P423: a photo changed or removed after it uploaded and a later step failed is what Try again saves.
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: async (_id: string, f: File) => `https://img.example/${f.name}` }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => null }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import { blankCreate } from '../model';
import { useCreateSave } from '../useCreateSave';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { command: { kind: string; payload: Record<string, unknown> } };
let sent: Env[] = [];
let fail: (e: Env) => boolean = () => false;
let version = 0;

beforeEach(() => {
  sent = []; fail = () => false; version = 0;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'admin_event_workspace_p5') return { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version }, []), error: null };
    if (fn === 'series_command_p5') {
      const env = args.p_envelope!;
      sent.push(env);
      if (fail(env)) return { data: null, error: { message: 'Failed to fetch' } };
      version += 1;
      return { data: { ok: true, new_version: version }, error: null };
    }
    return { data: null, error: { message: 'unexpected ' + fn } };
  });
});
afterEach(cleanup);

const SID = '11111111-1111-4111-8111-111111111111';
const org = { id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] };
const draft = { ...blankCreate('other_dates', SID), name: 'Friday Bachata', firstDate: '2026-11-06', extraDates: ['2026-11-13'], sessions: [] };
const a = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
const b = new File(['b'], 'b.jpg', { type: 'image/jpeg' });
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);
const covers = () => sent.map((e) => e.command.payload).filter((p) => p && 'default_cover_image_url' in p).map((p) => p.default_cover_image_url);
const isCover = (e: Env) => !!e.command.payload && 'default_cover_image_url' in e.command.payload;
const isLater = (e: Env) => e.command.kind !== 'series.upsert';

async function failThen(failing: (e: Env) => boolean, next: File | null) {
  fail = failing;
  const hook = renderHook(({ cover }) => useCreateSave({ draft, cover, organiser: org as never, today: '2026-11-02' }), { wrapper, initialProps: { cover: a as File | null } });
  await act(async () => { await hook.result.current.run(false); });
  expect(hook.result.current.state).toMatchObject({ s: 'partial' });
  fail = () => false;
  hook.rerender({ cover: next });
  return hook;
}
const retry = (hook: Awaited<ReturnType<typeof failThen>>) => act(async () => { await hook.result.current.retry(); });

describe('P423: the photo after a partial save', () => {
  it('changed after the photo saved and a later step failed: the new one is saved', async () => {
    const hook = await failThen(isLater, b);
    expect(hook.result.current.coverUploaded).toBe(false);
    await retry(hook);
    expect(covers()).toEqual(['https://img.example/a.jpg', 'https://img.example/b.jpg']);
  });
  it('changed after the cover step failed: only the new one is sent', async () => {
    const hook = await failThen(isCover, b);
    await retry(hook);
    expect(covers()).toEqual(['https://img.example/a.jpg', 'https://img.example/b.jpg']);
  });
  it('removed after the photo saved: the server copy is cleared', async () => {
    const hook = await failThen(isLater, null);
    await retry(hook);
    expect(covers()).toEqual(['https://img.example/a.jpg', null]);
  });
  it('removed after the cover send got no reply: cleared (it may have landed)', async () => {
    const hook = await failThen(isCover, null);
    await retry(hook);
    expect(covers()).toEqual(['https://img.example/a.jpg', null]);
  });
  it('the clear fails: Try again sends it again, once landed never again', async () => {
    const hook = await failThen(isLater, null);
    fail = isCover;
    await retry(hook);
    expect(hook.result.current.state).toMatchObject({ s: 'partial' });
    fail = () => false;
    await retry(hook);
    expect(covers()).toEqual(['https://img.example/a.jpg', null, null]);
  });
  it('P425: only the clear left and it fails: said, then Try again sends it', async () => {
    fail = isLater;
    const hook = renderHook((p) => useCreateSave({ ...p, organiser: org as never, today: '2026-11-02' }), { wrapper, initialProps: { draft, cover: a as File | null } });
    await act(async () => { await hook.result.current.run(false); });
    fail = isCover;
    // a blocked draft has nothing else to send, so the clear is the only write
    hook.rerender({ draft: { ...draft, name: ' ' }, cover: null });
    await act(async () => { await hook.result.current.retry(); });
    expect(hook.result.current.state).toMatchObject({ s: 'partial', left: ['cover'] });
    fail = () => false;
    await act(async () => { await hook.result.current.retry(); });
    expect(covers()).toEqual(['https://img.example/a.jpg', null, null]);
  });
  it('P426: typed fields that will not save are said, then Try again sends them', async () => {
    fail = () => true;
    const resume = { seriesId: SID, keys: [], sent: null };
    const hook = renderHook(() => useCreateSave({ draft, cover: null, organiser: org as never, today: '2026-11-02', resume }), { wrapper });
    // no venue yet, so Go live has nothing to send but the typed fields
    await act(async () => { await hook.result.current.run(true); });
    expect(hook.result.current.state).toMatchObject({ s: 'partial', left: ['create'] });
    const tries = sent.length;
    fail = () => false;
    await act(async () => { await hook.result.current.retry(); });
    expect(sent.slice(tries).some((e) => e.command.payload?.name === draft.name)).toBe(true);
  });
  it('kept: sent once', async () => {
    const hook = await failThen(isLater, a);
    await retry(hook);
    expect(covers()).toEqual(['https://img.example/a.jpg']);
  });
});
