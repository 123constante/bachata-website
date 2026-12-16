// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-15' }));
import { PausedCard } from '../PausedCard';

afterEach(cleanup);
const NIGHTS = ['2026-12-16', '2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13', '2027-01-20'];
const mkWs = (backOn: string | null) => ({
  series: { id: 's1', name: 'Coco Loco', version: 4, lifecycle_status: 'paused', removed_dates: [] },
  dates: NIGHTS.map((d, i) => ({ id: `o${i}`, occurrence_date: d, lifecycle_status: 'scheduled' })),
  backOn,
}) as unknown as EventWorkspace;
type Save = (steps: { command: unknown }[], before: unknown[], label: string, o?: unknown) => Promise<{ ok: boolean; error: string | null; raw?: { text: string; network: boolean } | null }>;
const mount = (o: { backOn?: string | null; save?: Save; keep?: boolean; openPicker?: boolean; onResume?: () => void; onParamUsed?: () => void; onNotPaused?: () => void } = {}) => {
  const save = vi.fn(o.save ?? (async () => ({ ok: true, error: null })));
  const qc = new QueryClient();
  const inv = vi.spyOn(qc, 'invalidateQueries');
  render(<QueryClientProvider client={qc}><PausedCard ws={mkWs(o.backOn === undefined ? '2027-01-20' : o.backOn)} saveNow={save as never} onResume={o.onResume ?? vi.fn()} keep={o.keep} openPicker={o.openPicker} onParamUsed={o.onParamUsed} onNotPaused={o.onNotPaused} /></QueryClientProvider>);
  return { save, inv };
};
const text = () => document.body.textContent ?? '';

describe('PausedCard width (pause-until W6)', () => {
  it('drops the .grp gutter on the shell page only, so the card is 358px at x=16 like mockup v5', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/modules/organiser/p3/v2/eventStatus.css', 'utf8');
    expect(css).toMatch(/\.evs-page \.grp\[data-testid='paused-card'\]\s*\{\s*padding:\s*0;\s*\}/);
    mount();
    expect(screen.getByTestId('paused-card').className).toBe('grp');
  });
});

describe('PausedCard', () => {
  it('shows Back on <day> from ws.backOn and the auto-live line', () => {
    mount();
    expect(screen.getByTestId('paused-head').textContent).toBe('Paused, back Wed 20 Jan 2027'); // W5 year rule: next year prints the year
    expect(text()).toContain('Goes live by itself at 6am that day.');
  });
  it('null backOn shows the mockup no-date line and Add a back-on date opens the picker', () => {
    mount({ backOn: null });
    expect(screen.getByTestId('paused-head').textContent).toBe('Paused, no date. Add a back-on date');
    expect(text()).not.toMatch(/Not sure yet\. We remind|no date yet|Kept\./);
    fireEvent.click(screen.getByTestId('paused-add-date'));
    expect(screen.getAllByTestId('evs-quick').length).toBeGreaterThan(0);
  });
  it('push back offers only dates after the current back-on date; Change the date offers all', () => {
    mount({ openPicker: true, backOn: '2026-12-30' });
    const dates = () => screen.getAllByTestId('evs-quick').map((b) => b.textContent);
    expect(dates().join('|')).not.toMatch(/16 Dec|23 Dec|30 Dec/);
    expect(dates().join('|')).toMatch(/Jan/);
    cleanup();
    mount({ backOn: '2026-12-30' });
    fireEvent.click(screen.getByTestId('paused-change'));
    expect(dates().join('|')).toMatch(/23 Dec/);
  });
  it('change mode never says pause (busy, error, blocked)', async () => {
    let n = 0;
    mount({ save: async () => (++n === 1 ? { ok: false, error: 'x', raw: { text: 'back_on_not_after_today', network: false } } : { ok: false, error: 'x', raw: { text: 'pause_blocked_by_bookings [{"date":"2026-12-16","occurrence_id":"a"}]', network: false } }) });
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getByRole('button', { name: /1 week/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back on 23 Dec' }));
    await waitFor(() => expect(text()).toContain('We could not save the date'));
    expect(text()).not.toMatch(/could not pause|Pausing/i);
    fireEvent.click(screen.getByTestId('evs-back'));
    fireEvent.click(screen.getByRole('button', { name: 'Back on 23 Dec' }));
    await waitFor(() => expect(text()).toContain("Can't change the date yet"));
    expect(text()).not.toMatch(/Can't pause|Then pause/);
  });
  it('Resume now calls onResume once', () => {
    const onResume = vi.fn();
    mount({ onResume });
    fireEvent.click(screen.getByTestId('paused-resume'));
    expect(onResume).toHaveBeenCalledTimes(1);
  });
  it('Change the date sends ONE series.set_back_on with the picked date', async () => {
    const { save } = mount();
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getByRole('button', { name: /1 week/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back on 23 Dec' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect((save.mock.calls[0][0][0] as { command: unknown }).command).toEqual({ kind: 'series.set_back_on', payload: { back_on: '2026-12-23' } });
    await waitFor(() => expect(screen.queryByTestId('evs-quick')).toBeNull());
  });
  it('Not sure yet sends back_on null', async () => {
    const { save } = mount();
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getByRole('button', { name: 'Not sure yet' }));
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect((save.mock.calls[0][0][0] as { command: unknown }).command).toEqual({ kind: 'series.set_back_on', payload: { back_on: null } });
  });
  it.each([
    ['network', { text: 'Failed to fetch', network: true }, /No signal/],
    ['retryable', { text: 'retryable: bookings check', network: false }, /Try again, we could not check bookings/],
    ['unknown', { text: 'PGRST500 secret_internal_detail', network: false }, /Try again in a moment/],
  ])('refusal (%s) is worded, never raw, and the picked date is kept', async (_n, raw, line) => {
    const { save } = mount({ save: async () => ({ ok: false, error: 'x', raw }) });
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getByRole('button', { name: /1 week/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back on 23 Dec' }));
    await waitFor(() => expect(screen.getByTestId('evs-error').textContent).toMatch(line));
    expect(text()).not.toMatch(/secret_internal_detail|PGRST|Failed to fetch|back_on_not_after_today/);
    expect(screen.getByTestId('evs-kept').textContent).toBe('Back on Wed 23 Dec');
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect((save.mock.calls[1][0][0] as { command: { payload: unknown } }).command.payload).toEqual({ back_on: '2026-12-23' });
  });
  it('bad date is worded with no retry button and the picked date shown', async () => {
    mount({ save: async () => ({ ok: false, error: 'x', raw: { text: 'back_on_not_after_today', network: false } }) });
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getByRole('button', { name: /1 week/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back on 23 Dec' }));
    await waitFor(() => expect(screen.getByTestId('evs-error').textContent).toMatch(/Pick a day after today/));
    expect(text()).not.toContain('back_on_not_after_today');
    expect(screen.getByTestId('evs-kept').textContent).toBe('Back on Wed 23 Dec');
  });
  it('blocked refusal lists the nights', async () => {
    mount({ save: async () => ({ ok: false, error: 'x', raw: { text: 'pause_blocked_by_bookings [{"date":"2026-12-16","occurrence_id":"a"}]', network: false } }) });
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getByRole('button', { name: /1 week/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back on 23 Dec' }));
    await waitFor(() => expect(screen.getByTestId('evs-blocked-head')).toBeTruthy());
  });
  it('notPaused refreshes the workspace, closes the picker, shows no raw text', async () => {
    const onNotPaused = vi.fn();
    const { inv } = mount({ onNotPaused, save: async () => ({ ok: false, error: 'x', raw: { text: 'series_not_paused', network: false } }) });
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getByRole('button', { name: /1 week/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back on 23 Dec' }));
    await waitFor(() => expect(inv).toHaveBeenCalledWith({ queryKey: ['org-event-workspace', 's1'] }));
    expect(screen.queryByTestId('evs-quick')).toBeNull();
    expect(text()).not.toContain('series_not_paused');
    expect(onNotPaused).toHaveBeenCalledTimes(1);
  });
  it('keep: highlighted, writes nothing, reports the param used', () => {
    const onParamUsed = vi.fn();
    const { save } = mount({ keep: true, onParamUsed });
    expect(screen.getByTestId('paused-target').getAttribute('data-kept')).toBe('true');
    expect(text()).not.toMatch(/Kept|Nothing changed/);
    expect(save).not.toHaveBeenCalled();
    expect(onParamUsed).toHaveBeenCalledTimes(1);
  });
  it('pushback: opens the picker at once; plain card has no highlight', () => {
    mount({ openPicker: true, backOn: '2026-12-23' });
    expect(screen.getAllByTestId('evs-quick').length).toBeGreaterThan(0);
    cleanup();
    mount();
    expect(screen.getByTestId('paused-target').getAttribute('data-kept')).toBe('false');
    expect(screen.queryByTestId('evs-quick')).toBeNull();
  });
});
