// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DraftSession } from '../../../shared/programmeModel';

const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? flag.on : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../../dates/peoplePicker', async (orig) => ({ ...(await orig<typeof import('../../../dates/peoplePicker')>()), searchPickerRows: vi.fn(async () => []) }));

import { SessionSheetV2, type SessionSheetProps } from '../SessionSheetV2';

const stored = (over: Partial<DraftSession> = {}): DraftSession => ({ key: 's1', original: { id: 's1' }, type: 'class', title: 'Salsa', start: '19:00', end: '20:00', levels: ['beginner'], removed: false, people: [], ...over });
function open(row: DraftSession | null, extra: Partial<SessionSheetProps> = {}) {
  const fns = { onDone: vi.fn(), onRemove: vi.fn(), onClose: vi.fn() };
  render(<QueryClientProvider client={new QueryClient()}><SessionSheetV2 row={row} count={2} ctx="night" dayLabel="Fri 11 Dec" {...fns} {...extra} /></QueryClientProvider>);
  return fns;
}
const btn = (n: string) => screen.getByRole('button', { name: n });
afterEach(cleanup);

describe('SessionSheetV2 new look (organiserMatchEventPage)', () => {
  it('add: Type chips first, Name label, "Add it", Close word', () => {
    flag.on = true;
    const f = open(null);
    expect(screen.getByRole('dialog', { name: 'Add a class or party' })).toBeTruthy();
    expect(screen.getByLabelText('Name')).toBeTruthy();
    expect(btn('Close')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '19:00' } });
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '20:00' } });
    fireEvent.click(btn('Add it'));
    expect(f.onDone).toHaveBeenCalledTimes(1);
  });
  it('add: bad times keep typed input and show the error', () => {
    flag.on = true;
    const f = open(null);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Keep me' } });
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '' } });
    fireEvent.click(btn('Add it'));
    expect(f.onDone).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Keep me');
  });
  it('party / performance show their people block; no Level', () => {
    flag.on = true;
    open(null);
    fireEvent.click(btn('Party'));
    expect(screen.getByTestId('grp-DJs')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Beginner' })).toBeNull();
    fireEvent.click(btn('Performance'));
    expect(screen.getByText('The team adds performers.')).toBeTruthy();
  });
  it('edit: no Type chips, "This changes X only", untouched Publish hands the row back unchanged (the parent sends nothing)', () => {
    flag.on = true;
    const f = open(stored());
    expect(screen.queryByRole('button', { name: 'Party' })).toBeNull();
    expect(screen.getByText('This changes Fri 11 Dec only.')).toBeTruthy();
    fireEvent.click(btn('Publish change'));
    expect(f.onDone).toHaveBeenCalledTimes(1);
    expect(f.onDone.mock.calls[0][0]).toMatchObject({ title: 'Salsa', start: '19:00', end: '20:00', levels: ['beginner'] });
  });
  it('not-running and rooms are drawn only when passed', () => {
    flag.on = true;
    open(stored());
    expect(screen.queryByRole('button', { name: /Not running/ })).toBeNull();
    expect(screen.queryByText('Room')).toBeNull();
    cleanup();
    const onToggle = vi.fn(); const onChange = vi.fn();
    open(stored(), { notRunning: { running: true, dateLabel: 'Fri 11 Dec', onToggle }, rooms: { options: ['Main room', 'Studio'], value: 'Main room', onChange } });
    fireEvent.click(btn('Not running on Fri 11 Dec'));
    expect(onToggle).toHaveBeenCalled();
    expect(btn('Main room').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(btn('Studio'));
    expect(onChange).toHaveBeenCalledWith('Studio');
    cleanup();
    open(stored(), { notRunning: { running: false, dateLabel: 'Fri 11 Dec', onToggle } });
    expect(btn('Running again on Fri 11 Dec')).toBeTruthy();
  });
  it('edit: Remove this one disabled at one session, with a reason', () => {
    flag.on = true;
    open(stored(), { count: 1 });
    expect((btn('Remove this one') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('An event needs at least one class or party.')).toBeTruthy();
  });
  it('edit with no stored room and every chip fixed: no Room field; a stored room or a new session still shows it', () => {
    flag.on = true;
    const rooms = (value: string | null) => ({ options: ['Main room', 'Studio'], value, onChange: vi.fn(), fixedWhy: 'Rooms change on the event page.' });
    open(stored(), { rooms: rooms(null) });
    expect(screen.queryByText('Room')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Studio' })).toBeNull();
    cleanup();
    open(stored(), { rooms: rooms('Studio') });
    expect(screen.getByText('Room')).toBeTruthy();
    cleanup();
    open(null, { rooms: rooms(null) });
    expect(screen.getByText('Room')).toBeTruthy();
  });
  it('skipped session: Remove this one is disabled', () => {
    flag.on = true;
    open(stored({ removed: true }), { count: 3 });
    expect((btn('Remove this one') as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    open(stored(), { count: 3 });
    expect((btn('Remove this one') as HTMLButtonElement).disabled).toBe(false);
  });
  it('flag off keeps today\'s words', () => {
    flag.on = false;
    open(null);
    expect(screen.getByLabelText('Title')).toBeTruthy();
    expect(btn('Done')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add it' })).toBeNull();
  });
  it('stored session: type chips follow the locked rule, an unsaved draft row keeps them', () => {
    flag.on = true;
    open(stored());
    expect(screen.queryByRole('button', { name: 'Party' })).toBeNull();
    cleanup();
    open(stored({ original: null }));
    expect(btn('Party')).toBeTruthy();
  });
});
