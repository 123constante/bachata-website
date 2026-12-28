// @vitest-environment jsdom
/** The one teacher journey from the dancer sign-up (Teacher ticked, J3 and J4) and from the reminder email's button (J11). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => {
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
  return { on: true, link: vi.fn(), open: vi.fn(), due: vi.fn(), start: vi.fn(), pending: vi.fn(), visit: vi.fn() };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' || k === 'resumeOnSignIn' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/modules/teacher-way-in/journeyDoor', () => ({
  journeyOn: () => h.on, openJourney: h.open, journeyDue: h.due, startJourney: h.start, markPending: h.pending, markVisit: h.visit,
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: (name: string, args: unknown) => (name === 'photo_nudge_resume_v1' ? h.link(args) : Promise.resolve({ data: null, error: { message: 'not in this test' } })),
}));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { BuyerRole, MyDancerEdit } from '@/modules/dancer-app/api/types';

const BASE = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg' } as Partial<MyDancerEdit>;
const open = (path: string, over: Partial<MyDancerEdit>) => renderInShell({ path, auth: { id: 'u-teach', email: 'sam@example.com' }, backend: { shape: 'emptyStub', profile: makeProfile({ ...BASE, ...over }) } });
const find = (id: string) => screen.findByTestId(id, undefined, { timeout: 4000 });
const QUESTIONS = '/teach/questions';

beforeEach(() => {
  h.on = true;
  for (const f of [h.link, h.open, h.due, h.start, h.pending, h.visit]) f.mockReset();
  h.link.mockResolvedValue({ data: { ok: true, match: true, masked_email: 'm...@example.com' }, error: null });
  h.open.mockResolvedValue(QUESTIONS);
  h.start.mockReturnValue(QUESTIONS);
  h.due.mockResolvedValue(null);
});
afterEach(async () => {
  await new Promise((r) => setTimeout(r, 100));
  cleanup(); resetShell(); localStorage.clear(); sessionStorage.clear();
});

describe('Teacher ticked in the sign-up', () => {
  const tick = async (roles: BuyerRole[], path = '/app/welcome') => {
    const r = open(path, { buyer_roles: [] });
    await find('onboarding-roles');
    for (const role of roles) fireEvent.click(screen.getByTestId(`onboarding-role-${role}`));
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    return r;
  };
  const saved = (r: ReturnType<typeof open>) => r.backend.calls.filter((c) => c.fn === 'setMyBuyerRoles').length;

  it('saves the ticks, then the teacher questions first', async () => {
    const r = await tick(['teacher']);
    await waitFor(() => expect(r.location()).toBe(QUESTIONS));
    expect(saved(r)).toBe(1);
    expect(h.open).toHaveBeenCalledWith({ uid: 'u-teach', way: 'add', back: '/app/welcome' });
    expect(h.pending).toHaveBeenCalledWith('u-teach');
  });
  it('the ticks could not be saved: the same question stays and nothing of the journey begins', async () => {
    const r = open('/app/welcome', { buyer_roles: [] });
    await find('onboarding-roles');
    fireEvent.click(screen.getByTestId('onboarding-role-teacher'));
    r.backend.failNextWith('unknown');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await waitFor(() => expect(saved(r)).toBe(1));
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.getByTestId('onboarding-roles')).toBeTruthy();
    expect(r.location()).toBe('/app/welcome');
    expect(h.open).not.toHaveBeenCalled();
    expect(h.pending).not.toHaveBeenCalled();
  });
  it('the door has no answer: the questions here go on, as today', async () => {
    h.open.mockResolvedValue(null);
    const r = await tick(['teacher']);
    await find('onboarding-name');
    expect(r.location()).toBe('/app/welcome');
  });
  it('Organiser too: organiser first, the teacher questions on the next visit', async () => {
    await tick(['teacher', 'organiser']);
    await find('onboarding-name');
    expect(h.open).not.toHaveBeenCalled();
    expect(h.pending).toHaveBeenCalledWith('u-teach');
    expect(h.visit).toHaveBeenCalledWith('u-teach');
  });
  it('on the way to a class or event: that first, the teacher questions on the next visit', async () => {
    await tick(['teacher'], '/app/welcome?returnTo=%2Fevent%2Fe1');
    await find('onboarding-name');
    expect(h.open).not.toHaveBeenCalled();
    expect(h.pending).toHaveBeenCalledWith('u-teach');
  });
  it.each([['not a teacher', true, 'dj'], ['switch off', false, 'teacher']] as const)('%s: nothing new', async (_n, on, role) => {
    h.on = on;
    await tick([role]);
    await find('onboarding-name');
    expect(h.open).not.toHaveBeenCalled();
    expect(h.pending).not.toHaveBeenCalled();
  });
});

describe('the reminder button, for a teacher', () => {
  const R = '/app/welcome?r=tok';
  const FULL = { buyer_roles: ['teacher'], favorite_styles: ['Sensual'], dance_started_year: 2020, looking_for_partner: false } as Partial<MyDancerEdit>;
  const due = { hasRole: true, missing: ['teaching_styles', 'whatsapp'] };

  it('says what is left in the teacher\u2019s words and opens the one journey, Back = Home', async () => {
    h.due.mockResolvedValue(due);
    const r = open(R, FULL);
    expect((await find('welcome-back')).textContent).toContain('what you teach, your WhatsApp');
    fireEvent.click(screen.getByTestId('welcome-step'));
    await waitFor(() => expect(r.location()).toBe(QUESTIONS));
    expect(h.start).toHaveBeenCalledWith({ uid: 'u-teach', way: 'visit', back: '/app/home' }, due);
  });
  it('Not now: Home, and not asked again this visit', async () => {
    h.due.mockResolvedValue(due);
    const r = open(R, FULL);
    await find('welcome-back');
    fireEvent.click(screen.getByTestId('welcome-not-now'));
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(h.visit).toHaveBeenCalledWith('u-teach');
  });
  it('nothing to ask a teacher: today\u2019s Home', async () => {
    const r = open(R, FULL);
    await waitFor(() => expect(r.location()).toBe('/app/home'));
  });
  it('another account\u2019s link: nothing about this teacher is read', async () => {
    h.due.mockResolvedValue(due);
    h.link.mockResolvedValue({ data: { ok: true, match: false, masked_email: 'm...@example.com' }, error: null });
    open(R, FULL);
    await find('wrong-account');
    expect(h.due).not.toHaveBeenCalled();
  });
});
