// @vitest-environment jsdom
/** The one basics step: who sees "Not now", the country last and optional, the counter, Back, the going line, and a name the server refuses. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

type Reply = { data: unknown; error: { message: string } | null };
const h = vi.hoisted(() => {
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
  return { missing: [] as string[], values: {} as Record<string, unknown>, saves: [] as Record<string, unknown>[], save: null as null | (() => Promise<Reply>) };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string, args?: { p_payload: Record<string, unknown> }) => {
    const answer = () => ({ data: { roles: ['dancer'], missing: h.missing, values: h.values }, error: null });
    if (fn === 'search_cities_any_v1') return { data: [], error: null };
    if (fn === 'set_my_going_v1') return { data: null, error: null };
    if (fn === 'my_profile_finish_save_v2') {
      h.saves.push(args!.p_payload);
      if (h.save) return h.save();
      if (!('nationality' in args!.p_payload)) h.missing = h.missing.filter((k) => k === 'nationality' || k !== h.missing.find((m) => m !== 'nationality'));
    }
    return answer();
  },
}));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));

import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { readSkipped } from '@/modules/setup-profile/skippedQuestions';

const UID = 'u-basics';
const YEAR = new Date().getFullYear();
const FULL = { languages: ['English'], dance_styles: ['Sensual'], bio: 'x', instagram: 'x', surname: 'x', phone: '1', display_name: 'x', favorite_songs: ['x'], achievements: ['x'], facebook: 'x', website_url: 'x' };
const FOUR: Partial<MyDancerEdit> = { first_name: 'Ana', based_city_id: CITY_LONDON.id, city_name: 'London', dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: ['dancer'], nationality: null };
const NEW = () => new Date().toISOString();
const OLD = '2020-01-01T00:00:00Z';
type Who = { path?: string; created?: string; midway?: boolean };
const open = (over: Partial<MyDancerEdit> = {}, { path = '/app/welcome', created = NEW(), midway = false }: Who = {}, backend = createFakeBackend({ shape: 'emptyStub', profile: makeProfile({ ...FOUR, ...over }) })) => {
  if (midway) localStorage.setItem(`poster_in_flow_v1:${UID}`, '1');
  return { ...renderInShell({ path, auth: { id: UID, created_at: created }, backend }), backend };
};
const go = () => screen.getByTestId('onboarding-continue') as HTMLButtonElement;
const row = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('radio', { name }));
const notNow = () => screen.queryByRole('button', { name: 'Not now' });
const ASKED = { path: '/app/welcome?returnTo=%2Fapp%2Ftickets%3Fo%3Dord1&ask=1' };
const country = () => screen.findByText('Where are your roots?');
/** The year is the last required question; Continue opens what comes next. */
const pastYear = async () => { await row('2 years ago'); fireEvent.click(go()); };

beforeEach(() => { window.history.replaceState(null, ''); Object.assign(h, { missing: [], values: FULL, saves: [], save: null }); });
afterEach(() => {
  cleanup();
  resetShell();
  localStorage.clear();
  sessionStorage.clear();
});

describe('"Not now"', () => {
  const PHOTO_LATER = 'Add a photo so partners and organisers know you. You can do it later.';
  it('a member: on the photo, with its own line, and it leaves with nothing saved', async () => {
    h.missing = ['start_year'];
    const r = open({ avatar_url: null }, { created: OLD });
    await screen.findByTestId('onboarding-photo');
    expect(screen.getByText(PHOTO_LATER)).toBeTruthy();
    fireEvent.click(notNow()!);
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(h.saves).toEqual([]);
  });
  it.each([['start_year', 'When did you start dancing?'], ['partner', 'Looking for a dance partner?'], ['whatsapp', 'What is your WhatsApp?']])('a member: on %s', async (key, title) => {
    h.missing = [key];
    const r = open({}, { created: OLD });
    await screen.findByText(title);
    fireEvent.click(notNow()!);
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(h.saves).toEqual([]);
  });
  it.each<[string, Who]>([['a buyer, new today, under the ticket', ASKED], ['a new sign-up', { midway: true }]])('%s: on no required question', async (_n, who) => {
    h.missing = ['start_year'];
    open({}, who);
    await screen.findByText('When did you start dancing?');
    expect(notNow()).toBeNull();
    cleanup();
    localStorage.clear();
    open({ avatar_url: null }, { ...who, midway: false });
    await screen.findByTestId('onboarding-photo');
    expect(notNow()).toBeNull();
    expect(screen.queryByText(PHOTO_LATER)).toBeNull();
  });
  it('a buyer: Back on the first question is the ticket, order number kept', async () => {
    const r = open({ avatar_url: null }, ASKED);
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(r.location()).toBe('/app/tickets?o=ord1'));
  });
});

describe('the country: last, optional', () => {
  it.each([['new server list', ['start_year']], ['old server list', ['nationality', 'start_year']]])('%s: asked after the required ones, skipped, and never again', async (_n, missing) => {
    h.missing = [...missing];
    open({}, { midway: true });
    expect(await screen.findByText('5 of 5')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Skip for now' })).toBeNull();
    await pastYear();
    await country();
    expect(screen.getByText('Last one, optional')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    await screen.findByTestId('youre-in');
    expect(h.saves).toEqual([{ dance_started_year: YEAR - 2 }]);
    expect(readSkipped(UID)).toEqual(['nationality']);
    cleanup();
    h.missing = [...missing];
    open({}, { midway: true });
    await pastYear();
    await screen.findByTestId('youre-in');
  });
  it('a reload on it comes back to it; an answer is sent once, double tap too', async () => {
    h.missing = ['start_year'];
    open({}, { midway: true });
    await pastYear();
    await country();
    cleanup();
    open({}, { midway: true });
    await country();
    fireEvent.click(await screen.findByRole('button', { name: /Poland/ }));
    const b = go();
    fireEvent.click(b);
    fireEvent.click(b);
    await screen.findByTestId('youre-in');
    expect(h.saves).toEqual([{ dance_started_year: YEAR - 2 }, { nationality: 'PL' }]);
  });
  it('no signal: the pick is kept, "Try again", then it saves', async () => {
    h.missing = ['start_year'];
    open({}, { midway: true });
    await pastYear();
    await country();
    h.save = async () => { throw new TypeError('Failed to fetch'); };
    fireEvent.click(await screen.findByRole('button', { name: /Poland/ }));
    fireEvent.click(go());
    await waitFor(() => expect(go().textContent).toBe('Try again'));
    expect(document.querySelector('.badge .slot')?.textContent).toBe('Poland');
    h.save = null;
    fireEvent.click(go());
    await screen.findByTestId('youre-in');
  });
  it('a member who finished before is never asked it, whatever the server lists', async () => {
    h.missing = ['nationality'];
    const r = open({}, { created: OLD });
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(screen.queryByText('Where are your roots?')).toBeNull();
  });
});

describe('Back, the counter and old drafts', () => {
  it('a sign-up: Back from the year is the photo', async () => {
    h.missing = ['start_year', 'partner'];
    open({}, { midway: true });
    expect(await screen.findByText('5 of 6')).toBeTruthy();
    fireEvent.click(screen.getByTestId('onboarding-back'));
    expect(await screen.findByTestId('onboarding-photo')).toBeTruthy();
  });
  it('only the missing ones: counted together, and Back from the year is the last one asked', async () => {
    h.missing = ['start_year', 'partner'];
    open({ dance_role: null }, ASKED);
    fireEvent.click(await screen.findByTestId('poster-lead-both'));
    expect(await screen.findByText('1 of 3')).toBeTruthy();
    fireEvent.click(go());
    expect(await screen.findByText('2 of 3')).toBeTruthy();
    fireEvent.click(screen.getByTestId('onboarding-back'));
    expect(await screen.findByTestId('onboarding-lead')).toBeTruthy();
  });
  it('a kept "not dancing yet" is no answer any more', async () => {
    sessionStorage.setItem(`da-poster-draft:more:${UID}:start_year`, JSON.stringify({ picks: ['none'] }));
    h.missing = ['start_year'];
    open({}, { midway: true });
    await screen.findByText('When did you start dancing?');
    expect(go().disabled).toBe(true);
    expect(screen.queryByText(/dance yet|dancing yet/i)).toBeNull();
  });
  it('WhatsApp: no show or hide switch; the number is saved to show', async () => {
    h.missing = ['whatsapp'];
    open({ nationality: 'GB' }, { midway: true });
    fireEvent.change(await screen.findByLabelText(/WhatsApp/), { target: { value: '+44 7700 900123' } });
    expect(screen.queryByRole('switch')).toBeNull();
    fireEvent.click(go());
    await waitFor(() => expect(h.saves).toEqual([{ whatsapp: '+44 7700 900123', show_whatsapp_publicly: true }]));
  });
});

describe('"You will be marked as going"', () => {
  const tapped = () => localStorage.setItem('going_intent_v1', JSON.stringify({ eventId: 'e1', occurrenceId: 'o1', at: Date.now(), userId: null, profile: null }));
  it.each([['from a saved tap', true], ['with no tap', false]])('on the way back to an event, %s', async (_n, tap) => {
    if (tap) tapped();
    h.missing = ['start_year'];
    open({}, { midway: true, path: '/app/welcome?returnTo=%2Fevent%2Fe1' });
    await pastYear();
    await country();
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    const done = await screen.findByTestId('youre-in');
    await waitFor(() => expect(done.textContent).toContain('Welcome to the Bachata Community.'));
    expect(screen.getByRole('button', { name: 'Back to the event' })).toBeTruthy();
    expect(done.textContent!.includes('You will be marked as going.')).toBe(tap);
  });
});

describe('a first name the server refuses', () => {
  const atName = async (old: string | null) => {
    const backend = createFakeBackend({ shape: 'emptyStub', profile: makeProfile({ ...FOUR, first_name: old, dance_role: null, avatar_url: null, based_city_id: null, city_name: null }) });
    const real = backend.saveMyDancerProfile.bind(backend);
    // As the live server: saved, with the old name kept.
    backend.saveMyDancerProfile = async (d) => ({ ...(await real({ ...d, first_name: old ?? 'x' })), first_name: old });
    open({}, {}, backend);
    if (old) fireEvent.click(await screen.findByRole('button', { name: 'Back' }));
    const box = (await screen.findByLabelText(/first name/i)) as HTMLInputElement;
    return box;
  };
  it.each([['Ana', 'That name did not pass our rules, so we kept Ana. Try another.'], [null, 'That name did not pass our rules. Try another.']])('old name %s: says so, stays, keeps what was typed', async (old, says) => {
    const box = await atName(old);
    fireEvent.change(box, { target: { value: 'Xxbad' } });
    fireEvent.click(go());
    expect((await screen.findByRole('alert')).textContent).toBe(says);
    expect((screen.getByLabelText(/first name/i) as HTMLInputElement).value).toBe('Xxbad');
    expect(screen.queryByTestId('onboarding-city')).toBeNull();
  });
  it('only the capitals were tidied: saved, on to the next question', async () => {
    const box = await atName('Ana');
    fireEvent.change(box, { target: { value: 'ANA' } });
    fireEvent.click(go());
    expect(await screen.findByTestId('onboarding-city')).toBeTruthy();
  });
});
