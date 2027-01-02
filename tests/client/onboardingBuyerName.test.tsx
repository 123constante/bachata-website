// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
const rpc = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc.fn(...a) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { FAKE_USER_ID, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { copyFor } from '@/modules/dancer-app/api/errors';
import { readPosterDraft, writePosterDraft } from '@/modules/dancer-app/screens/onboarding/posterDraft';

/** get_my_buyer_name_v1's answer for the next screen: a value, or an error / a throw. */
type Answer = { data: unknown; error: { message: string } | null } | 'throw' | Promise<{ data: unknown; error: null }>;
let answer: Answer = { data: 'Maria', error: null };
const reads = () => rpc.fn.mock.calls.filter((c) => c[0] === 'get_my_buyer_name_v1');

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rpc.fn.mockReset();
  answer = { data: 'Maria', error: null };
  rpc.fn.mockImplementation(async (fn: string, args?: unknown) => {
    if (fn === 'get_my_buyer_name_v1') {
      expect(args).toBeUndefined();
      if (answer === 'throw') throw new TypeError('Failed to fetch');
      return answer;
    }
    if (fn === 'search_cities_any_v1') return { data: [], error: null };
    if (fn === 'my_role_intent_v1') return { data: { roles: ['dancer'], declined: [] }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
});

/** A profile resuming on the name step (the server's strength.missing drives it). */
const atName = (over: Partial<MyDancerEdit> = {}): MyDancerEdit => {
  const p = makeProfile({ buyer_roles: ['dancer'], first_name: null, ...over });
  return { ...p, strength: { ...p.strength, missing: ['first_name', 'city', 'role'] } };
};
const open = (profile: MyDancerEdit) => renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile } });
const saves = (r: ReturnType<typeof open>) => r.backend.calls.filter((c) => c.fn === 'saveMyDancerProfile').map((c) => c.args);
const box = () => screen.getByLabelText('First name') as HTMLInputElement;
const go = () => screen.getByTestId('onboarding-continue') as HTMLButtonElement;
const title = () => screen.getByRole('heading').textContent;
const line = () => screen.getByRole('heading').nextElementSibling?.textContent;
const TODAY = 'What do we call you?';
/** The cream step keeps its one heading; where the name came from is said under the box. */
const ASK = 'Is this your name? It is from your payment. Change it if it is wrong.';
const asks = () => screen.queryByText(ASK) !== null;
const flush = () => act(async () => {
  await new Promise((r) => setTimeout(r, 0));
});

describe('name step: Stripe buyer name pre-fill', () => {
  it('pre-fills the box, asks "Is this your name?", and one tap saves it', async () => {
    const r = open(atName());
    await screen.findByTestId('onboarding-name');
    await waitFor(() => expect(box().value).toBe('Maria'));
    expect(asks()).toBe(true);
    expect(reads()).toHaveLength(1);
    expect(saves(r)).toEqual([]);
    expect(readPosterDraft(FAKE_USER_ID, 'name', null)).toBeNull();
    expect(go().disabled).toBe(false);
    fireEvent.click(go());
    await screen.findByTestId('onboarding-city');
    expect(saves(r)).toEqual([{ first_name: 'Maria' }]);
  });

  it('an edited pre-fill saves the edit; the line stays while editing', async () => {
    const r = open(atName());
    await waitFor(() => expect(box().value).toBe('Maria'));
    fireEvent.change(box(), { target: { value: 'Mar' } });
    expect(asks()).toBe(true);
    fireEvent.change(box(), { target: { value: 'Mariana' } });
    fireEvent.click(go());
    await screen.findByTestId('onboarding-city');
    expect(saves(r)).toEqual([{ first_name: 'Mariana' }]);
  });

  it('text typed before the answer arrives is kept; the title is today\u2019s', async () => {
    let release: (v: { data: unknown; error: null }) => void = () => {};
    answer = new Promise((res) => (release = res));
    open(atName());
    await screen.findByTestId('onboarding-name');
    expect(box().value).toBe('');
    expect(box().disabled).toBe(false);
    fireEvent.change(box(), { target: { value: 'Ana' } });
    await act(async () => release({ data: 'Maria', error: null }));
    await flush();
    expect(box().value).toBe('Ana');
    expect(title()).toBe(TODAY);
    expect(asks()).toBe(false);
  });

  it('typed then cleared before the answer: the box stays empty', async () => {
    let release: (v: { data: unknown; error: null }) => void = () => {};
    answer = new Promise((res) => (release = res));
    open(atName());
    await screen.findByTestId('onboarding-name');
    fireEvent.change(box(), { target: { value: 'A' } });
    fireEvent.change(box(), { target: { value: '' } });
    await act(async () => release({ data: 'Maria', error: null }));
    await flush();
    expect(box().value).toBe('');
    expect(title()).toBe(TODAY);
    expect(asks()).toBe(false);
    expect(go().disabled).toBe(true);
  });

  it('a kept draft wins and the name is not read', async () => {
    writePosterDraft(FAKE_USER_ID, 'name', { first: 'Ana' }, null);
    open(atName());
    await screen.findByTestId('onboarding-name');
    await flush();
    expect(box().value).toBe('Ana');
    expect(title()).toBe(TODAY);
    expect(asks()).toBe(false);
    expect(reads()).toHaveLength(0);
  });

  it('a stored first_name means no read', async () => {
    const r = open(atName({ first_name: 'Ana' }));
    await screen.findByTestId('onboarding-name');
    await flush();
    expect(box().value).toBe('Ana');
    expect(title()).toBe(TODAY);
    expect(asks()).toBe(false);
    expect(reads()).toHaveLength(0);
    expect(saves(r)).toEqual([]);
  });

  it.each<[string, Answer]>([
    ['null', { data: null, error: null }],
    ['an error', { data: null, error: { message: 'function get_my_buyer_name_v1() does not exist' } }],
    ['a throw', 'throw'],
    ['an empty string', { data: '   ', error: null }],
    ['a non-string', { data: { first: 'Maria' }, error: null }],
  ])('%s = today\u2019s screen', async (_label, a) => {
    answer = a;
    open(atName());
    await screen.findByTestId('onboarding-name');
    await waitFor(() => expect(reads()).toHaveLength(1));
    await flush();
    expect(box().value).toBe('');
    expect(title()).toBe(TODAY);
    expect(asks()).toBe(false);
    expect(line()).toBe('Your first name is enough, at least 3 letters.');
    expect(go().disabled).toBe(true);
  });

  it('a failed save keeps the pre-filled text', async () => {
    const r = open(atName());
    await waitFor(() => expect(box().value).toBe('Maria'));
    r.backend.failNextWith('rate_limited');
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(copyFor('rate_limited'));
    expect(box().value).toBe('Maria');
    expect(asks()).toBe(true);
    fireEvent.click(go());
    await screen.findByTestId('onboarding-city');
    expect(saves(r)).toEqual([{ first_name: 'Maria' }, { first_name: 'Maria' }]);
  });
});
