// @vitest-environment jsdom
/** The partner step on its own (as the Tonight page will open it) and from Edit profile's "Dance partner" row. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { SAVE_DONE } from '../../edit/editModel';
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const seekers = vi.hoisted(() => ({ reply: { data: { rows: [{ me: true }] }, error: null } as { data: unknown; error: unknown } }));
vi.mock('@/integrations/supabase/rpcLoose', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/integrations/supabase/rpcLoose')>();
  return { ...real, rpcLoose: (fn: string, args?: Record<string, unknown>) => (fn === 'get_partner_seekers_v1' ? Promise.resolve(seekers.reply) : real.rpcLoose(fn, args)) };
});
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <button type="button">City</button> }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-toast', async (importOriginal) => ({ ...(await importOriginal<object>()), toast }));

import { createFakeBackend, type FakeDancerBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DANCER_SHAPES, FAKE_USER_ID } from '@/modules/dancer-app/api/fixtures';
import { setFakeBackend } from '@/modules/dancer-app/api/rpc';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import PartnerStepOverlay from '../PartnerStepOverlay';

type Partner = Partial<MyDancerEdit>;
const BASE = DANCER_SHAPES.fourFieldComplete.profile!;
const NONE: Partner = { partner_search_role: null, partner_practice_goals: [], partner_years_min: null, partner_years_max: null, partner_details: null };
const NEVER: Partner = { ...NONE, looking_for_partner: null };
const NO: Partner = { ...NONE, looking_for_partner: false };
const SAVED: Partner = { partner_search_role: 'Leader', partner_practice_goals: ['Practice', 'Performance'], partner_years_min: 2, partner_years_max: 5, partner_details: 'Hello' };
const YES: Partner = { ...SAVED, looking_for_partner: true };

const backendWith = (p: Partner) => createFakeBackend({ profile: { ...BASE, ...p } });
const saves = (b: FakeDancerBackend) => b.calls.filter((c) => c.fn === 'saveMyDancerProfile').map((c) => c.args);
const go = () => screen.getByTestId('partner-step-go') as HTMLButtonElement;
const pill = (name: string) => screen.getByTestId(`partner-pill-${name}`);
const picked = () => screen.queryAllByTestId(/^partner-pill-/).filter((b) => (b.getAttribute('aria-pressed') ?? b.getAttribute('aria-checked')) === 'true').map((b) => b.textContent);

beforeEach(() => {
  toast.mockClear();
  sessionStorage.clear();
  window.history.replaceState(null, '');
});
afterEach(() => {
  cleanup();
  resetShell();
  setFakeBackend(null);
});

const open = (backend: FakeDancerBackend, start: 'question' | 'sheet' = 'question', signedIn = true) => {
  setFakeBackend(backend);
  setTestUser(signedIn ? { id: FAKE_USER_ID } : null);
  const onSaved = vi.fn();
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PartnerStepOverlay start={start} backLabel="Back to Tonight" onSaved={onSaved} onClose={onClose} />
    </QueryClientProvider>,
  );
  return { onSaved, onClose };
};

describe('partner step: the question', () => {
  it.each([
    ['never answered', NEVER, 'false', 'false', 'Save', true, 'Pick an answer to save.'],
    ['a saved No', NO, 'false', 'true', 'Save', true, 'You are not looking now. Nothing to save.'],
    ['a saved Yes', YES, 'true', 'false', 'Continue', false, ''],
  ] as const)('%s', async (_name, shape, yes, no, label, off, why) => {
    open(backendWith(shape));
    expect((await screen.findByTestId('poster-partner-yes')).getAttribute('aria-checked')).toBe(yes);
    expect(screen.getByTestId('poster-partner-no').getAttribute('aria-checked')).toBe(no);
    expect(go().textContent).toBe(label);
    expect(go().disabled).toBe(off);
    expect(screen.getByTestId('partner-step-why').textContent).toBe(why);
    // Sign-up's own footer is not on screen: one main button only.
    expect(screen.queryByRole('button', { name: 'Continue' }) !== null).toBe(label === 'Continue');
  });

  it.each([['never answered', NEVER], ['a saved Yes', YES]] as const)('No from %s sends only looking_for_partner false', async (_n, shape) => {
    const backend = backendWith(shape);
    const { onSaved, onClose } = open(backend);
    fireEvent.click(await screen.findByTestId('poster-partner-no'));
    fireEvent.click(go());
    fireEvent.click(go());
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(false));
    expect(saves(backend)).toEqual([{ looking_for_partner: false }]);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('a failed No keeps the pick, shows the message, and Try again saves', async () => {
    const backend = backendWith(NEVER);
    const { onSaved } = open(backend);
    fireEvent.click(await screen.findByTestId('poster-partner-no'));
    backend.failNextWith('unknown');
    fireEvent.click(go());
    expect((await screen.findByRole('alert')).textContent).toBe('Couldn\u2019t save. Try again.');
    expect(screen.getByTestId('poster-partner-no').getAttribute('aria-checked')).toBe('true');
    expect(go().textContent).toBe('Try again');
    expect(onSaved).not.toHaveBeenCalled();
    fireEvent.click(go());
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(false));
  });
});

describe('partner step: the sheet', () => {
  it('Yes sends the partner fields only; a double tap sends one save', async () => {
    const backend = backendWith(NEVER);
    const { onSaved } = open(backend);
    fireEvent.click(await screen.findByTestId('poster-partner-yes'));
    fireEvent.click(go());
    expect(go().disabled).toBe(true);
    expect(screen.getByTestId('partner-step-why').textContent).toBe('Pick a kind, their role and years dancing to save.');
    for (const p of ['Classes', 'Either', '2-5']) fireEvent.click(pill(p));
    fireEvent.click(go());
    fireEvent.click(go());
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(true));
    expect(saves(backend)).toEqual([
      { looking_for_partner: true, partner_search_role: 'Lead and Follow', partner_years_min: 2, partner_years_max: 5, partner_practice_goals: ['Practice'] },
    ]);
  });

  it.each([
    ['saved answers', YES, ['Classes', 'Performance', 'Leader', '2-5']],
    ['saved answers after a No', { ...SAVED, looking_for_partner: false }, ['Classes', 'Performance', 'Leader', '2-5']],
    ['no year limits = Any', { ...YES, partner_years_min: null, partner_years_max: null }, ['Classes', 'Performance', 'Leader', 'Any']],
    ['a kind the sheet no longer has', { ...YES, partner_practice_goals: ['Competition prep'] }, ['Leader', '2-5']],
    ['looking with nothing saved', { ...NONE, looking_for_partner: true }, []],
  ] as const)('starts filled in: %s', async (_n, shape, want) => {
    open(backendWith(shape as Partner), 'sheet');
    await screen.findByTestId('partner-sheet');
    expect(picked()).toEqual(want);
    expect(go().disabled).toBe(want.length < 3);
  });

  it('an untouched Yes sends no save', async () => {
    const backend = backendWith(YES);
    const { onSaved } = open(backend, 'sheet');
    await screen.findByTestId('partner-sheet');
    fireEvent.click(go());
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(true));
    expect(saves(backend)).toEqual([]);
  });

  it('a failed save keeps the picks and shows the message with WhatsApp help', async () => {
    const backend = backendWith(YES);
    const { onSaved } = open(backend, 'sheet');
    await screen.findByTestId('partner-sheet');
    fireEvent.click(pill('Follower'));
    backend.failNextWith('unknown');
    fireEvent.click(go());
    expect((await screen.findByRole('alert')).textContent).toBe('Couldn\u2019t save. Try again.');
    expect(screen.getByTestId('partner-step-help').getAttribute('href')).toContain('wa.me');
    expect(picked()).toEqual(['Classes', 'Performance', 'Follower', '2-5']);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('Close goes back to the question with the picks kept; opened at the sheet it closes the step', async () => {
    const first = open(backendWith(NEVER));
    fireEvent.click(await screen.findByTestId('poster-partner-yes'));
    fireEvent.click(go());
    fireEvent.click(pill('Classes'));
    fireEvent.click(screen.getByTestId('partner-sheet-close'));
    expect(first.onClose).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(go());
    fireEvent.click(go());
    expect(picked()).toEqual(['Classes']);
    // Save is inside the aria-modal sheet, and Escape there is Close wherever the focus is.
    expect(screen.getByTestId('partner-sheet').contains(go())).toBe(true);
    fireEvent.keyDown(go(), { key: 'Escape' });
    expect(await screen.findByTestId('poster-partner-yes')).toBeTruthy();
    expect(first.onClose).not.toHaveBeenCalled();
    cleanup();
    const second = open(backendWith(NEVER), 'sheet');
    fireEvent.click(await screen.findByTestId('partner-sheet-close'));
    await waitFor(() => expect(second.onClose).toHaveBeenCalledTimes(1));
  });
});

describe('partner step: nobody, no signal, phone Back', () => {
  it('signed out: draws nothing and closes', async () => {
    const { onClose } = open(backendWith(NEVER), 'question', false);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('partner-step')).toBeNull();
  });

  it('no dancer profile: draws nothing and closes', async () => {
    const backend = backendWith(NEVER);
    backend.fetchMyDancerEdit = () => Promise.reject(new Error('no_profile'));
    backend.ensureMyDancerProfile = () => Promise.reject(new Error('no_profile'));
    const { onClose } = open(backend);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('partner-step')).toBeNull();
  });

  it('a failed load shows an error, and Try again loads it', async () => {
    const backend = backendWith(NEVER);
    backend.failNextWith('unknown');
    open(backend);
    await screen.findByTestId('partner-step-load-error');
    fireEvent.click(go());
    expect(await screen.findByTestId('poster-partner-yes')).toBeTruthy();
  });

  it('phone Back closes the step once and the page stays', async () => {
    const { onClose } = open(backendWith(NEVER));
    await screen.findByTestId('poster-partner-yes');
    const url = window.location.href;
    act(() => window.history.back());
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(window.location.href).toBe(url);
    expect((window.history.state as Record<string, unknown> | null)?.daSignupBack).toBeUndefined();
  });
});

describe('Edit profile: the Dance partner row', () => {
  const row = () => screen.findByTestId('edit-partner-row', undefined, { timeout: 5000 });
  const nameBox = () => document.getElementById('first_name') as HTMLInputElement;
  const openStep = async () => {
    fireEvent.click(await row());
    await screen.findByTestId('poster-partner-yes', undefined, { timeout: 5000 });
  };

  it.each([
    [YES, 'Looking for a leader for classes and performances'],
    [{ ...YES, partner_search_role: 'Lead and Follow', partner_practice_goals: ['Social dancing', 'Practice', 'Performance', 'Competition'] }, 'Looking for a partner for any kind of dancing'],
    [{ ...YES, partner_search_role: 'Follower', partner_practice_goals: ['Competition', 'Practice', 'Social dancing'] }, 'Looking for a follower for social dancing, classes and competitions'],
    [{ ...NONE, looking_for_partner: true }, 'Looking for a partner'],
    [{ ...YES, partner_search_role: null }, 'Looking for a partner'],
    [{ ...YES, partner_practice_goals: ['Competition prep'] }, 'Looking for a partner'],
    [NO, 'Not looking'],
    [NEVER, 'Pick an answer'],
  ] as Array<[Partner, string]>)('value %#: %s', async (shape, want) => {
    renderInShell({ path: '/app/me/edit', backend: backendWith(shape) });
    expect((await row()).textContent).toBe(want);
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText('Dancers looking for a partner can see you.') !== null).toBe(shape.looking_for_partner === true);
  });

  const CAN = 'Dancers looking for a partner can see you.';
  const HIDDEN = 'Your dancer profile is not public, so dancers looking for a partner cannot see you.';
  const listed = { data: { rows: [{ me: false }, { me: true }] }, error: null };
  it.each<[string, Record<string, unknown>, typeof seekers.reply, string | null, string]>([
    ['everything there', {}, listed, CAN, CAN],
    ['no photo', { avatar_url: null }, listed, 'Add your photo so dancers looking for a partner can see you.', ''],
    ['blank photo, no city', { avatar_url: ' ', based_city_id: null }, listed, 'Add your city and photo so dancers looking for a partner can see you.', ''],
    ['no city', { based_city_id: null }, listed, 'Add your city so dancers looking for a partner can see you.', ''],
    ['paused', { is_active: false }, listed, 'Your profile is paused, so dancers looking for a partner cannot see you.', ''],
    ['the server does not list them (not public, no dancer role)', {}, { data: { rows: [{ me: false }] }, error: null }, HIDDEN, HIDDEN],
    ['the read fails: nothing is claimed', {}, { data: null, error: { message: 'x' } }, null, SAVE_DONE],
  ])('who can see you: %s', async (_n, over, answer, line, said) => {
    seekers.reply = answer;
    const profile = { ...BASE, avatar_url: 'https://x.test/a.jpg', ...YES, ...over } as typeof BASE;
    renderInShell({ path: '/app/me/edit', backend: createFakeBackend({ profile }) });
    await row();
    await new Promise((r) => setTimeout(r, 30));
    const shown = screen.getByTestId('edit-partner-row').parentElement!.textContent!;
    if (line) expect(shown).toContain(line);
    else expect(shown).not.toMatch(/looking for a partner can/);
    toast.mockClear();
    await openStep();
    fireEvent.click(go()); // Continue
    await screen.findByTestId('partner-sheet');
    fireEvent.click(go()); // Save
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ title: said || line }));
    seekers.reply = listed;
  });

  it('while the profile loads there is no row', async () => {
    const backend = backendWith(NO);
    backend.fetchMyDancerEdit = () => new Promise(() => {});
    renderInShell({ path: '/app/me/edit', backend });
    expect(await screen.findByTestId('dancer-state-edit', undefined, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByText('Not looking')).toBeNull();
  });

  it('a save updates the row and leaves unsaved edits and Save changes as they were', async () => {
    const backend = backendWith(YES);
    renderInShell({ path: '/app/me/edit', backend });
    await row();
    fireEvent.change(nameBox(), { target: { value: 'Zed' } });
    await openStep();
    fireEvent.click(screen.getByTestId('poster-partner-no'));
    fireEvent.click(go());
    await waitFor(() => expect(screen.queryByTestId('partner-step')).toBeNull());
    expect(saves(backend)).toEqual([{ looking_for_partner: false }]);
    expect((await row()).textContent).toBe('Not looking');
    expect(toast).toHaveBeenCalledWith({ title: 'Dancers no longer see you as looking.' });
    expect(nameBox().value).toBe('Zed');
    expect((screen.getByTestId('edit-save') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByTestId('edit-save'));
    await waitFor(() => expect(saves(backend)).toHaveLength(2));
    expect(saves(backend)[1]).toEqual({ first_name: 'Zed' });
  });

  it('phone Back lands on Edit profile with unsaved edits kept', async () => {
    const { location } = renderInShell({ path: '/app/me/edit', backend: backendWith(NEVER) });
    await row();
    fireEvent.change(nameBox(), { target: { value: 'Zed' } });
    await openStep();
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByTestId('partner-step')).toBeNull());
    expect(location()).toBe('/app/me/edit');
    expect(nameBox().value).toBe('Zed');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('edit-partner-row')));
    expect(sessionStorage.length).toBe(0);
  });

  it('a reload with the step open lands on Edit profile with unsaved edits; another person never gets them', async () => {
    renderInShell({ path: '/app/me/edit', backend: backendWith(NEVER) });
    await row();
    fireEvent.change(nameBox(), { target: { value: 'Zed' } });
    await openStep();
    const kept = { ...sessionStorage } as Record<string, string>;
    cleanup();
    renderInShell({ path: '/app/me/edit', backend: backendWith(NEVER) });
    await row();
    expect(screen.queryByTestId('partner-step')).toBeNull();
    expect(nameBox().value).toBe('Zed');
    expect((screen.getByTestId('edit-save') as HTMLButtonElement).disabled).toBe(false);
    await waitFor(() => expect((window.history.state as Record<string, unknown> | null)?.daSignupBack).toBeUndefined());
    cleanup();
    for (const [k, v] of Object.entries(kept)) sessionStorage.setItem(k, v);
    renderInShell({ path: '/app/me/edit', backend: createFakeBackend({ profile: { ...BASE, ...NEVER, profile_id: 'someone-else' } }) });
    await row();
    expect(nameBox().value).toBe(BASE.first_name);
  });
});
