// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const hoisted = vi.hoisted(() => ({ on: true, rows: [] as unknown[] }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) }) };
});
vi.mock('../../../dates/peoplePicker', async (orig) => ({
  ...((await orig()) as object),
  searchPickerRows: async () => hoisted.rows,
}));
import { PeoplePickerScreen } from '../PeoplePickerScreen';
import { ClassInvites, InviteReadySheet } from '../ClassInvites';
import { TeacherRow, UnclaimedTeachers } from '../UnclaimedTeachers';
import { PeopleGroup } from '../PeopleGroup';

const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
afterEach(() => { cleanup(); rpc.mockReset(); hoisted.on = true; hoisted.rows = []; });

describe('picker', () => {
  const picker = (look?: 'match') => wrap(<PeoplePickerScreen role="teaching" onIds={new Set()} onPick={vi.fn()} onBack={vi.fn()} onInvite={vi.fn()} look={look} />);
  it('flag on, no look prop: today\'s look and sublabel (Headliners, create flow)', async () => {
    hoisted.rows = [{ id: 'p1', name: 'Sofia', avatarUrl: null, sublabel: 'Madrid' }];
    picker();
    fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: 'so' } });
    expect(await screen.findByText('Madrid')).toBeTruthy();
    expect(screen.getByText('+ Invite \u201cso\u201d on WhatsApp')).toBeTruthy();
    expect(screen.getByTestId('people-picker').className).not.toContain('pm-picker');
  });
  it('flag on + look match: new look, invite row with curly quotes', async () => {
    hoisted.rows = [{ id: 'p1', name: 'Sofia', avatarUrl: null, sublabel: 'x' }];
    picker('match');
    fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: 'so' } });
    expect(await screen.findByText('Sofia')).toBeTruthy();
    expect(screen.getByText('+ Invite \u201cso\u201d on WhatsApp')).toBeTruthy();
    expect(screen.getByTestId('people-picker').className).toContain('pm-picker');
  });
  it('flag off: today\'s words and DOM', async () => {
    hoisted.on = false;
    picker();
    fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: 'zed' } });
    expect(await screen.findByText('+ Invite “zed” on WhatsApp')).toBeTruthy();
    expect(screen.getByTestId('people-picker').className).not.toContain('pm-picker');
  });
});

describe('invites', () => {
  const props = { occurrenceId: 'o1', itemId: 'i1', addedId: null, classTitle: 'Beginners', eventName: 'Fridays', dateLabel: 'Fri 11 Dec', canForward: true };
  const list = [{ invite_id: 'v1', display_name: 'James', program_item_id: 'i1', added_session_id: null, forward: false, made_on_date: null, last_sent_at: null, expires_at: null, status: 'expired' }];
  it('flag on: expired row shows Link expired, Resend, Remove', async () => {
    rpc.mockResolvedValue({ data: list, error: null });
    wrap(<ClassInvites {...props} />);
    expect(await screen.findByText('Link expired')).toBeTruthy();
    expect(screen.getByText('Resend').className).toBe('pm-chip');
    expect(screen.getByText('Remove').className).toBe('pm-link');
  });
  it('flag off: old buttons', async () => {
    hoisted.on = false;
    rpc.mockResolvedValue({ data: list, error: null });
    wrap(<ClassInvites {...props} />);
    expect((await screen.findByText('Resend')).className).toBe('btn sec');
  });
  it('flag on: no dashed invite button; sheet buttons carry no inline height', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    wrap(<ClassInvites {...props} />);
    await screen.findByTestId('class-invites');
    expect(screen.queryByText(/Invite a teacher who isn/)).toBeNull();
  });
  it('flag off: dashed invite button stays', async () => {
    hoisted.on = false;
    rpc.mockResolvedValue({ data: [], error: null });
    wrap(<ClassInvites {...props} />);
    expect(await screen.findByText(/Invite a teacher who isn/)).toBeTruthy();
  });
  it('message sheet without look keeps today\'s look even with the flag on', () => {
    wrap(<InviteReadySheet ready={{ name: 'Zed Z', message: 'Hi Zed' }} onClose={vi.fn()} />);
    expect(screen.getByTestId('class-invite-done').getAttribute('style')).toContain('48');
    expect(document.querySelector('.pm-sheet')).toBeNull();
  });
  it('message sheet with look match: no inline height, pm-sheet', () => {
    wrap(<InviteReadySheet look="match" ready={{ name: 'Zed Z', message: 'Hi Zed' }} onClose={vi.fn()} />);
    expect(screen.getByTestId('class-invite-done').getAttribute('style')).toBeNull();
    expect(document.querySelector('.pm-sheet')).not.toBeNull();
  });
  it('message sheet has Copy, WhatsApp, Done and Close', () => {
    wrap(<InviteReadySheet look="match" ready={{ name: 'Zed Z', message: 'Hi Zed' }} onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Send this to Zed' })).toBeTruthy();
    for (const w of ['Copy', 'WhatsApp', 'Done', 'Close']) expect(screen.getAllByText(w).length).toBeGreaterThan(0);
  });
});

describe('merged teacher row and claim sheet', () => {
  const base = { occurrenceId: 'o1', classTitle: 'Beginners', eventName: 'Fridays', dateLabel: 'Fri 11 Dec' };
  const unclaimed = [{ profile_id: 'p1', link_sent_at: null }];
  it('unclaimed chip opens the pm-sheet message sheet', async () => {
    rpc.mockImplementation((n: string) => Promise.resolve(n.includes('unclaimed') ? { data: unclaimed, error: null } : { data: { token: 'tok' }, error: null }));
    wrap(<UnclaimedTeachers {...base} people={[{ id: 'p1', name: 'Sofia' }]} />);
    fireEvent.click(await screen.findByText('Invite on WhatsApp'));
    await screen.findByRole('dialog');
    expect(document.querySelector('.pm-sheet')).not.toBeNull();
  });
  it('a teacher shows once: name, sub-line, chip and Remove in one row', async () => {
    rpc.mockResolvedValue({ data: unclaimed, error: null });
    const onRemove = vi.fn();
    wrap(<TeacherRow {...base} person={{ id: 'p1', name: 'Sofia' }} saved onRemove={onRemove} />);
    expect(await screen.findByText('Profile not claimed yet')).toBeTruthy();
    expect(screen.getAllByText('Sofia')).toHaveLength(1);
    fireEvent.click(screen.getByText('Remove'));
    expect(onRemove).toHaveBeenCalled();
    expect(screen.getByText('Invite on WhatsApp')).toBeTruthy();
  });
  const grp = (look?: 'match') => wrap(<PeopleGroup label="Teachers" people={[{ id: 'p1', name: 'Sofia', canRemove: true }]} role={null} onIds={new Set()} onAdd={vi.fn()} onRemove={vi.fn()} look={look} />);
  it('PeopleGroup without look keeps today\'s chips', () => {
    grp();
    expect(document.querySelector('.pchip')).not.toBeNull();
    expect(document.querySelector('.pm-people')).toBeNull();
  });
  it('PeopleGroup look match: row with Remove, flag off falls back', () => {
    grp('match');
    expect(document.querySelector('.pm-people .pm-irow')).not.toBeNull();
    cleanup(); hoisted.on = false; grp('match');
    expect(document.querySelector('.pchip')).not.toBeNull();
  });
});

describe('DJ browse (empty box lists DJs)', () => {
  const dj = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `d${i}`, display_name: `Dj ${String(i).padStart(2, '0')}`, dj_name: `DJ ${String(i).padStart(2, '0')}` }));
  const open = (role: 'djing' | 'teaching' = 'djing', onIds: string[] = [], look: 'match' | 'none' = 'match') =>
    wrap(<PeoplePickerScreen role={role} onIds={new Set(onIds)} onPick={vi.fn()} onBack={vi.fn()} look={look === 'none' ? undefined : look} />);
  const type = (v: string) => fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: v } });
  const browseCalls = () => rpc.mock.calls.filter((c) => c[1]?.p_query === '');

  it('flag on: empty box lists the DJs with no "No one found" line', async () => {
    rpc.mockResolvedValue({ data: dj(3), error: null });
    open();
    expect(await screen.findByText('DJ 00')).toBeTruthy();
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.queryByText('No one found for that name.')).toBeNull();
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_query: '', p_role: 'djing', p_limit: 100, p_offset: 0 });
    expect(browseCalls()).toHaveLength(1);
  });
  it('41 DJs are one read', async () => {
    rpc.mockResolvedValue({ data: dj(41), error: null });
    open();
    await screen.findByText('DJ 40');
    expect(browseCalls()).toHaveLength(1);
  });
  it('a DJ already on the session is hidden', async () => {
    rpc.mockResolvedValue({ data: dj(3), error: null });
    open('djing', ['d1']);
    await screen.findByText('DJ 00');
    expect(screen.queryByText('DJ 01')).toBeNull();
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });
  it('one character filters, case-insensitively', async () => {
    rpc.mockResolvedValue({ data: [{ id: 'a', display_name: 'Ana', dj_name: 'Ana' }, { id: 'b', display_name: 'Ben', dj_name: 'Ben' }], error: null });
    open();
    await screen.findByText('Ana');
    type('B');
    expect(screen.queryByText('Ana')).toBeNull();
    expect(screen.getByText('Ben')).toBeTruthy();
  });
  it('two characters use today\'s search', async () => {
    rpc.mockResolvedValue({ data: dj(2), error: null });
    hoisted.rows = [{ id: 's1', name: 'Searched', avatarUrl: null, sublabel: 'x' }];
    open();
    await screen.findByText('DJ 00');
    type('se');
    expect(await screen.findByText('Searched')).toBeTruthy();
    expect(screen.queryByText('DJ 00')).toBeNull();
  });
  it('a browse error shows no rows, no "No one found", and the box still works', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    hoisted.rows = [{ id: 's1', name: 'Searched', avatarUrl: null, sublabel: 'x' }];
    open();
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.queryByText('No one found for that name.')).toBeNull();
    type('se');
    expect(await screen.findByText('Searched')).toBeTruthy();
  });
  it('100+ DJs read a second page', async () => {
    rpc.mockImplementation((_n: string, a: { p_offset: number }) => Promise.resolve({ data: a.p_offset === 0 ? dj(100) : dj(105).slice(100), error: null }));
    open();
    await screen.findByText('DJ 104');
    expect(browseCalls().map((c) => c[1].p_offset)).toEqual([0, 100]);
    expect(screen.getAllByRole('option')).toHaveLength(105);
  });
  it.each([
    ['flag off', 'djing', false, 'match'],
    ['teacher role', 'teaching', true, 'match'],
    ['no look prop', 'djing', true, 'none'],
  ] as const)('%s: never calls browse', async (_l, role, on, look) => {
    hoisted.on = on;
    rpc.mockResolvedValue({ data: dj(2), error: null });
    open(role, [], look);
    await new Promise((r) => setTimeout(r, 20));
    expect(rpc).not.toHaveBeenCalled();
  });
});
