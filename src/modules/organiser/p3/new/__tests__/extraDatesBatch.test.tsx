// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// N+1 sweep 2 item 4: every picked date goes in one all-or-nothing call.
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: async (_id: string, f: File) => `https://img.example/${f.name}` }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => null }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => false }));

import { blankCreate } from '../model';
import { useCreateSave } from '../useCreateSave';
import { fakeBatchSave } from '@/lib/__tests__/helpers/fakeBatch';
import { rawWorkspace } from '../../../events/__tests__/fixtures';

type Env = { idempotency_key: string; expected_version?: number; command: { kind: string; payload: Record<string, unknown> } };
let sent: Env[] = [];
let fail: (e: Env) => boolean = () => false;
let version = 0;
let batches: Env[][] = [];

beforeEach(() => {
  sent = []; fail = () => false; version = 0; batches = [];
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_envelopes?: Env[]; p_series_id?: string }) => {
    if (fn === 'admin_event_workspace_p5') return { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version }, []), error: null };
    if (fn === 'organiser_date_commands_batch_v1') {
      batches.push(args.p_envelopes!);
      const before = version;
      const answer = await fakeBatchSave(args.p_envelopes!, true, (env: Env) => {
        if (fail(env)) return { error: { code: 'P0001', message: 'date_taken: already on the event' } };
        version += 1;
        return { data: { ok: true, new_version: version } };
      });
      if (answer.data.undone) version = before;
      return answer;
    }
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
const draft = { ...blankCreate('other_dates', SID), name: 'Friday Bachata', firstDate: '2026-11-06', extraDates: ['2026-11-13', '2026-11-20', '2026-11-27'], sessions: [] };
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);
const start = () => renderHook(() => useCreateSave({ draft, cover: null, organiser: org as never, today: '2026-11-02' }), { wrapper });
const dateOf = (e: Env) => Object.values(e.command.payload).find((v) => /^2026-11-/.test(String(v)));

describe('extra dates', () => {
  it('three dates are one call; only the first names the version, each has its own key', async () => {
    const hook = start();
    await act(async () => { await hook.result.current.run(false); });
    expect(sent.filter((e) => e.command.kind === 'series.add_date')).toHaveLength(0);
    expect(batches).toHaveLength(1);
    expect(batches[0].map(dateOf)).toEqual(['2026-11-13', '2026-11-20', '2026-11-27']);
    expect(batches[0].map((e) => e.expected_version)).toEqual([1, undefined, undefined]);
    expect(new Set(batches[0].map((e) => e.idempotency_key)).size).toBe(3);
  });
  it('one refused: none is saved, all three are named, and Try again sends the same three keys', async () => {
    fail = (e) => dateOf(e) === '2026-11-20';
    const hook = start();
    await act(async () => { await hook.result.current.run(false); });
    expect(hook.result.current.state).toMatchObject({ s: 'partial', left: ['date:2026-11-13', 'date:2026-11-20', 'date:2026-11-27'] });
    expect(version).toBe(1);
    fail = () => false;
    await act(async () => { await hook.result.current.retry(); });
    expect(batches).toHaveLength(2);
    expect(batches[1].map((e) => e.idempotency_key)).toEqual(batches[0].map((e) => e.idempotency_key));
    expect(version).toBe(4);
  });
});
