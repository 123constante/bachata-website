// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const send = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u' } }) }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => send }));
import { WhenSheet } from '../WhenSheet';
import { throwIfFailed, useSaveNow } from '../saveNow';
import { V2 } from '../copy';
import type { WriteStep } from '../editorModel';

const wrap = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
const step = { part: 'x', target: 'series', id: 's1', version: 3, command: { kind: 'series.upsert', payload: { name: 'N' } }, order: 1 } as unknown as WriteStep;
const date = { id: 'o1', occurrence_date: '2026-11-26', version: 3, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0 } as WorkspaceDate;
afterEach(cleanup);

it('hunt_w3_b86_fixed: a second tap during a save is busy, with no error words', async () => {
  let release!: (v: unknown) => void;
  send.mockReturnValue(new Promise((r) => { release = r; }));
  const h = renderHook(() => useSaveNow('s1', 3), { wrapper: wrap });
  let first!: ReturnType<typeof h.result.current.saveNow>;
  await act(async () => {
    first = h.result.current.saveNow([step], [{ name: 'O' }]);
    const second = await h.result.current.saveNow([step], [{ name: 'O' }], undefined, { showFail: true });
    expect(second).toMatchObject({ ok: false, busy: true });
    expect(second.error).toBeFalsy();
    expect(() => throwIfFailed(second)).toThrow(/^$/);
  });
  expect(h.result.current.fail).toBeNull();
  await act(async () => { release({ new_version: 4 }); expect((await first).ok).toBe(true); });
  expect(send).toHaveBeenCalledTimes(1);
});
it('hunt_w3_b86_fixed: Save date is off and says Saving during the save, then works again after a failure', async () => {
  let release!: (v: { ok: boolean; error: string | null }) => void;
  const onSave = vi.fn(() => new Promise<{ ok: boolean; error: string | null }>((r) => { release = r; }));
  render(<WhenSheet date={date} oneOff today="2026-11-22" onSave={onSave} onClose={vi.fn()} />, { wrapper: wrap });
  fireEvent.change(document.getElementById('w-date')!, { target: { value: '2026-11-27' } });
  fireEvent.click(screen.getByText(V2.whenSheet.saveDate));
  const btn = await screen.findByText(V2.saving) as HTMLButtonElement;
  expect(btn.disabled).toBe(true);
  fireEvent.click(btn);
  expect(onSave).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('when-problem')).toBeNull();
  await act(async () => release({ ok: false, error: 'No signal' }));
  await waitFor(() => expect((screen.getByText(V2.whenSheet.saveDate) as HTMLButtonElement).disabled).toBe(false));
  expect(screen.getByTestId('when-problem').textContent).toBe('No signal');
  expect((document.getElementById('w-date') as HTMLInputElement).value).toBe('2026-11-27');
});
it('hunt_w3_b86_fixed: a busy answer keeps the sheet open with no failure', async () => {
  const onClose = vi.fn();
  render(<WhenSheet date={date} oneOff today="2026-11-22" onSave={async () => ({ ok: false, error: '', busy: true })} onClose={onClose} />, { wrapper: wrap });
  fireEvent.change(document.getElementById('w-date')!, { target: { value: '2026-11-27' } });
  await act(async () => { fireEvent.click(screen.getByText(V2.whenSheet.saveDate)); });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
});
