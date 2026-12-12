// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// Review 3073 r1 F1: a step that landed counts as done only while its command is unchanged, so an edit or a removal
// made after the sessions step landed is sent on the next Go live / Try again.
const rpc = vi.hoisted(() => vi.fn());
const srv = vi.hoisted(() => ({ questions: false, failLive: false }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: async () => 'https://img.example/c.jpg' }));
vi.mock('../../../shared/createCity', () => ({ resolveCreateCityId: async () => 'c1' }));
vi.mock('../../../home/onboarding/golive/profileLeft', () => ({ profileQuestionsLeft: async () => srv.questions }));

import { blankCreate, type CreateDraft } from '../model';
import { useCreateSave } from '../useCreateSave';
import { rawWorkspace } from '../../../events/__tests__/fixtures';
import { emptyForm, type SessForm } from '../../data/sessions';

type Env = { command: { kind: string; payload: Record<string, unknown> } };
const ORG = { id: 'org1', name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] };
let sent: Env[] = [];
let version = 0;
beforeEach(() => {
  sent = []; version = 0; srv.questions = false; srv.failLive = false;
  try { window.sessionStorage.clear(); } catch { /* none */ }
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string, args: { p_envelope?: Env; p_series_id?: string }) => {
    if (fn === 'admin_event_workspace_p5') return { data: rawWorkspace({ id: args.p_series_id, lifecycle_status: 'draft', version }, []), error: null };
    if (fn !== 'series_command_p5') return { data: [], error: null };
    const env = args.p_envelope!;
    sent.push(env);
    if (srv.failLive && env.command.kind === 'series.set_lifecycle') return { data: null, error: { message: 'boom' } };
    return { data: { ok: true, new_version: (version += 1) }, error: null };
  });
});
afterEach(cleanup);

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>
);
const S = (o: Partial<SessForm>): SessForm => ({ ...emptyForm('class'), ...o });
const A = S({ title: 'Salsa class', start: '20:00', end: '21:00' });
const B = S({ type: 'party', title: 'Party', start: '21:00', end: '23:00' });
const draftOf = (sessions: SessForm[]): CreateDraft => ({
  ...blankCreate('one_date', '0b0b0b0b-1111-4222-8333-444455556666'), name: 'Salsa Sunday', firstDate: '2026-12-05',
  venue: { id: 'v1', name: 'The Hall', place: 'Soho', cityName: 'London' }, pay: ['cash'], sessions,
});
const mount = (sessions: SessForm[]) =>
  renderHook((p: { draft: CreateDraft }) => useCreateSave({ draft: p.draft, cover: new File(['x'], 'f.png'), organiser: ORG as never, today: '2026-11-02' }), { wrapper, initialProps: { draft: draftOf(sessions) } });
const kinds = () => sent.map((e) => e.command.kind);
const programs = () => sent.filter((e) => e.command.kind === 'series.set_program');
const days = (e: Env) => JSON.stringify(e.command.payload.days);

describe('F1: a change made after the sessions step landed is sent', () => {
  it('(a) Go live stops at details, a session end is edited, Go live again sends the new time', async () => {
    srv.questions = true;
    const h = mount([A]);
    await act(async () => { await h.result.current.run(true); });
    expect(programs()).toHaveLength(1);
    srv.questions = false;
    h.rerender({ draft: draftOf([{ ...A, end: '22:00' }]) });
    await act(async () => { await h.result.current.run(true); });
    expect(programs()).toHaveLength(2);
    expect(days(programs()[1])).toContain('22:00');
    expect(kinds().lastIndexOf('series.set_program')).toBeLessThan(kinds().length - 1); // before live
  });
  it('(b) live fails, a session is removed, Try again sends the new programme before live', async () => {
    srv.failLive = true;
    const h = mount([A, B]);
    await act(async () => { await h.result.current.run(true); });
    expect(programs()).toHaveLength(1);
    srv.failLive = false;
    h.rerender({ draft: draftOf([A]) });
    await act(async () => { await h.result.current.retry(); });
    expect(programs()).toHaveLength(2);
    expect(days(programs()[1])).not.toContain('Party');
    expect(kinds()[kinds().length - 1]).toBe('series.set_lifecycle');
  });
  it('(b2) every session removed sends the empty programme', async () => {
    srv.failLive = true;
    const h = mount([A]);
    await act(async () => { await h.result.current.run(false); await h.result.current.run(true); });
    srv.failLive = false;
    h.rerender({ draft: draftOf([]) });
    await act(async () => { await h.result.current.run(false); });
    expect(programs().at(-1)!.command.payload.days).toEqual([]);
  });
  it('(c) an unchanged retry sends sessions only once', async () => {
    srv.failLive = true;
    const h = mount([A, B]);
    await act(async () => { await h.result.current.run(true); });
    srv.failLive = false;
    await act(async () => { await h.result.current.retry(); });
    expect(programs()).toHaveLength(1);
  });
});
