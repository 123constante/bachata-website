// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { ClassInvites } from '../ClassInvites';
import { TeacherRow, UnclaimedTeachers } from '../UnclaimedTeachers';

const words = { classTitle: 'Salsa', eventName: 'Friday', dateLabel: 'Friday 27 November' };
const PREFILL = { name: 'Ana Lopez', n: 1 };
const ana = { id: 'p1', name: 'Ana' };
const LINK = { invite_id: 'n1', link_id: 'l1', token: 'tokNew', expires_at: null, display_name: 'Ana' };
const cases = [
  ['create', 'organiser_class_invite_create_v1', 'Invite on WhatsApp', <ClassInvites key="c" occurrenceId="o1" itemId="i1" addedId={null} canForward={false} prefill={PREFILL} {...words} />],
  ['remove', 'organiser_class_invite_revoke_v1', 'Remove', <ClassInvites key="r" occurrenceId="o1" itemId="i1" addedId={null} canForward={false} {...words} />],
  ['claim link, list', 'organiser_teacher_claim_link_v1', 'Invite on WhatsApp', <UnclaimedTeachers key="u" occurrenceId="o1" people={[ana]} {...words} />],
  ['claim link, row', 'organiser_teacher_claim_link_v1', 'Invite on WhatsApp', <TeacherRow key="t" occurrenceId="o1" person={ana} saved {...words} />],
] as const;
let answer: () => Promise<unknown>;
beforeEach(() => {
  rpc.mockImplementation((fn: string) => {
    if (fn === 'organiser_class_invite_list_v1') return Promise.resolve({ data: [{ invite_id: 'v1', display_name: 'Bo', program_item_id: 'i1', added_session_id: null, forward: false, status: 'open' }], error: null });
    if (fn === 'organiser_unclaimed_teachers_v1') return Promise.resolve({ data: [{ profile_id: 'p1', link_sent_at: null }], error: null });
    return answer();
  });
});
afterEach(() => { cleanup(); onlineManager.setOnline(true); vi.useRealTimers(); rpc.mockReset(); });
const mount = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
const sent = (fn: string) => rpc.mock.calls.filter((c) => c[0] === fn);

it.each(cases)('hunt_w3_b97_fixed: %s offline fails at once, is tappable again, and nothing fires on reconnect', async (_n, fn, button, ui) => {
  answer = () => Promise.reject(new TypeError('Failed to fetch'));
  mount(ui);
  const btn = await screen.findByRole('button', { name: button });
  onlineManager.setOnline(false);
  fireEvent.click(btn);
  expect((await screen.findByRole('alert')).textContent).toBe('No reply. Check your signal and try again.');
  expect((screen.getByRole('button', { name: button }) as HTMLButtonElement).disabled).toBe(false);
  await act(async () => { onlineManager.setOnline(true); await new Promise((r) => { setTimeout(r, 20); }); });
  expect(sent(fn)).toHaveLength(1);
});
it('hunt_w3_b97_fixed: no reply in the time limit: the words, the name kept, and a late link still shows', async () => {
  let reply!: (v: unknown) => void;
  answer = () => new Promise((r) => { reply = r; });
  mount(cases[0][3]);
  const btn = await screen.findByRole('button', { name: 'Invite on WhatsApp' });
  vi.useFakeTimers({ shouldAdvanceTime: true });
  fireEvent.click(btn);
  await waitFor(() => expect(btn.textContent).toBe('Making the link...'));
  await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
  expect((await screen.findByRole('alert')).textContent).toMatch(/^No reply/);
  expect((screen.getByLabelText('Their name') as HTMLInputElement).value).toBe('Ana Lopez');
  await act(async () => { reply({ data: LINK, error: null }); });
  expect((await screen.findByTestId('class-invite-message') as HTMLTextAreaElement).value).toContain('/join/class/tokNew');
  expect(screen.getByTestId('class-invite-one-person').textContent).toBe('This link works for one person.');
});
