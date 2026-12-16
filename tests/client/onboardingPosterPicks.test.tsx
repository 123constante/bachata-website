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
vi.mock('@/modules/dancer-app/screens/onboarding/useLazy', () => ({
  useLazy: () => ({ FAVORITE_STYLE_OPTIONS: ['Bachata Sensual', 'Bachata Moderna', 'Bachata Tradicional', 'Salsa On1', 'Salsa On2', 'Kizomba', 'Zouk'] }),
}));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { copyFor } from '@/modules/dancer-app/api/errors';

const NOW = new Date().getFullYear();
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rpc.fn.mockReset();
  rpc.fn.mockImplementation(async (fn: string) => {
    if (fn === 'my_role_intent_v1') return { data: { roles: ['dancer'], declined: [] }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
  posterFlag.on = true;
});

/** A profile past name/city/lead; the styles/years/partner fields decide where it resumes. */
const at = (over: Partial<MyDancerEdit> = {}): MyDancerEdit => {
  const p = makeProfile({ buyer_roles: ['dancer'], favorite_styles: [], dance_started_year: null, looking_for_partner: null, ...over });
  return { ...p, strength: { ...p.strength, missing: [] } };
};
const open = (profile: MyDancerEdit) => renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile } });
const saves = (r: ReturnType<typeof open>) => r.backend.calls.filter((c) => c.fn === 'saveMyDancerProfile').map((c) => c.args);
const go = () => screen.getByTestId('onboarding-continue') as HTMLButtonElement;
const why = () => screen.getByTestId('onboarding-why').textContent;
const style = (name: string) => screen.getAllByTestId('poster-style').find((b) => b.textContent === name) as HTMLElement;
const yearRow = (label: string) => screen.getAllByTestId('poster-year').find((b) => b.textContent === label) as HTMLElement;
const pill = (label: string) => screen.getByTestId(`partner-pill-${label}`);
const save = () => screen.getByTestId('partner-sheet-continue') as HTMLButtonElement;
const fillSheet = () => {
  fireEvent.click(pill('Classes'));
  fireEvent.click(pill('Either'));
  fireEvent.click(pill('2-5'));
};

describe('styles (step 5)', () => {
  it('pill chips from FAVORITE_STYLE_OPTIONS; disabled Continue gives the reason; saves favorite_styles', async () => {
    const r = open(at());
    await screen.findByTestId('onboarding-styles');
    expect(screen.getByRole('heading').textContent).toBe('Which styles do you dance?');
    expect(screen.getAllByTestId('poster-style').map((b) => b.textContent)).toEqual(['Bachata Sensual', 'Bachata Moderna', 'Bachata Tradicional', 'Salsa On1', 'Salsa On2', 'Kizomba', 'Zouk']);
    expect(go().disabled).toBe(true);
    expect(why()).toBe('Pick at least one style to continue.');
    fireEvent.click(style('Zouk'));
    fireEvent.click(style('Kizomba'));
    fireEvent.click(style('Kizomba'));
    expect(style('Zouk').getAttribute('aria-pressed')).toBe('true');
    expect(why()).toBe('');
    fireEvent.click(go());
    await screen.findByTestId('onboarding-years');
    expect(saves(r)).toEqual([{ favorite_styles: ['Zouk'] }]);
  });

  it.each([
    ['unknown', copyFor('unknown')],
    ['rate_limited', copyFor('rate_limited')],
  ] as const)('save failed (%s): error shown, picks kept; Back then return keeps them', async (code, text) => {
    const r = open(at());
    await screen.findByTestId('onboarding-styles');
    r.backend.failNextWith(code);
    fireEvent.click(style('Salsa On1'));
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(text);
    expect(style('Salsa On1').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await screen.findByTestId('onboarding-lead');
    expect(screen.queryByTestId('onboarding-error')).toBeNull();
    fireEvent.click(screen.getByTestId('poster-lead-leader'));
    fireEvent.click(go());
    await screen.findByTestId('onboarding-styles');
    expect(style('Salsa On1').getAttribute('aria-pressed')).toBe('true');
  });

  it('offline save: the connection error shows and the picks stay', async () => {
    const r = open(at());
    await screen.findByTestId('onboarding-styles');
    const real = r.backend.saveMyDancerProfile.bind(r.backend);
    const spy = vi.spyOn(r.backend, 'saveMyDancerProfile').mockImplementationOnce(async () => {
      throw new TypeError('Failed to fetch');
    });
    fireEvent.click(style('Zouk'));
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).not.toBe('');
    expect(style('Zouk').getAttribute('aria-pressed')).toBe('true');
    spy.mockImplementation(real);
    fireEvent.click(go());
    await screen.findByTestId('onboarding-years');
  });
});

describe('years (step 6)', () => {
  it('rows from yearsDancing; saves dance_started_year only', async () => {
    const r = open(at({ favorite_styles: ['Zouk'] }));
    await screen.findByTestId('onboarding-years');
    const rows = screen.getAllByTestId('poster-year').map((b) => b.textContent);
    expect(rows.slice(0, 3)).toEqual(['Less than a year', '1 year ago', '2 years ago']);
    expect(rows).toHaveLength(NOW - 1950 + 1);
    expect(go().disabled).toBe(true);
    expect(why()).toBe('Pick one to continue.');
    fireEvent.click(yearRow('3 years ago'));
    fireEvent.click(go());
    await screen.findByTestId('onboarding-partner');
    expect(saves(r)).toEqual([{ dance_started_year: NOW - 3 }]);
  });

  it('a stored year starts selected; unchanged sends nothing', async () => {
    const r = open(at({ favorite_styles: ['Zouk'], dance_started_year: NOW - 5, looking_for_partner: null }));
    // Resume lands on partner; Back reaches years with the stored answer.
    await screen.findByTestId('onboarding-partner');
    fireEvent.click(screen.getByTestId('onboarding-back'));
    await screen.findByTestId('onboarding-years');
    expect(yearRow('5 years ago').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(go());
    await screen.findByTestId('onboarding-partner');
    expect(saves(r)).toEqual([]);
  });

  it('save failed: error shown, the picked row kept', async () => {
    const r = open(at({ favorite_styles: ['Zouk'] }));
    await screen.findByTestId('onboarding-years');
    r.backend.failNextWith('invalid_year');
    fireEvent.click(yearRow('1 year ago'));
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(copyFor('invalid_year'));
    expect(yearRow('1 year ago').getAttribute('aria-checked')).toBe('true');
  });
});

describe('partner (step 7) and the sheet', () => {
  const partnerStep = { favorite_styles: ['Zouk'], dance_started_year: NOW - 2 };

  it('Yes only selects; Continue opens the sheet; No saves looking_for_partner:false', async () => {
    const r = open(at(partnerStep));
    await screen.findByTestId('onboarding-partner');
    expect(screen.getByRole('heading').textContent).toBe('Looking for a dance partner?');
    expect(go().disabled).toBe(true);
    fireEvent.click(screen.getByTestId('poster-partner-yes'));
    expect(screen.queryByTestId('partner-sheet')).toBeNull();
    fireEvent.click(go());
    expect(screen.getByTestId('partner-sheet')).toBeTruthy();
    fireEvent.click(screen.getByTestId('partner-sheet-close'));
    fireEvent.click(screen.getByTestId('poster-partner-no'));
    fireEvent.click(go());
    await screen.findByTestId('onboarding-photo');
    expect(saves(r)).toEqual([{ looking_for_partner: false }]);
  });

  it('No: save failed keeps the answer and shows the error', async () => {
    const r = open(at(partnerStep));
    await screen.findByTestId('onboarding-partner');
    r.backend.failNextWith('rate_limited');
    fireEvent.click(screen.getByTestId('poster-partner-no'));
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(copyFor('rate_limited'));
    expect(screen.getByTestId('poster-partner-no').getAttribute('aria-checked')).toBe('true');
  });

  it('sheet: Save disabled with the reason until kind, role and years; Close saves nothing and keeps the draft', async () => {
    const r = open(at(partnerStep));
    await screen.findByTestId('onboarding-partner');
    fireEvent.click(screen.getByTestId('poster-partner-yes'));
    fireEvent.click(go());
    expect(save().disabled).toBe(true);
    expect(screen.getByTestId('partner-sheet-why').textContent).toBe('Pick a kind, their role and years dancing to save.');
    fireEvent.click(pill('Classes'));
    fireEvent.click(pill('Either'));
    expect(save().disabled).toBe(true);
    fireEvent.change(screen.getByTestId('partner-details'), { target: { value: 'Hi' } });
    expect((screen.getByTestId('partner-details') as HTMLInputElement).maxLength).toBe(300);
    fireEvent.click(screen.getByTestId('partner-sheet-close'));
    expect(screen.queryByTestId('partner-sheet')).toBeNull();
    expect(saves(r)).toEqual([]);
    fireEvent.click(go());
    expect(pill('Classes').getAttribute('aria-pressed')).toBe('true');
    expect(pill('Either').getAttribute('aria-checked')).toBe('true');
    expect((screen.getByTestId('partner-details') as HTMLInputElement).value).toBe('Hi');
    fireEvent.click(pill('2-5'));
    expect(save().disabled).toBe(false);
    expect(screen.getByTestId('partner-sheet-why').textContent).toBe('');
  });

  it('sheet Save sends partnerDelta and moves on', async () => {
    const r = open(at(partnerStep));
    await screen.findByTestId('onboarding-partner');
    fireEvent.click(screen.getByTestId('poster-partner-yes'));
    fireEvent.click(go());
    fillSheet();
    fireEvent.change(screen.getByTestId('partner-details'), { target: { value: '  Sundays  ' } });
    fireEvent.click(save());
    await screen.findByTestId('onboarding-photo');
    expect(saves(r)).toEqual([
      { looking_for_partner: true, partner_search_role: 'Lead and Follow', partner_years_min: 2, partner_years_max: 5, partner_practice_goals: ['Practice'], partner_details: 'Sundays' },
    ]);
  });

  it('sheet Save failed: error on the partner screen, draft kept; Continue reopens the sheet filled in', async () => {
    const r = open(at(partnerStep));
    await screen.findByTestId('onboarding-partner');
    r.backend.failNextWith('unknown');
    fireEvent.click(screen.getByTestId('poster-partner-yes'));
    fireEvent.click(go());
    fillSheet();
    fireEvent.click(save());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(copyFor('unknown'));
    expect(screen.queryByTestId('partner-sheet')).toBeNull();
    fireEvent.click(go());
    expect(pill('Classes').getAttribute('aria-pressed')).toBe('true');
    expect(pill('2-5').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(save());
    await screen.findByTestId('onboarding-photo');
    expect(saves(r)).toHaveLength(2);
  });
});

describe('flag OFF', () => {
  it('today\u2019s years card: no poster frame or rows; unchanged flow', async () => {
    posterFlag.on = false;
    open(at({ favorite_styles: ['Zouk'] }));
    await screen.findByTestId('onboarding-years');
    await waitFor(() => expect(screen.queryByTestId('poster-frame')).toBeNull());
    expect(screen.queryAllByTestId('poster-year')).toHaveLength(0);
    expect(screen.queryAllByTestId('poster-style')).toHaveLength(0);
  });

  it('today\u2019s partner card: Yes opens today\u2019s sheet at once, not the poster sheet', async () => {
    posterFlag.on = false;
    open(at({ favorite_styles: ['Zouk'], dance_started_year: NOW - 2 }));
    await screen.findByTestId('onboarding-partner');
    expect(screen.queryByTestId('poster-partner-yes')).toBeNull();
    expect(screen.queryByTestId('partner-sheet-close')).toBeNull();
  });
});
