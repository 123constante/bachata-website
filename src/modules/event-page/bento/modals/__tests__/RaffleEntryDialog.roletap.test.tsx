// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

const h = vi.hoisted(() => ({
  flag: { raffleV2: true, raffleRoleTap: true } as Record<string, boolean>,
  rpcLoose: vi.fn(),
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpcLoose(...a) }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/lib/raffleSession', () => ({ getRaffleSessionId: () => 'sess-1', markRafflePoolJoined: vi.fn() }));
vi.mock('@/lib/raffleWaVerify', () => ({
  sendWaConfirmation: vi.fn(async () => 'skipped'),
  pollWaVerifyStatus: vi.fn(async () => 'timeout'),
  sendPoolWaConfirm: vi.fn(async () => 'skipped'),
  pollPoolWaStatus: vi.fn(async () => 'timeout'),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/confetti', () => ({ triggerMicroConfetti: vi.fn() }));
vi.mock('@/components/forms/PhoneInput', () => ({
  PhoneInput: ({ onChange }: { onChange: (e: string, v: boolean) => void }) => (
    <input data-testid="phone" onChange={() => onChange('+447700900123', true)} />
  ),
}));
vi.mock('../RafflePhoneInput', () => ({
  RafflePhoneInput: ({ onChange }: { onChange: (e: string, v: boolean) => void }) => (
    <input data-testid="phone" onChange={() => onChange('+447700900123', true)} />
  ),
}));

import { RaffleEntryDialog } from '../RaffleEntryDialog';

async function toDone() {
  const onOpenChange = vi.fn();
  render(<RaffleEntryDialog open onOpenChange={onOpenChange} eventId="evt-1" consentVersion="v2" onSubmitted={() => {}} redesign />);
  fireEvent.change(await screen.findByTestId('phone'), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: /Enter the raffle/i }));
  await waitFor(() => expect(screen.getByTestId('raffle-done')).toBeTruthy());
  return onOpenChange;
}
const roleCalls = () => h.rpcLoose.mock.calls.filter((c) => c[0] === 'raffle_set_entry_role_v1');

beforeEach(() => {
  cleanup();
  h.rpcLoose.mockReset();
  h.rpcLoose.mockImplementation(async (fn: string, a: { p_role?: string }) => (fn === 'raffle_set_entry_role_v1'
    ? { data: { ok: true, saved: true, role: a.p_role }, error: null }
    : { data: { ok: true, pool_id: 'p1' }, error: null }));
  h.flag.raffleV2 = true;
  h.flag.raffleRoleTap = true;
  window.sessionStorage.clear();
});

describe('raffle role tap', () => {
  it('flag off: no question', async () => {
    h.flag.raffleRoleTap = false;
    await toDone();
    expect(screen.queryByTestId('raffle-role-tap')).toBeNull();
  });

  it('flag on: three buttons and the question', async () => {
    await toDone();
    expect(screen.getByTestId('raffle-role-title').textContent).toBe('Leader, Follower or Both?');
    for (const n of ['Leader', 'Follower', 'Both']) expect(screen.getByRole('button', { name: n })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
  });

  it.each([['Leader', 'Leader'], ['Follower', 'Follower'], ['Both', 'Lead and Follow']])('tap %s calls the RPC with %s', async (label, role) => {
    await toDone();
    fireEvent.click(screen.getByRole('button', { name: label }));
    await waitFor(() => expect(roleCalls()).toHaveLength(1));
    expect(roleCalls()[0][1]).toEqual({ p_phone_e164: '+447700900123', p_role: role, p_session_id: 'sess-1', p_honeypot: '' });
    expect(screen.getByRole('button', { name: label }).getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => expect(screen.getByTestId('raffle-role-title').textContent).toContain(`Saved: ${label}`));
    expect(screen.queryByTestId('raffle-role-help')).toBeNull();
    expect(screen.queryByTestId('raffle-role-skip')).toBeNull();
  });

  it('a second tap calls the RPC again', async () => {
    await toDone();
    fireEvent.click(screen.getByRole('button', { name: 'Leader' }));
    fireEvent.click(screen.getByRole('button', { name: 'Follower' }));
    await waitFor(() => expect(roleCalls()).toHaveLength(2));
    expect(roleCalls()[1][1].p_role).toBe('Follower');
  });

  it('error keeps the selection, shows retry line, Done still works', async () => {
    const onOpenChange = await toDone();
    h.rpcLoose.mockRejectedValueOnce(new Error('net'));
    fireEvent.click(screen.getByRole('button', { name: 'Follower' }));
    await waitFor(() => expect(screen.getByTestId('raffle-role-help').textContent).toBe('Could not save that. Tap again.'));
    expect(screen.getByRole('button', { name: 'Follower' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('ok:false reply (phone_invalid) is a failure: retry line, selection kept, no Saved', async () => {
    await toDone();
    h.rpcLoose.mockResolvedValueOnce({ data: { ok: false, reason: 'phone_invalid' }, error: null });
    fireEvent.click(screen.getByRole('button', { name: 'Leader' }));
    await waitFor(() => expect(screen.getByTestId('raffle-role-help').textContent).toBe('Could not save that. Tap again.'));
    expect(screen.getByRole('button', { name: 'Leader' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('raffle-role-title').textContent).not.toContain('Saved');
  });

  // B68: each reply raffle_set_entry_role_v1 can give says its own line.
  describe('B68 replies', () => {
    it.each([
      ['saved', { ok: true, saved: true, role: 'Follower' }, 'Saved: Follower', null],
      ['not saved, Leader stored', { ok: true, saved: false, role: 'Leader' }, null, 'Not changed. You are still down as Leader. Try again in a few minutes.'],
      ['not saved, Both stored', { ok: true, saved: false, role: 'Lead and Follow' }, null, 'Not changed. You are still down as Both. Try again in a few minutes.'],
      ['not saved, nothing stored', { ok: true, saved: false, role: null }, null, 'Not saved yet. Try again in a few minutes.'],
      ['no saved key', { ok: true }, null, 'We can\u2019t check your choice from here.'],
    ])('%s', async (_case, data, title, line) => {
      await toDone();
      h.rpcLoose.mockResolvedValueOnce({ data, error: null });
      fireEvent.click(screen.getByRole('button', { name: 'Follower' }));
      if (title) {
        await waitFor(() => expect(screen.getByTestId('raffle-role-title').textContent).toContain(title));
        expect(screen.queryByTestId('raffle-role-note')).toBeNull();
      } else {
        await waitFor(() => expect(screen.getByTestId('raffle-role-note').textContent).toBe(line));
        expect(screen.getByTestId('raffle-role-title').textContent).toBe('Leader, Follower or Both?');
      }
      expect(screen.queryByTestId('raffle-role-help')).toBeNull();
      expect(screen.getByRole('button', { name: 'Follower' }).getAttribute('aria-pressed')).toBe('true');
    });
    it('a second tap that saves clears the note', async () => {
      await toDone();
      h.rpcLoose.mockResolvedValueOnce({ data: { ok: true, saved: false, role: 'Leader' }, error: null });
      fireEvent.click(screen.getByRole('button', { name: 'Follower' }));
      await screen.findByTestId('raffle-role-note');
      fireEvent.click(screen.getByRole('button', { name: 'Both' }));
      await waitFor(() => expect(screen.getByTestId('raffle-role-title').textContent).toContain('Saved: Both'));
      expect(screen.queryByTestId('raffle-role-note')).toBeNull();
    });
  });

  it('a reply that lands after closing says nothing on the next entry', async () => {
    const props = { onOpenChange: vi.fn(), eventId: 'evt-1', consentVersion: 'v2', onSubmitted: () => {}, redesign: true };
    const enter = async () => {
      fireEvent.change(await screen.findByTestId('phone'), { target: { value: '1' } });
      fireEvent.click(screen.getByRole('button', { name: /Enter the raffle/i }));
      await screen.findByTestId('raffle-role-tap');
    };
    const view = render(<RaffleEntryDialog open {...props} />);
    await enter();
    let release: (v: unknown) => void = () => {};
    h.rpcLoose.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    fireEvent.click(screen.getByRole('button', { name: 'Follower' }));
    view.rerender(<RaffleEntryDialog open={false} {...props} />);
    await new Promise((r) => setTimeout(r, 250)); // the form resets 200ms after closing
    release({ data: { ok: true, saved: false, role: 'Leader' }, error: null });
    await new Promise((r) => setTimeout(r, 20));
    view.rerender(<RaffleEntryDialog open {...props} />);
    await enter();
    expect(screen.queryByTestId('raffle-role-note')).toBeNull();
  });

  it('a late reply from an older tap changes nothing', async () => {
    await toDone();
    let releaseSlow: (v: unknown) => void = () => {};
    h.rpcLoose.mockImplementationOnce(() => new Promise((r) => { releaseSlow = r; }));
    h.rpcLoose.mockResolvedValueOnce({ data: { ok: true, saved: true, role: 'Follower' }, error: null });
    fireEvent.click(screen.getByRole('button', { name: 'Leader' }));
    fireEvent.click(screen.getByRole('button', { name: 'Follower' }));
    await waitFor(() => expect(screen.getByTestId('raffle-role-title').textContent).toContain('Saved: Follower'));
    releaseSlow({ data: null, error: new Error('late') });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId('raffle-role-title').textContent).toContain('Saved: Follower');
    expect(screen.getByRole('button', { name: 'Follower' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByTestId('raffle-role-help')).toBeNull();
  });

  it('flag on: no skip button, no explainer text, no winner heads-up repeat', async () => {
    await toDone();
    expect(screen.queryByTestId('raffle-role-skip')).toBeNull();
    expect(screen.queryByTestId('raffle-role-help')).toBeNull();
    expect(screen.queryByTestId('raffle-winner-headsup')).toBeNull();
    const text = screen.getByTestId('raffle-done').textContent ?? '';
    expect(text).not.toMatch(/Some nights are for/);
    expect(text).not.toMatch(/Tapped the wrong one/);
    expect(text).not.toMatch(/Skip/);
    expect(screen.getByTestId('raffle-done-heading').textContent).toBe('You\u2019re in!');
  });

  it('flag off: output unchanged (no role block, winner heads-up still shown)', async () => {
    h.flag.raffleRoleTap = false;
    await toDone();
    expect(screen.queryByTestId('raffle-role-tap')).toBeNull();
    expect(screen.queryByTestId('raffle-role-skip')).toBeNull();
    expect(screen.getByTestId('raffle-winner-headsup')).toBeTruthy();
  });
});
