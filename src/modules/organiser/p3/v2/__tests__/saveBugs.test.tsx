// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ rpc: vi.fn(), mine: [] as unknown[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc, auth: {}, from: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ useSeriesRole: () => ({ role: 'owner', loading: false, myPages: h.mine }) }));
import { applyEdits, editList, runHeld, type SaveHold, type WriteStep } from '../editorModel';
import { useSaveNow } from '../saveNow';
import { useV2Save } from '../SaveBar';
import { MusicSheet } from '../MusicSheet';
import { OrgSheet } from '../OrgSheet';
import { VERSION_CONFLICT } from '../../../shared/copy';

/*
 * Three save bugs of the event editor, each failing on main before the fix:
 * 1. a value set back to an earlier one was skipped as "already saved"; 2. a two-command save could stop half-way;
 * 3. a sheet's old list overwrote someone else's change after a version conflict.
 */
type Env = { target_id: string; expected_version?: number; idempotency_key: string; command: { kind: string; payload: Record<string, unknown> } };
const upsert = (payload: Record<string, unknown>, part = 'Name'): WriteStep => ({ part, target: 'series', id: 's1', version: null, command: { kind: 'series.upsert', payload }, order: 0 });
const night = (url: string | null, version = 3): WriteStep => ({ part: 'Flyer (Fri)', target: 'occurrence', id: 'o1', version, command: { kind: 'occurrence.set_override', payload: { cover_image_url: url } }, order: 1 });

/**
 * The server as read on prod: a known key replays BEFORE the version check, a stale version is refused, a batch is all or
 * nothing with `batch_item:<n>` in DETAIL, and a later event command in a batch takes the version the first one left.
 */
function server() {
  let st = { v: { s1: 7, o1: 3 } as Record<string, number>, row: {} as Record<string, unknown>, seen: {} as Record<string, unknown>, writes: 0 };
  const calls: { fn: string; envs: Env[] }[] = [];
  const s = { calls, lose: 0, refuse: null as string | null, get row() { return st.row; }, get v() { return st.v; }, get writes() { return st.writes; }, other: () => { st.v.s1 += 1; } };
  const one = (e: Env) => {
    if (st.seen[e.idempotency_key]) return st.seen[e.idempotency_key];
    if (e.expected_version != null && e.expected_version !== st.v[e.target_id]) throw new Error(`version_conflict: expected ${e.expected_version}, got ${st.v[e.target_id]}`);
    if (s.refuse && s.refuse in e.command.payload) throw new Error('permission_denied: no');
    st.v[e.target_id] += 1; st.writes += 1;
    for (const [k, x] of Object.entries(e.command.payload)) st.row[`${e.target_id}.${k}`] = x;
    return (st.seen[e.idempotency_key] = { ok: true, new_version: st.v[e.target_id] });
  };
  h.rpc.mockImplementation(async (fn: string, a: { p_envelope?: Env; p_items?: { envelope: Env }[] }) => {
    const envs = fn === 'event_command_batch_p5' ? a.p_items!.map((i) => i.envelope) : a.p_envelope ? [a.p_envelope] : [];
    if (!envs.length) return { data: null, error: null };
    calls.push({ fn, envs });
    const was = structuredClone(st);
    const left: Record<string, number> = {};
    const results: unknown[] = [];
    for (const [n, e] of envs.entries()) {
      try {
        const series = e.command.kind.startsWith('series.');
        const r = one(series && left[e.target_id] ? { ...e, expected_version: left[e.target_id] } : e) as { new_version: number };
        if (series) left[e.target_id] = r.new_version;
        results.push(r);
      } catch (x) {
        st = was;
        return { data: null, error: { code: 'P0001', message: (x as Error).message, details: fn === 'event_command_batch_p5' ? `batch_item:${n}` : null } };
      }
    }
    if (s.lose > 0) { s.lose -= 1; return { data: null, error: { message: 'TypeError: Failed to fetch' } }; }
    return { data: fn === 'event_command_batch_p5' ? { ok: true, results } : results[0], error: null };
  });
  return s;
}
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
/** The editor's real save hook; `v` is the event version the page has read. */
const editor = (v = 7) => renderHook(({ version }) => useSaveNow('s1', version), { wrapper, initialProps: { version: v } });
type Ed = ReturnType<typeof editor>;
const save = async (ed: Ed, steps: WriteStep[], before: Record<string, unknown>[] = []) => {
  let r: Awaited<ReturnType<Ed['result']['current']['saveNow']>> | undefined;
  await act(async () => { r = await ed.result.current.saveNow(steps, before); });
  return r!;
};
const pair = (url: string | null, version = 3): WriteStep[] => [{ ...night(url, version), together: true }, { ...upsert({ name: 'N', default_cover_image_url: url }, 'Flyer'), together: true }];

beforeEach(() => { h.mine = []; });
afterEach(() => { cleanup(); h.rpc.mockReset(); });

describe('bug 1: "Saved" is true', () => {
  it('Alpha lands, Beta lands, back to Alpha: Alpha is really written again', async () => {
    let name = ''; let v = 7; let n = 0; let bad = true;
    const send = async (s: WriteStep) => { if (bad && s.part === 'Price') throw new Error('permission_denied'); v += 1; if (s.part === 'Name') name = String(s.command!.payload.name); return { new_version: v }; };
    const price = upsert({ default_passes: [] }, 'Price');
    const run = (nm: string, hold: SaveHold | null) => runHeld([upsert({ name: nm }), price], hold, v, send, () => `k${(n += 1)}`);
    const a = await run('Alpha', null);
    const b = await run('Beta', a.hold);
    expect(name).toBe('Beta');
    bad = false;
    const c = await run('Alpha', b.hold);
    expect(c.error).toBeNull();
    expect(name).toBe('Alpha');
  });
  it('a lost Alpha, then Beta lands, then Alpha: a new command, not a replay of the old one', async () => {
    const keys: string[] = []; let n = 0; let call = 0;
    const send = async (s: WriteStep, _v: number | null, _o: number | null, key: string) => {
      call += 1; keys.push(key);
      if (call === 1) throw new TypeError('Failed to fetch');
      if (s.part === 'Price' && call < 5) throw new Error('permission_denied');
      return { new_version: 7 + call };
    };
    const newKey = () => `k${(n += 1)}`;
    const price = upsert({ default_passes: [] }, 'Price');
    const a = await runHeld([upsert({ name: 'Alpha' })], null, 7, send, newKey);
    const b = await runHeld([upsert({ name: 'Beta' }), price], a.hold, 8, send, newKey);
    await runHeld([upsert({ name: 'Alpha' })], b.hold, 9, send, newKey);
    expect(keys[3]).not.toBe(keys[0]);
  });
  it('both answers lost (Alpha, then Beta), then back to Alpha: Alpha is really written', async () => {
    const s = server(); s.lose = 2;
    const ed = editor();
    await save(ed, [upsert({ name: 'Alpha' })]);
    ed.rerender({ version: 8 });
    await save(ed, [upsert({ name: 'Beta' })]);
    ed.rerender({ version: 9 });
    expect(s.row['s1.name']).toBe('Beta');
    expect((await save(ed, [upsert({ name: 'Alpha' })])).ok).toBe(true);
    expect(s.row['s1.name']).toBe('Alpha');
  });
  it('go live: no signal, then an edit elsewhere on the page, then again: no false "someone changed this"', async () => {
    const live: WriteStep = { ...upsert({}), command: { kind: 'series.set_lifecycle', payload: { to: 'live' } } };
    const s = server();
    h.rpc.mockImplementationOnce(async () => ({ data: null, error: { message: 'TypeError: Failed to fetch' } })); // never reached the server
    const bar = renderHook(({ v }) => useV2Save('s1', v), { wrapper, initialProps: { v: 7 } });
    let ok = true;
    await act(async () => { ok = await bar.result.current.run([live], 7); });
    expect(ok).toBe(false);
    s.other(); bar.rerender({ v: 8 });
    await act(async () => { ok = await bar.result.current.run([live], 8); });
    expect(ok).toBe(true);
  });
  it('a night cancelled, then back on, is cancelled again for real; other landed nights are still not sent twice', async () => {
    const cancel = (id: string, cancelled: boolean): WriteStep => ({ part: id, target: 'occurrence', id, version: 1, command: { kind: 'occurrence.cancel', payload: { cancelled } }, order: 1 });
    const sent: string[] = []; let bad = true; let n = 0;
    const send = async (s: WriteStep) => { if (bad && s.id === 'z') throw new Error('daily_edit_cap'); sent.push(`${s.id}:${s.command!.payload.cancelled}`); return { new_version: 2 }; };
    const run = (steps: WriteStep[], hold: SaveHold | null) => runHeld(steps, hold, 7, send, () => `k${(n += 1)}`);
    const a = await run([cancel('x', true), cancel('y', true), cancel('z', true)], null);
    expect(a.landed).toBe(2);
    const b = await run([cancel('x', false), cancel('z', false)], a.hold);
    bad = false;
    await run([cancel('x', true), cancel('y', true), cancel('z', true)], b.hold);
    expect(sent).toEqual(['x:true', 'y:true', 'x:false', 'x:true', 'z:true']);
  });
});

describe('bug 2: a two-command save is all or nothing', () => {
  it('one call; the second command refused: nothing is saved, that part is named first, the words are the usual ones', async () => {
    const s = server(); s.refuse = 'default_cover_image_url';
    const ed = editor();
    const r = await save(ed, pair('a.jpg'));
    expect(s.calls.map((c) => c.fn)).toEqual(['event_command_batch_p5']);
    expect(s.row).toEqual({});
    expect(r).toMatchObject({ ok: false, landed: 0, total: 2 });
    expect(ed.result.current.error).toBe('You cannot make that change here. Ask the Bachata Calendar team.');
    expect(ed.result.current.failed).toEqual(['Flyer', 'Flyer (Fri)']);
  });
  it('the answer is lost after the server saved it: the retry writes nothing twice', async () => {
    const s = server(); s.lose = 1;
    const ed = editor();
    expect((await save(ed, pair('a.jpg'))).ok).toBe(false);
    ed.rerender({ version: 8 }); // the page has read the event again
    expect((await save(ed, pair('a.jpg', 4))).ok).toBe(true);
    expect(s.writes).toBe(2);
  });
  it('someone else saved first: refused, then the retry on the version read again goes through', async () => {
    const s = server(); s.other();
    const ed = editor();
    expect((await save(ed, pair('a.jpg'))).ok).toBe(false);
    expect(ed.result.current.error).toBe(VERSION_CONFLICT);
    expect(s.row).toEqual({});
    ed.rerender({ version: 8 });
    expect((await save(ed, pair('a.jpg'))).ok).toBe(true);
  });
  it('two event commands: only the first carries the version', async () => {
    const s = server();
    const two = [{ ...upsert({ name: 'A' }), together: true as const }, { ...upsert({ name: 'B' }), together: true as const }];
    expect((await save(editor(), two)).ok).toBe(true);
    expect(s.calls[0].envs.map((e) => e.expected_version)).toEqual([7, undefined]);
  });
  it('Undo before the page has read the event again puts both back, in one call', async () => {
    const s = server();
    const ed = editor();
    await save(ed, pair('b.jpg'), [{ cover_image_url: null }, { name: 'N', default_cover_image_url: 'a.jpg' }]);
    await act(async () => { ed.result.current.toast!.onUndo!(); await new Promise((r) => { setTimeout(r, 5); }); });
    expect(ed.result.current.toast!.text).toBe('Undone');
    expect(s.row).toMatchObject({ 'o1.cover_image_url': null, 's1.default_cover_image_url': 'a.jpg' });
    expect(s.calls).toHaveLength(2);
  });
  it('a double tap sends one call', async () => {
    const s = server();
    const ed = editor();
    await act(async () => { await Promise.all([ed.result.current.saveNow(pair('a.jpg')), ed.result.current.saveNow(pair('a.jpg'))]); });
    expect(s.calls).toHaveLength(1);
  });
});

describe('bug 3: a sheet applies its taps to the latest list', () => {
  it('Music: after a conflict the second Done keeps what someone else added and dropped', () => {
    const onSave = vi.fn();
    const ui = (current: string[]) => <MusicSheet current={current} onSave={onSave} onClose={vi.fn()} />;
    const r = render(ui(['Old style', 'Gone style']));
    const chip = document.querySelector('.tchip')!;
    fireEvent.click(chip);
    fireEvent.click(screen.getByTestId('music-done'));
    r.rerender(ui(['Old style', 'Their style']));
    fireEvent.click(screen.getByTestId('music-done'));
    expect(onSave.mock.calls.map((c) => c[0])).toEqual([[chip.textContent, 'Old style', 'Gone style'], [chip.textContent, 'Old style', 'Their style']]);
  });
  it('Organisers: a page someone else added stays; the list never goes down to nobody', () => {
    h.mine = [{ id: 'p2', name: 'Two', lifecycle_status: 'live', avatar_url: null }];
    const onSave = vi.fn(); const onClose = vi.fn();
    const ui = (stored: string[]) => <OrgSheet stored={stored} names={{ p1: 'One', p2: 'Two', p3: 'Three' }} seriesId="s1" lifecycle="live" onSave={onSave} onClose={onClose} />;
    const r = render(ui(['p1', 'p2']), { wrapper });
    fireEvent.click(screen.queryByRole('button', { name: 'One' }) ?? screen.getByRole('button', { name: /remove one/i }));
    fireEvent.click(screen.getByTestId('org-done'));
    r.rerender(ui(['p1', 'p2', 'p3']));
    fireEvent.click(screen.getByTestId('org-done'));
    expect(onSave.mock.calls.map((c) => c[1])).toEqual([['p2'], ['p2', 'p3']]);
    r.rerender(ui(['p1']));
    fireEvent.click(screen.getByTestId('org-done'));
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('a tap and a tap back is no edit; a tap back after someone else added it takes it off', () => {
    expect(editList(['a'], editList(['a'], {}, 'a', false), 'a', true)).toEqual({});
    const added = editList([], {}, 'b', true);
    expect(applyEdits(['b'], editList(['b'], added, 'b', false))).toEqual([]);
  });
});
