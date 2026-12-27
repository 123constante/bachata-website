// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (fn: string, a?: unknown) => h.rpc(fn, a) }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined }));

import RaffleDoor, { formatDoorDate } from '../RaffleDoor';

const reply = (status: string, extra: Record<string, unknown> = {}) => ({
  data: { status, name: 'Aisha K.', event: 'Friday Social', date: '2025-11-28', admitted_at_local: '21:40', ...extra },
  error: null,
});
const admittedReply = () => ({ data: { status: 'admitted', name: 'Aisha K.', event: 'Friday Social', date: '2025-11-28' }, error: null });

function mount() {
  return render(
    <MemoryRouter initialEntries={['/raffle/door/tok']}>
      <Routes><Route path="/raffle/door/:token" element={<RaffleDoor />} /></Routes>
    </MemoryRouter>,
  );
}

describe('formatDoorDate', () => {
  it('formats a London date without timezone shift', () => {
    expect(formatDoorDate('2025-11-28')).toBe('Fri 28 Nov');
    expect(formatDoorDate('2026-07-01T23:30:00')).toBe('Wed 1 Jul');
    expect(formatDoorDate('')).toBe('');
  });
});

describe('RaffleDoor status -> screen', () => {
  // Door staff are signed in unless a test says otherwise: signed out takes a second tap (B69).
  beforeEach(() => { h.rpc.mockReset(); setTestUser({ id: 'staff' }); });
  afterEach(() => cleanup());

  it('valid shows card then Admitted after tap', async () => {
    h.rpc.mockResolvedValueOnce(reply('valid')).mockResolvedValueOnce(admittedReply());
    mount();
    expect(await screen.findByText('Valid prize')).toBeTruthy();
    expect(screen.getByText('Aisha K.')).toBeTruthy();
    expect(screen.queryByTestId('door-photo')).toBeNull();
    expect(screen.queryByText('Show this to the door')).toBeNull();
    expect(screen.getByText(/Friday Social/).textContent).toContain('Fri 28 Nov');
    fireEvent.click(screen.getByText('Admit'));
    expect(await screen.findByText('Admitted')).toBeTruthy();
    expect(screen.getByText('Aisha K. is in. Marked as attended.')).toBeTruthy();
    expect(h.rpc).toHaveBeenLastCalledWith('raffle_door_admit_v1', { p_qr_token: 'tok' });
  });

  it('raced admit shows Already admitted', async () => {
    h.rpc.mockResolvedValueOnce(reply('valid')).mockResolvedValueOnce(reply('already_admitted'));
    mount();
    fireEvent.click(await screen.findByText('Admit'));
    expect(await screen.findByText('Already admitted')).toBeTruthy();
  });

  it('already_admitted on load', async () => {
    h.rpc.mockResolvedValueOnce(reply('already_admitted'));
    mount();
    expect(await screen.findByText('Already admitted')).toBeTruthy();
    expect(screen.getByText('⚠️')).toBeTruthy();
    expect(screen.getByText('Aisha K.')).toBeTruthy();
    expect(screen.getByText(/Friday Social/).textContent).toContain('Fri 28 Nov');
    expect(screen.getByTestId('door-used-at').textContent).toBe('Used at 21:40.');
    expect(screen.getByTestId('door-photo-rule').textContent).toBe('If this is Aisha K., let them in.');
    expect(screen.queryByTestId('door-photo')).toBeNull();
    expect(screen.queryByText(/Do not admit again/)).toBeNull();
    expect(screen.queryByText('Admit')).toBeNull();
  });

  it('already_admitted with photo: photo rule; viewer winner still no Admit', async () => {
    h.rpc.mockResolvedValueOnce(reply('already_admitted', { photo_url: 'https://x.test/p.jpg', viewer_is_winner: true }));
    mount();
    expect(await screen.findByText('Already admitted')).toBeTruthy();
    expect(screen.getByTestId('door-photo')).toBeTruthy();
    expect(screen.getByTestId('door-photo-rule').textContent).toBe('If this is the person in the photo, let them in.');
    expect(screen.queryByText(/Do not admit again/)).toBeNull();
    expect(screen.queryByText('Admit')).toBeNull();
  });

  it('already_admitted with no photo and no name: ask the organiser', async () => {
    h.rpc.mockResolvedValueOnce(reply('already_admitted', { name: '' }));
    mount();
    expect(await screen.findByText('Already admitted')).toBeTruthy();
    expect(screen.getByTestId('door-photo-rule').textContent).toBe('Ask the organiser for help.');
  });

  it('not_valid', async () => {
    h.rpc.mockResolvedValueOnce(reply('not_valid'));
    mount();
    expect(await screen.findByText('Not valid')).toBeTruthy();
    expect(
      screen.getByText('This code is cancelled or for another night. Ask the organiser for help.'),
    ).toBeTruthy();
  });

  it('too_early: title with date, name + event, no Admit, no photo when absent', async () => {
    h.rpc.mockResolvedValueOnce(reply('too_early', { date: '2026-12-06' }));
    mount();
    expect(await screen.findByText('Valid on Sun 6 Dec. Come back then.')).toBeTruthy();
    expect(screen.getByText('Aisha K.')).toBeTruthy();
    expect(screen.getByText(/Friday Social/)).toBeTruthy();
    expect(screen.queryByText('Admit')).toBeNull();
    expect(screen.queryByTestId('door-photo')).toBeNull();
  });

  it('photo_url shows a round photo above the name on valid, too_early, already_admitted, admitted', async () => {
    for (const status of ['valid', 'too_early', 'already_admitted', 'admitted']) {
      h.rpc.mockReset();
      h.rpc.mockResolvedValueOnce(reply(status, { photo_url: 'https://x/p.jpg' }));
      const { unmount } = mount();
      const img = await screen.findByTestId('door-photo');
      expect(img.getAttribute('src')).toBe('https://x/p.jpg');
      expect(img.getAttribute('width')).toBe('160');
      unmount();
    }
  });

  it('null photo_url and unknown status behave as before', async () => {
    h.rpc.mockResolvedValueOnce(reply('valid', { photo_url: null }));
    const a = mount();
    expect(await screen.findByText('Admit')).toBeTruthy();
    expect(screen.queryByTestId('door-photo')).toBeNull();
    a.unmount();
    h.rpc.mockResolvedValueOnce(reply('something_new'));
    mount();
    expect(await screen.findByText('Not valid')).toBeTruthy();
  });

  it('winner viewer: Show this to the door, no Admit, from the one check reply', async () => {
    h.rpc.mockResolvedValueOnce(reply('valid', { viewer_is_winner: true, viewer_can_admit: false }));
    mount();
    expect(await screen.findByText('Show this to the door')).toBeTruthy();
    expect(screen.getByText('Valid prize')).toBeTruthy();
    expect(screen.getByText('Aisha K.')).toBeTruthy();
    expect(screen.queryByText('Admit')).toBeNull();
    expect(h.rpc).toHaveBeenCalledTimes(1);
  });

  it('signed out: the winner note first, Admit only after "I am door staff"', async () => {
    setTestUser(null);
    h.rpc.mockResolvedValueOnce(reply('valid')).mockResolvedValueOnce(admittedReply());
    mount();
    expect((await screen.findByTestId('door-winner-note')).textContent).toBe('Winner? Show this screen to the door.');
    expect(screen.queryByText('Admit')).toBeNull();
    expect(h.rpc).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('I am door staff'));
    fireEvent.click(screen.getByText('Admit'));
    expect(await screen.findByText('Admitted')).toBeTruthy();
  });

  it('signed in, not the winner: Admit straight away', async () => {
    h.rpc.mockResolvedValueOnce(reply('valid', { viewer_is_winner: false }));
    mount();
    expect(await screen.findByText('Admit')).toBeTruthy();
    expect(screen.queryByText('Show this to the door')).toBeNull();
  });

  it('cancelled: hero, Not valid, card, cancelled line, no Admit / Show this (photo present and absent)', async () => {
    for (const photo of [null, 'https://x/p.jpg']) {
      h.rpc.mockReset();
      h.rpc.mockResolvedValueOnce(reply('cancelled', { date: '2026-12-06', photo_url: photo }));
      const { container, unmount } = mount();
      expect(await screen.findByText('Not valid')).toBeTruthy();
      expect(container.textContent).toContain('❌');
      expect(screen.getByText('Aisha K.')).toBeTruthy();
      expect(screen.getByText(/Friday Social/).textContent).toContain('Sun 6 Dec');
      expect(screen.getByText('This night was cancelled. Do not admit.')).toBeTruthy();
      expect(screen.queryByText('Admit')).toBeNull();
      expect(screen.queryByText('Show this to the door')).toBeNull();
      expect(!!screen.queryByTestId('door-photo')).toBe(photo !== null);
      unmount();
    }
  });

  it('cancelled with winner viewer: still no Admit and no Show this to the door', async () => {
    h.rpc.mockResolvedValueOnce(reply('cancelled', { viewer_is_winner: true }));
    mount();
    expect(await screen.findByText('This night was cancelled. Do not admit.')).toBeTruthy();
    expect(screen.queryByText('Admit')).toBeNull();
    expect(screen.queryByText('Show this to the door')).toBeNull();
  });

  it('admit tap answered cancelled shows the cancelled screen, never Admitted', async () => {
    h.rpc.mockResolvedValueOnce(reply('valid')).mockResolvedValueOnce(reply('cancelled'));
    mount();
    fireEvent.click(await screen.findByText('Admit'));
    expect(await screen.findByText('This night was cancelled. Do not admit.')).toBeTruthy();
    expect(screen.queryByText('Admitted')).toBeNull();
    expect(screen.queryByText('Admit')).toBeNull();
  });

  describe('team-locked nights', () => {
    const locked = { needs_team: true, viewer_can_admit: false };
    it('open night: card and Admit', async () => {
      h.rpc.mockResolvedValueOnce(reply('valid', { needs_team: false, viewer_can_admit: true }));
      mount();
      expect(await screen.findByText('Admit')).toBeTruthy();
      expect(screen.getByText('Aisha K.')).toBeTruthy();
      expect(screen.queryByTestId('door-show-organiser')).toBeNull();
      expect(screen.queryByTestId('door-sign-in')).toBeNull();
    });
    it('keys absent: today behaviour, Admit shown', async () => {
      h.rpc.mockResolvedValueOnce(reply('valid'));
      mount();
      expect(await screen.findByText('Admit')).toBeTruthy();
      expect(screen.queryByTestId('door-sign-in')).toBeNull();
    });
    it('winner viewer on a locked night: Show this to the door', async () => {
      h.rpc.mockResolvedValueOnce(reply('valid', { ...locked, viewer_is_winner: true }));
      mount();
      expect(await screen.findByTestId('door-show-this')).toBeTruthy();
      expect(screen.queryByText('Admit')).toBeNull();
      expect(screen.queryByTestId('door-show-organiser')).toBeNull();
    });
    it('locked, signed in: Show this to the organiser, no Admit', async () => {
      h.rpc.mockResolvedValueOnce(reply('valid', locked));
      mount();
      expect((await screen.findByTestId('door-show-organiser')).textContent).toBe('Show this to the organiser');
      expect(screen.getByText('Aisha K.')).toBeTruthy();
      expect(screen.queryByText('Admit')).toBeNull();
      expect(screen.queryByTestId('door-sign-in')).toBeNull();
    });
    it('locked, signed out: Sign in to admit link and note, no Admit', async () => {
      setTestUser(null);
      h.rpc.mockResolvedValueOnce(reply('valid', locked));
      mount();
      const a = await screen.findByTestId('door-sign-in');
      expect(a.textContent).toBe('Sign in to admit');
      expect(a.getAttribute('href')).toBe('/auth?mode=signin&returnTo=' + encodeURIComponent('/raffle/door/tok'));
      expect(screen.getByText('Only the organiser’s team can admit tonight.')).toBeTruthy();
      expect(screen.getByText('Aisha K.')).toBeTruthy();
      expect(screen.queryByText('Admit')).toBeNull();
      expect(screen.queryByTestId('door-show-organiser')).toBeNull();
    });
    it('admit tap answered valid but locked: locked screen, never Admitted', async () => {
      h.rpc.mockResolvedValueOnce(reply('valid')).mockResolvedValueOnce(reply('valid', locked));
      mount();
      fireEvent.click(await screen.findByText('Admit'));
      expect(await screen.findByTestId('door-show-organiser')).toBeTruthy();
      expect(screen.queryByText('Admitted')).toBeNull();
    });
  });

  // One deferred reply per call, so a test can answer them out of order.
  const holdReplies = () => {
    const answer: Array<(v: unknown) => void> = [];
    h.rpc.mockImplementation(() => new Promise((r) => { answer.push(r); }));
    return async (i: number, v: unknown) => { await act(async () => { answer[i](v); }); };
  };
  const tree = () => (
    <MemoryRouter initialEntries={['/raffle/door/tok']}>
      <Routes><Route path="/raffle/door/:token" element={<RaffleDoor />} /></Routes>
    </MemoryRouter>
  );

  it('sign-in change: the older account\u2019s reply landing last does not replace the newer one', async () => {
    const answer = holdReplies();
    const { rerender } = render(tree());
    setTestUser({ id: 'other' });
    rerender(tree());
    expect(h.rpc).toHaveBeenCalledTimes(2);
    await answer(1, reply('already_admitted'));
    await answer(0, reply('valid'));
    expect(screen.getByText('Already admitted')).toBeTruthy();
    expect(screen.queryByText('Admit')).toBeNull();
  });

  it('a slow older check does not replace a newer Admitted', async () => {
    const answer = holdReplies();
    const { rerender } = render(tree());
    setTestUser({ id: 'other' });
    rerender(tree());
    await answer(1, reply('valid'));
    fireEvent.click(screen.getByText('Admit'));
    await answer(2, admittedReply());
    await answer(0, reply('valid'));
    expect(screen.getByText('Admitted')).toBeTruthy();
  });

  it('sign-in change during Admit: the old account\u2019s admit reply does not replace the new check', async () => {
    const answer = holdReplies();
    const { rerender } = render(tree());
    await answer(0, reply('valid'));
    fireEvent.click(screen.getByText('Admit'));
    setTestUser({ id: 'other' });
    rerender(tree());
    await answer(2, reply('valid', { viewer_can_admit: false }));
    expect(screen.getByTestId('door-show-organiser')).toBeTruthy();
    await answer(1, admittedReply());
    expect(screen.queryByText('Admitted')).toBeNull();
    // The admit has settled in the database, so the door asks once more and shows that.
    expect(h.rpc.mock.calls.map((c) => c[0])).toEqual(['raffle_door_check_v1', 'raffle_door_admit_v1', 'raffle_door_check_v1', 'raffle_door_check_v1']);
    await answer(3, reply('already_admitted', { viewer_can_admit: false }));
    expect(screen.getByText('Already admitted')).toBeTruthy();
    expect(h.rpc).toHaveBeenCalledTimes(4);
  });

  it('another code opened during Admit: the extra check asks about the code on screen', async () => {
    const answer = holdReplies();
    render(
      <MemoryRouter initialEntries={['/raffle/door/tok']}>
        <Link to="/raffle/door/tok2">next code</Link>
        <Routes><Route path="/raffle/door/:token" element={<RaffleDoor />} /></Routes>
      </MemoryRouter>,
    );
    await answer(0, reply('valid'));
    fireEvent.click(screen.getByText('Admit'));
    fireEvent.click(screen.getByText('next code'));
    await answer(1, admittedReply());
    expect(h.rpc).toHaveBeenCalledTimes(4);
    expect(h.rpc).toHaveBeenLastCalledWith('raffle_door_check_v1', { p_qr_token: 'tok2' });
  });

  it('a double tap on Admit sends one admit and stays Admitted', async () => {
    const answer = holdReplies();
    render(tree());
    await answer(0, reply('valid'));
    const admit = screen.getByText('Admit');
    act(() => { admit.click(); admit.click(); });
    expect(h.rpc).toHaveBeenCalledTimes(2);
    await answer(1, admittedReply());
    expect(screen.getByText('Admitted')).toBeTruthy();
  });

  it('a later already_admitted does not replace the Admitted shown; another code shows its own', async () => {
    const answer = holdReplies();
    const app = () => <MemoryRouter initialEntries={['/raffle/door/tok']}><Link to="/raffle/door/tok2">next code</Link><Routes><Route path="/raffle/door/:token" element={<RaffleDoor />} /></Routes></MemoryRouter>;
    const { rerender } = render(app());
    await answer(0, reply('valid'));
    fireEvent.click(screen.getByText('Admit'));
    await answer(1, admittedReply());
    setTestUser({ id: 'other' });
    rerender(app());
    await answer(2, reply('already_admitted'));
    expect(screen.getByText('Admitted')).toBeTruthy();
    fireEvent.click(screen.getByText('next code'));
    await answer(3, reply('already_admitted'));
    expect(screen.getByText('Already admitted')).toBeTruthy();
  });

  it('network error offers Retry', async () => {
    h.rpc.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(reply('valid'));
    mount();
    fireEvent.click(await screen.findByText('Retry'));
    await waitFor(() => expect(screen.getByText('Valid prize')).toBeTruthy());
  });
});
