// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
const posterFlag = vi.hoisted(() => ({ on: true }));
const rpc = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? posterFlag.on : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc.fn(...a) }));
vi.mock('@/modules/dancer-app/screens/onboarding/neon/neonConfetti', () => ({ boom: vi.fn() }));
vi.mock('@/modules/dancer-app/shell/confetti', () => ({ daConfetti: vi.fn() }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_MADRID, FAKE_USER_ID, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { FakeDancerBackend } from '@/modules/dancer-app/api/fakeBackend';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { clearPosterDraft, readPosterDraft, writePosterDraft } from '@/modules/dancer-app/screens/onboarding/posterDraft';

const NOW = new Date().getFullYear();
const KEY = (step: string, user = FAKE_USER_ID) => `da-poster-draft:${user}:${step}`;
const intent = { roles: ['dancer'] as string[], fail: false };
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rpc.fn.mockReset();
  intent.roles = ['dancer'];
  intent.fail = false;
  rpc.fn.mockImplementation(async (fn: string) => {
    if (fn === 'search_cities_any_v1') return { data: [{ city_id: CITY_MADRID.id, city_name: 'Madrid', country_name: 'Spain' }], error: null };
    if (fn === 'my_role_intent_v1') return intent.fail ? { data: null, error: { message: 'down' } } : { data: { roles: intent.roles, declined: [] }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
  vi.restoreAllMocks();
  posterFlag.on = true;
});

const MISSING = { name: ['first_name', 'city', 'role'], city: ['city', 'role'], lead: ['role'], later: [] } as const;
const at = (stage: keyof typeof MISSING, over: Partial<MyDancerEdit> = {}): MyDancerEdit => {
  const p = makeProfile({ buyer_roles: ['dancer'], favorite_styles: [], dance_started_year: null, looking_for_partner: null, ...over });
  return { ...p, strength: { ...p.strength, missing: [...MISSING[stage]] as MyDancerEdit['strength']['missing'] } };
};
const open = (profile: MyDancerEdit, path = '/app/welcome') => renderInShell({ path, backend: { shape: 'emptyStub', profile } });
/** Reload: a fresh mount on the same backend and the same tab storage. */
const reload = (backend: FakeDancerBackend, path = '/app/welcome') => {
  cleanup();
  return renderInShell({ path, backend });
};
/** Reload mid-flow (in-flow mark set): "Welcome back" shows first (spec Back-again); press "Carry on where I was". */
const reloadMidFlow = async (backend: FakeDancerBackend, path = '/app/welcome') => {
  const r = reload(backend, path);
  fireEvent.click(await screen.findByTestId('poster-back-again-go'));
  return r;
};
const saves = (r: { backend: FakeDancerBackend }) => r.backend.calls.filter((c) => c.fn === 'saveMyDancerProfile').map((c) => c.args);
/** The kept draft value for this step (whatever saved value it was typed over). */
const kept = (step: string) => (JSON.parse(sessionStorage.getItem(KEY(step)) ?? 'null') as { v?: { bio?: string } } | null)?.v;
const go = () => screen.getByTestId('onboarding-continue') as HTMLButtonElement;
const nameBox = () => screen.getByLabelText('First name') as HTMLInputElement;
const offline = (b: FakeDancerBackend) => {
  const real = b.saveMyDancerProfile;
  b.saveMyDancerProfile = () => Promise.reject(new TypeError('Failed to fetch'));
  return () => {
    b.saveMyDancerProfile = real;
  };
};

describe('posterDraft store', () => {
  it('round-trips, clears, and needs an account', () => {
    writePosterDraft('u1', 'name', { first: 'Ana' }, null);
    expect(readPosterDraft('u1', 'name', null)).toEqual({ first: 'Ana' });
    writePosterDraft(null, 'name', { first: 'X' }, null);
    expect(readPosterDraft(null, 'name', null)).toBeNull();
    expect(Object.keys(sessionStorage)).toEqual([KEY('name', 'u1')]);
    clearPosterDraft('u1', 'name');
    expect(readPosterDraft('u1', 'name', null)).toBeNull();
  });

  it('a second account never sees the first account\u2019s draft', () => {
    writePosterDraft('u1', 'bio', { bio: 'mine', link: '' }, null);
    expect(readPosterDraft('u2', 'bio', null)).toBeNull();
  });

  it('corrupt JSON and wrong shapes read as no draft', () => {
    sessionStorage.setItem(KEY('name', 'u1'), '{not json');
    const put = (step: string, v: unknown) => sessionStorage.setItem(KEY(step, 'u1'), JSON.stringify({ v, base: 'null' }));
    put('roles', ['dancer', 'pilot']);
    put('years', '2019');
    put('partner', { answer: 'maybe', kinds: [], role: null, years: null, details: '' });
    put('city', { query: 'x', pick: { id: 1 } });
    put('lead', 'Captain');
    sessionStorage.setItem(KEY('styles', 'u1'), JSON.stringify(['Zouk']));
    for (const s of ['name', 'roles', 'years', 'partner', 'city', 'lead', 'styles'] as const) expect(readPosterDraft('u1', s, null)).toBeNull();
  });

  it('a draft typed over a saved value that has since changed is stale and ignored', () => {
    writePosterDraft('u1', 'styles', ['Zouk'], []);
    expect(readPosterDraft('u1', 'styles', [])).toEqual(['Zouk']);
    expect(readPosterDraft('u1', 'styles', ['Kizomba'])).toBeNull();
  });

  it('blocked storage (getItem, setItem, removeItem throw) never throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => writePosterDraft('u1', 'styles', ['Zouk'], [])).not.toThrow();
    expect(readPosterDraft('u1', 'styles', [])).toBeNull();
    expect(() => clearPosterDraft('u1', 'styles')).not.toThrow();
  });
});

describe('name: typed text survives a failed save, offline, reload and Back', () => {
  it('save throws, then reload: the typed name is back', async () => {
    const r = open(at('name', { first_name: null }));
    await screen.findByTestId('onboarding-name');
    fireEvent.change(nameBox(), { target: { value: 'Ana' } });
    r.backend.failNextWith('rate_limited');
    fireEvent.click(go());
    await screen.findByTestId('onboarding-error');
    expect(readPosterDraft(FAKE_USER_ID, 'name', null)).toEqual({ first: 'Ana' });
    await reloadMidFlow(r.backend);
    await screen.findByTestId('onboarding-name');
    expect(nameBox().value).toBe('Ana');
  });

  it('offline keeps it; Back after the error then forward shows it; a good save clears it and Back shows the saved value', async () => {
    const r = open(at('name', { first_name: 'Old' }));
    await screen.findByTestId('onboarding-name');
    fireEvent.change(nameBox(), { target: { value: 'Ana' } });
    const restore = offline(r.backend);
    fireEvent.click(go());
    await screen.findByTestId('onboarding-error');
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await screen.findByTestId('onboarding-roles');
    restore();
    fireEvent.click(go());
    await screen.findByTestId('onboarding-name');
    expect(nameBox().value).toBe('Ana');
    fireEvent.click(go());
    await screen.findByTestId('onboarding-city');
    expect(saves(r)).toEqual([{ first_name: 'Ana' }]);
    expect(sessionStorage.getItem(KEY('name'))).toBeNull();
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await screen.findByTestId('onboarding-name');
    expect(nameBox().value).toBe('Ana');
  });

  it('blocked session storage (getItem and setItem throw): the step still saves', async () => {
    for (const m of ['getItem', 'setItem'] as const) {
      const real = Storage.prototype[m];
      vi.spyOn(Storage.prototype, m).mockImplementation(function (this: Storage, ...a: unknown[]) {
        if (this === window.sessionStorage) throw new Error('blocked');
        return (real as (...x: unknown[]) => unknown).apply(this, a) as never;
      });
    }
    const r = open(at('name', { first_name: null }));
    await screen.findByTestId('onboarding-name');
    fireEvent.change(nameBox(), { target: { value: 'Ana' } });
    fireEvent.click(go());
    await screen.findByTestId('onboarding-city');
    expect(saves(r)).toEqual([{ first_name: 'Ana' }]);
  });
});

describe('every answer step survives a reload', () => {
  it('city: typed search and picked city', async () => {
    const r = open(at('city', { based_city_id: null, city_name: null }));
    await screen.findByTestId('onboarding-city');
    fireEvent.change(screen.getByTestId('poster-city-search'), { target: { value: 'Mad' } });
    fireEvent.click(await screen.findByText('Madrid'));
    await reloadMidFlow(r.backend);
    await screen.findByTestId('onboarding-city');
    expect((screen.getByTestId('poster-city-search') as HTMLInputElement).value).toBe('Mad');
    expect(screen.getByRole('radio', { name: 'Madrid' }).getAttribute('aria-checked')).toBe('true');
  });

  it('lead: the picked option', async () => {
    const r = open(at('lead', { dance_role: null }));
    await screen.findByTestId('onboarding-lead');
    fireEvent.click(screen.getByTestId('poster-lead-follower'));
    await reloadMidFlow(r.backend);
    await screen.findByTestId('onboarding-lead');
    expect(screen.getByTestId('poster-lead-follower').getAttribute('aria-checked')).toBe('true');
  });

  it('styles: the picked chips; a good save clears the draft', async () => {
    const r = open(at('later'));
    await screen.findByTestId('onboarding-styles');
    fireEvent.click((await screen.findAllByTestId('poster-style')).find((b) => b.textContent === 'Zouk') as HTMLElement);
    await reloadMidFlow(r.backend);
    await screen.findByTestId('onboarding-styles');
    await waitFor(() => expect(screen.getAllByTestId('poster-style').find((b) => b.textContent === 'Zouk')?.getAttribute('aria-pressed')).toBe('true'));
    fireEvent.click(go());
    await screen.findByTestId('onboarding-years');
    expect(sessionStorage.getItem(KEY('styles'))).toBeNull();
  });

  it('years: the picked row', async () => {
    const r = open(at('later', { favorite_styles: ['Zouk'] }));
    await screen.findByTestId('onboarding-years');
    fireEvent.click(screen.getAllByTestId('poster-year').find((b) => b.textContent === '3 years ago') as HTMLElement);
    await reloadMidFlow(r.backend);
    await screen.findByTestId('onboarding-years');
    expect(screen.getAllByTestId('poster-year').find((b) => b.getAttribute('aria-checked') === 'true')?.textContent).toBe('3 years ago');
  });

  it('partner: yes and the sheet fields', async () => {
    const r = open(at('later', { favorite_styles: ['Zouk'], dance_started_year: NOW - 3 }));
    await screen.findByTestId('onboarding-partner');
    fireEvent.click(screen.getByTestId('poster-partner-yes'));
    fireEvent.click(go());
    fireEvent.click(screen.getByTestId('partner-pill-Classes'));
    fireEvent.change(screen.getByTestId('partner-details'), { target: { value: 'Saturdays' } });
    await reloadMidFlow(r.backend);
    await screen.findByTestId('onboarding-partner');
    expect(screen.getByTestId('poster-partner-yes').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(go());
    expect(screen.getByTestId('partner-pill-Classes').getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByTestId('partner-details') as HTMLInputElement).value).toBe('Saturdays');
  });
});

describe('roles (step 1)', () => {
  it('a kept draft wins over the late stored-intent read; a failed read still never writes the intent back', async () => {
    intent.fail = true;
    sessionStorage.setItem(KEY('roles'), JSON.stringify({ v: ['dancer', 'teacher'], base: '[]' }));
    open(at('name', { buyer_roles: [] }));
    await screen.findByTestId('onboarding-roles');
    const ticked = ['dancer', 'organiser', 'teacher', 'dj'].filter((x) => screen.getByTestId(`onboarding-role-${x}`).getAttribute('aria-checked') === 'true');
    expect(ticked).toEqual(['dancer', 'teacher']);
    fireEvent.click(go());
    await screen.findByTestId('onboarding-name');
    expect(rpc.fn.mock.calls.some((c) => c[0] === 'set_my_role_intent_v1')).toBe(false);
    expect(sessionStorage.getItem(KEY('roles'))).toBeNull();
  });

  it('a tick is kept across a reload, over a stored intent', async () => {
    intent.roles = ['dj'];
    const r = open(at('name', { buyer_roles: [] }));
    await screen.findByTestId('onboarding-roles');
    fireEvent.click(screen.getByTestId('onboarding-role-teacher'));
    await reloadMidFlow(r.backend);
    await screen.findByTestId('onboarding-roles');
    expect(screen.getByTestId('onboarding-role-teacher').getAttribute('aria-checked')).toBe('true');
  });
});

describe('bio (step 9)', () => {
  const done = (over: Partial<MyDancerEdit> = {}) => {
    const p = makeProfile({ buyer_roles: ['dancer'], favorite_styles: ['Zouk'], dance_started_year: NOW - 3, looking_for_partner: false, avatar_url: 'https://x.test/a.jpg', bio: 'Saved bio', instagram: null, website_url: null, ...over });
    return { ...p, strength: { ...p.strength, missing: [] } };
  };
  it('Skip keeps the typed text and link; Home\u2019s ?step=bio opens with them', async () => {
    const r = open(done(), '/app/welcome?step=bio');
    await screen.findByTestId('onboarding-bio');
    fireEvent.change(screen.getByTestId('onboarding-bio-input'), { target: { value: 'Typed' } });
    fireEvent.change(screen.getByTestId('onboarding-link-input'), { target: { value: 'amara.dance' } });
    expect(kept('bio')).toEqual({ bio: 'Typed', link: 'amara.dance' });
    reload(r.backend, '/app/welcome?step=bio');
    await screen.findByTestId('onboarding-bio');
    expect((screen.getByTestId('onboarding-bio-input') as HTMLTextAreaElement).value).toBe('Typed');
    expect((screen.getByTestId('onboarding-link-input') as HTMLInputElement).value).toBe('amara.dance');
  });

  it('a reload mid-flow with a bio draft and the in-flow mark resumes on the bio step (no ?step=bio)', async () => {
    const r = open(done(), '/app/welcome?step=bio');
    await screen.findByTestId('onboarding-bio');
    fireEvent.change(screen.getByTestId('onboarding-bio-input'), { target: { value: 'Typed' } });
    localStorage.setItem(`poster_in_flow_v1:${FAKE_USER_ID}`, '1');
    await reloadMidFlow(r.backend, '/app/welcome');
    await screen.findByTestId('onboarding-bio');
    expect((screen.getByTestId('onboarding-bio-input') as HTMLTextAreaElement).value).toBe('Typed');
  });

  it('the same reload without the in-flow mark does not open the bio step', async () => {
    const r = open(done(), '/app/welcome?step=bio');
    await screen.findByTestId('onboarding-bio');
    fireEvent.change(screen.getByTestId('onboarding-bio-input'), { target: { value: 'Typed' } });
    reload(r.backend, '/app/welcome');
    await waitFor(() => expect(screen.queryByTestId('onboarding-bio')).toBeNull());
  });

  it('a failed save keeps the draft; a good one clears it', async () => {
    const r = open(done(), '/app/welcome?step=bio');
    await screen.findByTestId('onboarding-bio');
    fireEvent.change(screen.getByTestId('onboarding-bio-input'), { target: { value: 'New' } });
    const restore = offline(r.backend);
    fireEvent.click(screen.getByTestId('onboarding-finish'));
    await screen.findByTestId('onboarding-error');
    expect(kept('bio')?.bio).toBe('New');
    restore();
    fireEvent.click(screen.getByTestId('onboarding-finish'));
    await waitFor(() => expect(saves(r)).toEqual([{ bio: 'New' }]));
    expect(sessionStorage.getItem(KEY('bio'))).toBeNull();
  });
});

describe('"Welcome back" (spec Back-again) shows only after a reload mid-flow', () => {
  const MARK = `poster_in_flow_v1:${FAKE_USER_ID}`;
  const finished = () => {
    const p = makeProfile({ buyer_roles: ['dancer'], favorite_styles: ['Zouk'], dance_started_year: NOW - 3, looking_for_partner: false, avatar_url: 'https://x.test/a.jpg', bio: 'Saved bio' });
    return { ...p, strength: { ...p.strength, missing: [] } };
  };
  it('a mid-flow reload names the question; "Carry on where I was" opens it', async () => {
    const r = open(at('city', { based_city_id: null, city_name: null }));
    await screen.findByTestId('onboarding-city');
    reload(r.backend);
    await screen.findByText('Your answers are saved. You were on question 3 of 9.');
    expect(screen.queryByTestId('onboarding-city')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Carry on where I was' }));
    await screen.findByTestId('onboarding-city');
  });
  it('a first visit (no in-flow mark) opens the question straight away', async () => {
    open(at('city', { based_city_id: null, city_name: null }));
    await screen.findByTestId('onboarding-city');
    expect(screen.queryByTestId('onboarding-back-again')).toBeNull();
  });
  it('Home\u2019s ?step=bio, with the mark: the bio step, no Welcome back', async () => {
    localStorage.setItem(MARK, '1');
    open(finished(), '/app/welcome?step=bio');
    await screen.findByTestId('onboarding-bio');
    expect(screen.queryByTestId('onboarding-back-again')).toBeNull();
  });
  it('back from the photo screen, with the mark: the photo step, no Welcome back', async () => {
    localStorage.setItem(MARK, '1');
    sessionStorage.setItem('da-onboarding-v3-photo', '1');
    open(finished());
    await screen.findByTestId('onboarding-photo');
    expect(screen.queryByTestId('onboarding-back-again')).toBeNull();
  });
  it('a finished profile, with the mark: the finished screen, no Welcome back', async () => {
    localStorage.setItem(MARK, '1');
    open(finished());
    await screen.findByTestId('onboarding-done');
    expect(screen.queryByTestId('onboarding-back-again')).toBeNull();
  });
});

describe('flag OFF = today', () => {
  it('never reads or writes a draft', async () => {
    posterFlag.on = false;
    const touched: string[] = [];
    for (const m of ['getItem', 'setItem', 'removeItem'] as const) {
      const real = Storage.prototype[m];
      vi.spyOn(Storage.prototype, m).mockImplementation(function (this: Storage, ...a: unknown[]) {
        touched.push(String(a[0]));
        return (real as (...x: unknown[]) => unknown).apply(this, a) as never;
      });
    }
    sessionStorage.setItem(KEY('name'), JSON.stringify({ v: { first: 'Draft' }, base: 'null' }));
    touched.length = 0;
    const r = open(at('name', { first_name: null }));
    await screen.findByTestId('onboarding-name');
    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => expect(saves(r).length).toBe(1));
    expect(touched.filter((k) => k.startsWith('da-poster-draft'))).toEqual([]);
  });
});
