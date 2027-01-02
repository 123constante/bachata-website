// @vitest-environment jsdom
/**
 * Every button that opens the profile questions, against every kind of missing set, end to end: the tickets box, the My tickets
 * box, Home, and /finish-profile for a member past sign-up. (/finish-profile with the four done: src/pages/__tests__/FinishProfile.)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, configure, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/constants/countries', () => ({ loadCountries: async () => [{ code: 'GB', name: 'United Kingdom' }] }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/lib/seo', async (orig) => ({ ...(await orig<object>()), useSeo: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: unknown }) => children }));
vi.mock('@/modules/tickets/myTicketsApi', () => ({ fetchMyTickets: async () => ({ kind: 'ok', reply: { tickets: [ROW], truncated: false, totalCount: 1 } }), fetchOrderQr: async () => ({ kind: 'error' }) }));
vi.mock('@/modules/tickets/TicketQrCode', () => ({ default: () => <svg data-testid="ticket-qr" /> }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('../../shell/gigPosterFlag', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), GIG_POSTER_ENABLED: true }));
vi.mock('../home/layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));
vi.mock('../onboarding/onboardingV3Flag', () => ({ DANCER_ONBOARDING_V3_ENABLED: true }));
vi.mock('../../shell/bellFlag', () => ({ DANCER_BELL_ENABLED: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  const on = ['publicTicketing', 'dancerSignupPoster'];
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'resumeOnSignIn' ? resumeOn : on.includes(k as string) ? true : t[k as string]) }) };
});

import { clearPersonScopedStorage } from '@/lib/personScopedStorage';
import MyTicketsPage from '@/modules/tickets/MyTicketsPage';
import { readSkipped } from '@/modules/setup-profile/skippedQuestions';
import { CITY_LONDON, FAKE_USER_ID, makeProfile } from '../../api/fixtures';
import type { MyDancerEdit } from '../../api/types';
import { renderInShell, resetShell } from '../../shell/renderInShell';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

const ROW = {
  ticketId: 't1', orderId: 'ord1', typeName: 'Party', qrToken: 'a'.repeat(64), checkedIn: false, checkedInAt: null, shortCode: null, title: 'Friday Social', date: '2099-11-07',
  startTime: '21:00', occurrenceId: 'o1', seriesId: null, eventPath: null, nightCancelled: false, refunded: false, refundedPence: 0, venue: null,
};
const DONE = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg' } as Partial<MyDancerEdit>;
const VALUES = { languages: ['English'], dance_styles: ['Sensual'], bio: 'x', instagram: 'x', surname: 'x', phone: 'x', display_name: 'x', favorite_songs: ['x'], achievements: ['x'], facebook: 'x', website_url: 'x' };

let missing: string[] = [];
let values: Record<string, unknown> = {};
let fail = false;
let resumeOn = false;
const answer = () => ({ data: { profile_id: 'p1', missing: [...missing], values, not_saved: [] }, error: null });
const saves = () => rpc.mock.calls.filter((c) => c[0] === 'my_profile_finish_save_v2').map((c) => c[1].p_payload);

type Kind = 'basics' | 'musts' | 'optional' | 'nothing';
const start = (path: string, kind: Kind, over: Partial<MyDancerEdit> = {}, viewer: { created_at?: string } = {}) => {
  missing = kind === 'basics' || kind === 'musts' ? ['start_year', 'partner'] : [];
  values = kind === 'nothing' ? VALUES : { ...VALUES, bio: '', surname: '' };
  return renderInShell({
    path, auth: { id: FAKE_USER_ID, ...viewer }, backend: { profile: makeProfile({ ...DONE, ...(kind === 'basics' ? { dance_role: null, first_name: null } : {}), ...over }) },
    extraRoutes: <Route path="/account/my-tickets" element={<MyTicketsPage />} />,
  });
};
const tap = async (name: string | RegExp) => fireEvent.click(await waitFor(() => screen.queryByRole('radio', { name }) ?? screen.getByRole('button', { name })));
const at = (r: { location: () => string }, to: string) => waitFor(() => expect(r.location()).toBe(to));

beforeEach(() => {
  fail = false;
  resumeOn = false;
  window.history.replaceState(null, '');
  rpc.mockReset().mockImplementation(async (fn: string, args?: { p_payload: Record<string, unknown> }) => {
    if (fn === 'my_profile_missing_v2') return fail ? { data: null, error: { message: 'offline' } } : answer();
    if (fn !== 'my_profile_finish_save_v2') return { data: null, error: { message: 'not in this test' } };
    const p = args!.p_payload;
    missing = missing.filter((m) => !(m === 'start_year' && p.dance_started_year) && !(m === 'partner' && 'looking_for_partner' in p));
    values = { ...values, ...p };
    return answer();
  });
});
afterEach(async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
  cleanup();
  resetShell();
  localStorage.clear();
  sessionStorage.clear();
});

const DOORS: ReadonlyArray<[string, string, () => Promise<void>]> = [
  ['tickets', '/app/tickets', async () => { fireEvent.click(await screen.findByTestId('tickets-profile-start')); }],
  ['My tickets', '/account/my-tickets', async () => { fireEvent.click(await screen.findByTestId('tickets-profile-start')); }],
  ['Home', '/app/home', async () => {
    await waitFor(() => expect(screen.getByText(/^Finish( profile)?$/).closest('a')!.getAttribute('href')).toContain('/app/welcome'));
    fireEvent.click(screen.getByText(/^Finish( profile)?$/));
  }],
];
/** The tickets tab shows a ticket, so its box says it is ready; My tickets keeps "n things left" and the next question. */
const box = async (door: string, n: number, next?: string) => {
  const quick = `${n} quick question${n === 1 ? '' : 's'}`;
  const things = `${n} thing${n === 1 ? '' : 's'} left`;
  await waitFor(() => expect(screen.getByTestId('tickets-profile-box').textContent).toContain(door === 'tickets' ? quick : things));
  const text = screen.getByTestId('tickets-profile-box').textContent!;
  if (door === 'tickets') expect(text).toContain('Your ticket is ready');
  else if (next) expect(text).toContain(next);
};
const nameAndLead = async () => {
  expect(await screen.findByText('What do we call you?')).toBeTruthy();
  fireEvent.change(await screen.findByLabelText(/first name/i), { target: { value: 'Ana' } });
  await tap('Continue');
  await screen.findByText('Lead, follow, or both?');
  fireEvent.click(screen.getByTestId('poster-lead-follower'));
  await tap('Continue');
};
const musts = async (first: string) => {
  await screen.findByText(first);
  await tap('Less than a year');
  await tap('Continue');
  await screen.findByText('Looking for a dance partner?');
  expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
  await tap('No, just social dancing');
  await tap('Continue');
};

describe.each(DOORS)('%s', (door, path, open) => {
  it('basics missing: basics, musts, then the ones to skip, and back', async () => {
    const r = start(path, 'basics');
    if (door !== 'Home') await box(door, 4, 'What do we call you?');
    await open();
    await nameAndLead();
    await musts('3 of 4');
    expect(await screen.findByText('Extra 1 of 2')).toBeTruthy();
    await skipAll();
    await at(r, path);
    expect(saves()).toEqual([{ dance_started_year: new Date().getFullYear() }, { looking_for_partner: false }]);
    expect(readSkipped(FAKE_USER_ID)).toEqual(['bio', 'surname']);
    await act(async () => { await new Promise((ok) => setTimeout(ok, 50)); });
    expect(screen.queryByTestId('tickets-profile-box')).toBeNull();
  });

  it('musts only: asked at once; Back returns with nothing lost', async () => {
    const r = start(path, 'musts');
    if (door !== 'Home') await box(door, 2, 'When did you start dancing?');
    await open();
    await screen.findByText('1 of 2');
    await tap('Less than a year');
    await tap('Continue');
    await screen.findByText('2 of 2');
    await tap('Back');
    await screen.findByText('1 of 2');
    await tap('Back');
    await at(r, path);
    // The saved one stays saved: only the other is left.
    if (door !== 'Home') await box(door, 1);
  });

  it('optional only: no box; Home still opens them', async () => {
    const r = start(path, 'optional');
    if (door === 'Home') {
      await open();
      expect(await screen.findByText('Extra 1 of 2')).toBeTruthy();
      await tap('Skip');
      await screen.findByText('Extra 2 of 2');
      await tap('Skip');
      await at(r, path);
      return;
    }
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('my_profile_missing_v2', undefined));
    await screen.findAllByTestId('ticket-qr');
    expect(screen.queryByTestId('tickets-profile-box')).toBeNull();
  });

  it.each(['nothing left', 'the read failed'])('%s: as today', async (why) => {
    fail = why === 'the read failed';
    const r = start(path, fail ? 'basics' : 'nothing');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('my_profile_missing_v2', undefined));
    await act(async () => { await new Promise((ok) => setTimeout(ok, 50)); });
    expect(screen.queryByTestId('tickets-profile-box')).toBeNull();
    if (door === 'Home') expect((await screen.findByText(/^Finish( profile)?$/)).closest('a')!.getAttribute('href')).toBe('/app/me');
    // Layout C has no Tickets tab: with nothing left the ticket is on Home, as today.
    expect(r.location()).toBe(door === 'tickets' && !fail ? '/app/home' : path);
  });
});

/** Taps "Skip" on every optional question left. */
const skipAll = async () => {
  await waitFor(() => screen.getByRole('button', { name: 'Skip' }));
  for (let i = 0; i < 15 && screen.queryByRole('button', { name: 'Skip' }); i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await act(() => new Promise((done) => setTimeout(done, 20)));
  }
};

describe('Home: the line beside "Finish" names the question it opens', () => {
  const line = async () => (await screen.findByTestId('poster-plain-nudge-slim')).querySelector('p')!.textContent!;
  it.each<[Kind, string]>([['basics', 'What do we call you?'], ['musts', 'When did you start dancing?'], ['optional', 'Say a little about you']])('%s', async (kind, title) => {
    start('/app/home', kind);
    await waitFor(async () => expect(await line()).toContain(`Next: ${title}`));
    await DOORS[2][2]();
    expect(await screen.findByRole('heading', { name: title })).toBeTruthy();
  });
  it('read pending or failed: today\u2019s line', async () => {
    fail = true;
    start('/app/home', 'musts');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('my_profile_missing_v2', undefined));
    expect(await line()).not.toContain('When did you start dancing?');
    expect(await line()).toMatch(/^Add |^Pick |^Choose /);
  });
});

describe('the questions cannot be read', () => {
  const path = (ask: string) => `/app/welcome?returnTo=%2Faccount%2Fmy-tickets&ask=${ask}`;
  it('opened from a button: says so; Try again asks them', async () => {
    fail = true;
    const r = start(path('1'), 'musts');
    expect((await screen.findByRole('alert')).textContent).toContain('Check your connection and try again.');
    expect(r.location()).toBe(path('1'));
    fireEvent.click(screen.getByTestId('onboarding-questions-retry'));
    await screen.findByRole('alert');
    fail = false;
    fireEvent.click(screen.getByTestId('onboarding-questions-retry'));
    expect(await screen.findByText('When did you start dancing?')).toBeTruthy();
  });
  it('opened from a button: the way back', async () => {
    fail = true;
    const r = start(path('1'), 'musts');
    await screen.findByTestId('onboarding-questions-error');
    await tap('Back');
    await at(r, '/account/my-tickets');
  });
  it('a read with no answer counts as failed', async () => {
    rpc.mockImplementation(() => new Promise(() => {}));
    const r = start(path('1'), 'musts');
    expect(await screen.findByTestId('onboarding-questions-error')).toBeTruthy();
    expect(r.location()).toBe(path('1'));
  });
  it('sent here at sign-in: on they go, without a word', async () => {
    fail = true;
    const r = start(path('signin'), 'musts');
    await at(r, '/account/my-tickets');
    expect(screen.queryByTestId('onboarding-questions-error')).toBeNull();
  });
});

describe('sent here at sign-in', () => {
  it('musts, then the ones to skip, then the page they were going to', async () => {
    const r = start('/app/welcome?returnTo=%2Faccount%2Fmy-tickets&ask=signin', 'musts');
    await musts('1 of 2');
    expect(await screen.findByText('Extra 1 of 2')).toBeTruthy();
    await skipAll();
    await at(r, '/account/my-tickets');
  });
  it('Back on the first one goes on to the page too', async () => {
    const r = start('/app/welcome?returnTo=%2Faccount%2Fmy-tickets&ask=signin', 'optional');
    await screen.findByText('Extra 1 of 2');
    fireEvent.click(screen.getByRole('button', { name: /Back$/ }));
    await at(r, '/account/my-tickets');
  });
  it('a failed save: the typed answer stays and it says so', async () => {
    start('/app/welcome?returnTo=%2Faccount%2Fmy-tickets&ask=signin', 'optional');
    fireEvent.change(await screen.findByLabelText('Say a little about you'), { target: { value: 'I love Sensual' } });
    rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    await tap('Next');
    expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong. Check your connection and try again.');
    expect((screen.getByLabelText('Say a little about you') as HTMLTextAreaElement).value).toBe('I love Sensual');
  });
});

describe('the bring-back (resume=1)', () => {
  it.each([['older than a day', '2025-01-01T00:00:00Z'], ['age unknown', undefined]])('%s: the missing basic with "Not now", then the musts and the optional ones', async (_n, created_at) => {
    resumeOn = true;
    const r = start('/app/welcome?returnTo=%2Faccount%2Fmy-tickets&resume=1', 'musts', { avatar_url: 'https://x.test/a.jpg', dance_role: null, favorite_styles: ['Sensual'], dance_started_year: 2020, looking_for_partner: true, buyer_roles: ['dancer'] }, { created_at });
    await screen.findByText('Lead, follow, or both?');
    expect(screen.getByTestId('onboarding-not-now')).toBeTruthy();
    if (!created_at) return;
    fireEvent.click(screen.getByTestId('poster-lead-follower'));
    await tap('Continue');
    // Styles, years and the rest that are answered are not shown again.
    await musts('2 of 3');
    expect(await screen.findByText('Extra 1 of 2')).toBeTruthy();
    await skipAll();
    await at(r, '/account/my-tickets');
  });
});

describe('/app/tickets with the basics done', () => {
  it('the read of what is left fails: Home, as today, order kept', async () => {
    fail = true;
    const r = start('/app/tickets?x=1', 'musts');
    await at(r, '/app/home?x=1');
  });
});

describe('/finish-profile, a member past sign-up', () => {
  const older = { created_at: '2025-01-01T00:00:00Z' };
  it('basics missing: the same order, then on to where they were going', async () => {
    const r = start('/finish-profile?returnTo=%2Faccount%2Fmy-tickets', 'basics', {}, older);
    await nameAndLead();
    await musts('3 of 4');
    await skipAll();
    await at(r, '/account/my-tickets');
  });
  it('on the way to an organiser page: every required answer, none of the ones to skip, then there', async () => {
    const r = start('/app/welcome?returnTo=%2Faccount%2Fo', 'basics', {}, older);
    await nameAndLead();
    await musts('3 of 4');
    await at(r, '/account/o');
  });
});

describe('reload and Back', () => {
  it('a reload between questions resumes at the first one missing, with the typed name kept', async () => {
    start('/app/welcome?returnTo=%2Fapp%2Ftickets&ask=1', 'basics');
    fireEvent.change(await screen.findByLabelText(/first name/i), { target: { value: 'Anabel' } });
    cleanup();
    resetShell();
    start('/app/welcome?returnTo=%2Fapp%2Ftickets&ask=1', 'basics');
    expect(((await screen.findByLabelText(/first name/i)) as HTMLInputElement).value).toBe('Anabel');
    cleanup();
    resetShell();
    const r = start('/app/welcome?returnTo=%2Fapp%2Ftickets&ask=1', 'musts');
    missing = ['partner'];
    expect(await screen.findByText('Looking for a dance partner?')).toBeTruthy();
    await tap('Back');
    await at(r, '/app/tickets');
  });
  it('the arrow on the first basic goes back to the page they came from', async () => {
    const r = start('/app/welcome?returnTo=%2Fapp%2Ftickets&ask=1', 'basics');
    await screen.findByLabelText(/first name/i);
    await tap('Back');
    await at(r, '/app/tickets');
  });
  it('skipped, signed out, signed in again: Home has nothing left to open', async () => {
    const r = start('/app/home', 'optional');
    await DOORS[2][2]();
    await skipAll();
    await at(r, '/app/home');
    cleanup();
    resetShell();
    clearPersonScopedStorage();
    start('/app/home', 'optional');
    await waitFor(() => expect(rpc.mock.calls.filter((c) => c[0] === 'my_profile_missing_v2').length).toBeGreaterThan(2));
    await act(async () => { await new Promise((ok) => setTimeout(ok, 50)); });
    expect((await screen.findByText(/^Finish( profile)?$/)).closest('a')!.getAttribute('href')).toBe('/app/me');
  });
});
