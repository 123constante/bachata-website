// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PosterPartnerSheet } from '@/modules/dancer-app/screens/onboarding/PosterSteps';
import type { PartnerDraftV3 } from '@/modules/dancer-app/screens/onboarding/modelV3';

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
import { FAKE_USER_ID, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

const NOW = new Date().getFullYear();
/** The server's list after the four, its stored answers, and what the next save does instead of working. */
let missing: string[] = [];
let values: Record<string, unknown> = {};
let fail: (() => Promise<unknown>) | null = null;
const ALL = { languages: ['English'], dance_styles: ['Zouk'], bio: 'x', instagram: 'x', surname: 'x', phone: 'x', display_name: 'x', favorite_songs: ['x'], achievements: ['x'], facebook: 'x', website_url: 'x' };
const NOT_SAVED = 'We could not save that. Check your connection and try again.';
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rpc.fn.mockReset();
  missing = [];
  values = {};
  fail = null;
  rpc.fn.mockImplementation(async (fn: string) => {
    if (fn === 'my_role_intent_v1') return { data: { roles: ['dancer'], declined: [] }, error: null };
    if (fn === 'my_profile_finish_save_v2' && fail) {
      const f = fail;
      fail = null;
      return f();
    }
    if (fn === 'my_profile_finish_save_v2') return { data: { missing: [], values: ALL }, error: null };
    if (fn === 'my_profile_missing_v2') return { data: { missing, values }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
  posterFlag.on = true;
});

/** The four are answered, so the join is on the questions after them. */
const at = (over: Partial<MyDancerEdit> = {}): MyDancerEdit => {
  const p = makeProfile({ buyer_roles: ['dancer'], avatar_url: 'https://x.test/a.jpg', favorite_styles: [], dance_started_year: null, looking_for_partner: null, ...over });
  return { ...p, strength: { ...p.strength, missing: [] } };
};
/** Right after sign-up: a new account, mid-join. */
const join = () => {
  localStorage.setItem(`poster_in_flow_v1:${FAKE_USER_ID}`, '1');
  return renderInShell({ path: '/app/welcome', auth: { id: FAKE_USER_ID, created_at: new Date().toISOString() }, backend: { shape: 'emptyStub', profile: at() } });
};
const open = (profile: MyDancerEdit) => renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile } });
/** What the questions after the four sent. */
const saves = () => rpc.fn.mock.calls.filter((c) => c[0] === 'my_profile_finish_save_v2').map((c) => c[1].p_payload);
/** The cream questions' one drawn line for a save that did not land. */
const NOT_SAVED_CREAM = 'Something went wrong. Check your connection and try again.';
const go = () => screen.getByTestId('onboarding-continue') as HTMLButtonElement;
const why = () => screen.getByTestId('onboarding-why').textContent;
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
const style = (name: string) => screen.getAllByRole('button').find((b) => b.classList.contains('chip') && b.textContent!.replace(/^\u2713\u00a0/, '') === name) as HTMLElement;
const nextExtra = (name = 'Next') => fireEvent.click(screen.getByRole('button', { name }));
const yearRow = (label: string) => screen.getAllByTestId('poster-year').find((b) => b.getAttribute('aria-label') === label) as HTMLElement;
const pill = (label: string) => screen.getByTestId(`partner-pill-${label}`);
const save = () => screen.getByTestId('partner-sheet-continue') as HTMLButtonElement;
const finished = () => screen.findByTestId('youre-in');

describe('styles (can be skipped, after the musts)', () => {
  const skipLanguages = async () => {
    await screen.findByText('Which languages do you speak?');
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  };
  const styles = async (over: Record<string, unknown> = {}) => {
    values = { ...ALL, dance_styles: [], ...over };
    join();
    await finished();
    fireEvent.click(screen.getByRole('button', { name: 'Add more' }));
    if (over.languages) await skipLanguages();
    await screen.findByText('Which styles do you dance?');
  };
  /** "You're in" came before them, so after the last one the page is left. */
  const left = () => waitFor(() => { expect(screen.queryByText('Which styles do you dance?')).toBeNull(); expect(screen.queryByTestId('youre-in')).toBeNull(); });
  it('every dance, not the class skills; saves only the picked styles', async () => {
    await styles();
    expect(style('Dominican bachata (Traditional)')).toBeTruthy();
    expect(style('Footwork')).toBeUndefined();
    fireEvent.click(style('Zouk'));
    fireEvent.click(style('Kizomba'));
    fireEvent.click(style('Kizomba'));
    expect(style('Zouk').getAttribute('aria-pressed')).toBe('true');
    expect(style('Kizomba').getAttribute('aria-pressed')).toBe('false');
    nextExtra();
    await left();
    expect(saves()).toEqual([{ dance_styles: ['Zouk'] }]);
  });

  it('nothing picked: Next is off and Skip leaves, never an empty save', async () => {
    await styles();
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true);
    nextExtra();
    expect(screen.getByText('Which styles do you dance?')).toBeTruthy();
    nextExtra('Skip');
    await left();
    expect(saves()).toEqual([]);
  });

  it.each([
    ['unknown', async () => ({ data: null, error: { message: 'boom' } })],
    ['rate_limited', async () => ({ data: null, error: { message: 'rate_limited' } })],
    ['offline', async () => { throw new TypeError('Failed to fetch'); }],
  ] as const)('save failed (%s): error shown, picks kept; Back then return keeps them; then it saves', async (_code, answer) => {
    await styles({ languages: [] });
    fail = answer;
    fireEvent.click(style('Zouk'));
    nextExtra();
    expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong. Check your connection and try again.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(style('Zouk').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Back$/ }));
    await skipLanguages();
    await screen.findByText('Which styles do you dance?');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(style('Zouk').getAttribute('aria-pressed')).toBe('true');
    nextExtra();
    await left();
    expect(saves().at(-1)).toEqual({ dance_styles: ['Zouk'] });
  });
});

describe('years (question 5 or later)', () => {
  const years = async () => {
    missing = ['start_year'];
    values = ALL;
    join();
    await screen.findAllByTestId('poster-year');
  };
  it('rows from yearsDancing after "I don\u2019t dance yet"; saves dance_started_year only', async () => {
    await years();
    const rows = screen.getAllByTestId('poster-year').map((b) => b.textContent);
    expect(rows.slice(0, 3)).toEqual(['Less than a year', '1 year ago', '2 years ago']);
    // P777: eleven rows; earlier years come from one list.
    expect(rows).toHaveLength(11);
    expect(screen.getByTestId('poster-year-earlier').querySelectorAll('option')).toHaveLength(NOW - 1950 + 1 - 11 + 1);
    expect(go().disabled).toBe(true);
    expect(why()).toBe('Pick one to continue.');
    fireEvent.click(yearRow('3 years ago'));
    fireEvent.click(go());
    await finished();
    expect(saves()).toEqual([{ dance_started_year: NOW - 3 }]);
  });

  it('"I don\u2019t dance yet" is an answer', async () => {
    await years();
    fireEvent.click(screen.getByTestId('poster-year-none'));
    fireEvent.click(go());
    await finished();
    expect(saves()).toEqual([{ not_dancing_yet: true }]);
  });

  it('a year the server already has is not asked and nothing is sent', async () => {
    values = ALL;
    join();
    await finished();
    expect(saves()).toEqual([]);
  });

  it('save failed: error shown, the picked row kept', async () => {
    await years();
    fail = async () => ({ data: null, error: { message: 'invalid_year' } });
    fireEvent.click(yearRow('1 year ago'));
    fireEvent.click(go());
    expect((await screen.findByTestId('onboarding-error')).textContent).toBe(NOT_SAVED_CREAM);
    expect(yearRow('1 year ago').getAttribute('aria-checked')).toBe('true');
  });
});

describe('partner (the last must)', () => {
  const partner = async () => {
    missing = ['partner'];
    values = ALL;
    join();
    await screen.findByTestId('poster-partner-yes');
  };

  it('yes opens "Your ideal partner", nothing there is required, and saves yes', async () => {
    await partner();
    expect(screen.getByRole('heading').textContent).toBe('Looking for a dance partner?');
    expect(go().disabled).toBe(true);
    fireEvent.click(screen.getByTestId('poster-partner-yes'));
    fireEvent.click(go());
    await screen.findByTestId('partner-details');
    expect(saves()).toEqual([]);
    next();
    await finished();
    expect(saves()).toEqual([{ looking_for_partner: true, partner_practice_goals: [], partner_search_role: null, partner_years_min: null, partner_years_max: null }]);
  });

  it('no saves only looking_for_partner and opens no second form', async () => {
    await partner();
    fireEvent.click(screen.getByTestId('poster-partner-no'));
    fireEvent.click(go());
    await finished();
    expect(screen.queryByTestId('partner-details')).toBeNull();
    expect(saves()).toEqual([{ looking_for_partner: false }]);
  });

  it.each(['yes', 'no'])('%s: save failed keeps the answer and shows the error', async (answer) => {
    await partner();
    fail = async () => ({ data: null, error: { message: 'rate_limited' } });
    fireEvent.click(screen.getByTestId(`poster-partner-${answer}`));
    fireEvent.click(go());
    if (answer === 'yes') {
      fireEvent.change(await screen.findByTestId('partner-details'), { target: { value: 'Tuesdays' } });
      next();
    }
    expect((await screen.findByRole('alert')).textContent).toBe(NOT_SAVED_CREAM);
    if (answer === 'yes') {
      expect((screen.getByTestId('partner-details') as HTMLInputElement).value).toBe('Tuesdays');
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    }
    expect((await screen.findByTestId(`poster-partner-${answer}`)).getAttribute('aria-checked')).toBe('true');
  });
});

/** The sheet itself is still what the teacher way in opens. */
describe('PosterPartnerSheet', () => {
  const Sheet = ({ onSave }: { onSave: () => void }) => {
    const [draft, setDraft] = useState<PartnerDraftV3>({ answer: 'yes', kinds: [], role: null, years: null, details: '' });
    return <PosterPartnerSheet draft={draft} onChange={setDraft} onClose={() => {}} onSave={onSave} />;
  };

  it('Save is disabled with the reason until kind, role and years', () => {
    const onSave = vi.fn();
    render(<Sheet onSave={onSave} />);
    expect(save().disabled).toBe(true);
    expect(screen.getByTestId('partner-sheet-why').textContent).toBe('Pick a kind, their role and years dancing to save.');
    fireEvent.click(pill('Classes'));
    fireEvent.click(pill('Either'));
    expect(save().disabled).toBe(true);
    expect((screen.getByTestId('partner-details') as HTMLInputElement).maxLength).toBe(300);
    fireEvent.click(pill('2-5'));
    expect(screen.getByTestId('partner-sheet-why').textContent).toBe('');
    fireEvent.click(save());
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe('flag OFF', () => {
  it('today\u2019s years card: no poster frame or rows; unchanged flow', async () => {
    posterFlag.on = false;
    open(at({ avatar_url: null, favorite_styles: ['Zouk'] }));
    await screen.findByTestId('onboarding-years');
    await waitFor(() => expect(screen.queryByTestId('poster-frame')).toBeNull());
    expect(screen.queryAllByTestId('poster-year')).toHaveLength(0);
    expect(screen.queryAllByTestId('poster-style')).toHaveLength(0);
  });

  it('today\u2019s partner card: Yes opens today\u2019s sheet at once, not the poster sheet', async () => {
    posterFlag.on = false;
    open(at({ avatar_url: null, favorite_styles: ['Zouk'], dance_started_year: NOW - 2 }));
    await screen.findByTestId('onboarding-partner');
    expect(screen.queryByTestId('poster-partner-yes')).toBeNull();
    expect(screen.queryByTestId('partner-sheet-close')).toBeNull();
  });
});
