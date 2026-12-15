// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ missing: [] as { code: string; section: string }[], on: false, sessions: [] as unknown[], detail: null as unknown, saveNow: null as unknown }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => (hoisted.detail ? Promise.resolve(hoisted.detail) : new Promise(() => undefined)),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-04', version: 1, editable: true, notEditableReason: null, sessions: hoisted.sessions, sessionPeople: [] }),
}));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({
  ...((await orig()) as object),
  useGoLiveCheck: () => ({ data: { ready: false, eventMissing: hoisted.missing }, isError: false }),
}));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [] }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) });
  return { ...m, flags };
});
vi.mock('../saveNow', async (orig) => ({ ...((await orig()) as object), useSaveNow: () => ({ saveNow: hoisted.saveNow, toast: null, onToastDone: () => undefined, busy: false, error: null, failed: false, forget: () => undefined }) }));
import { EditorV2 } from '../EditorV2';
import { NightBody } from '../NightBody';

const mk = (status: string, id = 'a') => ({ id, occurrence_date: '2026-12-04', lifecycle_status: status, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 });
const ws = (format: string, status = 'cancelled') => ({ series: { id: 's1', format, name: 'Fridays', lifecycle_status: 'live', slug: 'fridays' }, dates: [mk(status)] }) as unknown as EventWorkspace;
afterEach(() => { cleanup(); hoisted.on = false; hoisted.sessions = []; hoisted.detail = null; });
const body = (over: { soldCount?: number; status?: string } = {}) => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter>
    <NightBody ws={ws('recurring')} date={mk(over.status ?? 'cancelled') as never} onSave={vi.fn() as never} onBack={vi.fn()} soldCount={over.soldCount ?? 0}
      onCancelNight={vi.fn()} onBringBack={vi.fn()} after={<p data-testid="after-x">after</p>}><p data-testid="kids-x">kids</p></NightBody>
  </MemoryRouter></QueryClientProvider>);

describe('ev-cancel: cancelled date page (item 3)', () => {
  it('flag on: only the cancelled block', () => {
    hoisted.on = true; hoisted.sessions = [{ id: 'x1', type: 'class', title: 'Beginners class', start_time: '20:00:00', end_time: '21:00:00', level_keys: [] }];
    body();
    expect(screen.getByTestId('cancel-area')).toBeTruthy();
    expect(screen.getByTestId('bring-open')).toBeTruthy();
    for (const t of ['nb-chips', 'nb-add', 'nb-price', 'nb-quiet', 'kids-x', 'after-x']) expect(screen.queryByTestId(t)).toBeNull();
  });
  it('flag on, tickets sold: children stay', () => {
    hoisted.on = true;
    body({ soldCount: 3 });
    expect(screen.getByTestId('kids-x')).toBeTruthy();
    expect(screen.queryByTestId('after-x')).toBeNull();
    expect(screen.queryByTestId('nb-chips')).toBeNull();
  });
  it('flag off: the night card as today (chips, children, after)', () => {
    body();
    expect(screen.queryByTestId('night-body')).toBeTruthy();
    expect(screen.getByTestId('nb-chips')).toBeTruthy();
    expect(screen.getByTestId('kids-x')).toBeTruthy();
    expect(screen.getByTestId('after-x')).toBeTruthy();
  });
});

describe('ev-cancel: no toast on bring back (item 4)', () => {
  const run = async (on: boolean) => {
    hoisted.on = on; hoisted.saveNow = vi.fn(async () => ({ ok: true, error: null }));
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/e']}><EditorV2 ws={ws('recurring')} /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByTestId('bring-open'));
    if (!on) fireEvent.click(await screen.findByTestId('bring-go'));
    else await waitFor(() => expect((hoisted.saveNow as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1));
    return (hoisted.saveNow as ReturnType<typeof vi.fn>).mock.calls[0];
  };
  it('flag on: quiet save', async () => {
    const c = await run(true);
    expect(c[3]).toEqual({ noUndo: true, quiet: true });
  });
  it('flag off: toast kept', async () => {
    const c = await run(false);
    expect(c[2]).toMatch(/^Brought back/);
    expect(c[3]).toEqual({ noUndo: true, quiet: false });
  });
});

describe('ev-cancel: sheet css (items 1, 2)', () => {
  const css = readFileSync('src/modules/organiser/p3/v2/cancelSheets.css', 'utf8');
  const rule = (sel: string) => css.split('\n').find((l) => l.startsWith(sel)) ?? '';
  it('panel gap 10px, rows divided, ghost border 1.5px', () => {
    expect(rule('.ev2-sheet.cn1 .ev2-sheet-panel {')).toMatch(/gap: 10px/);
    expect(rule('.cn1 .cn1-row {')).toMatch(/min-height: 56px.*box-sizing: border-box.*border-bottom: 1px solid #E8E2DC/);
    expect(rule('.cn1 .cn1-ghost,')).toMatch(/border: 1\.5px solid #E8E2DC/);
  });
});
