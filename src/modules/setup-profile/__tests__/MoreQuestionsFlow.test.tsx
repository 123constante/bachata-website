// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
const countries = vi.hoisted(() => vi.fn());
const track = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/constants/countries', () => ({ loadCountries: countries }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: track }));
const account = vi.hoisted(() => ({ created_at: '' }));
const me = vi.hoisted(() => ({ value: {} as { data?: unknown; isPending?: boolean } }));
const languages = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', created_at: account.created_at } }) }));
vi.mock('@/hooks/useMyDancerSummary', () => ({ useMyDancerSummary: () => me.value }));
vi.mock('@/modules/raffle-win/profile/LanguagesStep', () => ({ loadLanguageNames: languages }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: { ...real.flags, dancerSignupPoster: true } };
});

import { ladderRows } from '@/lib/yearsDancing';
import { LANGUAGES } from '@/modules/dancer-app/screens/edit/languages';
import { creamRules } from '@/modules/dancer-app/screens/cream/CreamPage';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import { MoreQuestionsFlow } from '../MoreQuestionsFlow';
import { YoureIn } from '../YoureIn';
import { payloadFor } from '../moreQuestionData';
import { PHONE_TAKEN, readProfileFinish, type ExtraKey, type MoreKey, type MustKey } from '../profileFinishApi';
import { EXTRA_TITLE, orderedQuestions } from '../questionOrder';
import { readSkipped } from '../skippedQuestions';
import { clearPersonScopedStorage } from '@/lib/personScopedStorage';

const reply = (over: Record<string, unknown> = {}) => ({ data: { profile_id: 'p1', missing: [], finished: true, values: {}, not_saved: [], ...over }, error: null });
const saves = () => rpc.mock.calls.filter((c) => c[0] === 'my_profile_finish_save_v2').map((c) => c[1].p_payload);
const MUSTS: MustKey[] = ['start_year', 'partner', 'whatsapp'];
const EXTRAS: ExtraKey[] = ['languages', 'styles', 'bio', 'instagram', 'surname', 'phone', 'display', 'songs', 'achievements', 'facebook', 'website'];

const mount = (missing: MustKey[] = MUSTS, extras: ExtraKey[] = [], before = 4, url = '/app/welcome?ask=1', client = new QueryClient()) => {
  const onDone = vi.fn();
  const onLeave = vi.fn();
  render(
    <MemoryRouter initialEntries={[url]}>
      <QueryClientProvider client={client}>
        <MoreQuestionsFlow missing={missing} extras={extras} before={before} onDone={onDone} onLeave={onLeave} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return { onDone, onLeave };
};
/** A row is a button, or a radio on the sign-up's own years and partner screens. */
const row = (name: string) => screen.queryByRole('radio', { name }) ?? screen.getByRole('button', { name });
const button = (name: string) => (name === 'Back' ? screen.getByRole('button', { name: /Back$/ }) : row(name));
/** Found again at the tap: a list that loads in between draws the buttons anew. */
const tap = async (name: string) => { await waitFor(() => button(name)); fireEvent.click(button(name)); };
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const THIS_YEAR = ladderRows()[0].label;
const YES = 'Yes, I am';
const NO = 'No, just social dancing';
const off = (name = 'Continue') => screen.getByRole('button', { name }).matches(':disabled');

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  track.mockReset();
  account.created_at = new Date().toISOString();
  me.value = { data: { id: 'p1', firstName: 'Sam', cityName: 'London', danceRole: 'Follower', avatarUrl: null, nationalityCode: 'GB' } };
  languages.mockReset().mockResolvedValue(['English', 'Zulu']);
  rpc.mockReset().mockResolvedValue(reply());
  countries.mockReset().mockResolvedValue([{ code: 'AF', name: 'Afghanistan' }, { code: 'GB', name: 'United Kingdom' }]);
});
afterEach(cleanup);

/** Taps "Skip" on every optional question left. */
const skipAll = async () => {
  await waitFor(() => screen.getByRole('button', { name: 'Skip' }));
  for (let i = 0; i < 15 && screen.queryByRole('button', { name: 'Skip' }); i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await act(() => new Promise((done) => setTimeout(done, 20)));
  }
};

describe('a remembered Going tap', () => {
  it('is sent after the last must, before the optional questions', async () => {
    localStorage.setItem('going_intent_v1', JSON.stringify({ eventId: null, occurrenceId: 'o1', at: Date.now(), userId: 'u1', profile: 'unfinished' }));
    const { onDone } = mount(['start_year'], ['bio'], 0);
    await tap(THIS_YEAR);
    expect(rpc.mock.calls.filter((c) => c[0] === 'set_my_going_v1')).toEqual([]);
    await tap('Continue');
    await waitFor(() => expect(localStorage.getItem('going_intent_v1')).toBeNull());
    expect(rpc.mock.calls.filter((c) => c[0] === 'set_my_going_v1')).toEqual([['set_my_going_v1', { p_occurrence_id: 'o1', p_going: true }]]);
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('must-answer questions', () => {
  it('asked in order, each saved on its own, never a Skip', async () => {
    const { onDone } = mount();
    expect(await screen.findByText('5 of 7')).toBeTruthy();
    expect(screen.queryByText(/dance yet|dancing yet/i)).toBeNull();
    await tap(THIS_YEAR);
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    await tap('Continue');
    await tap(NO);
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    await tap('Continue');
    expect(await screen.findByText('7 of 7')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    type('What is your WhatsApp?', ' +44 7700 900123 ');
    await tap('Continue');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(saves()).toEqual([{ dance_started_year: new Date().getFullYear() }, { looking_for_partner: false }, { whatsapp: '+44 7700 900123', show_whatsapp_publicly: true }]);
  });

  it('a year row saves a number, and only what is missing is asked', async () => {
    mount(['start_year'], [], 0);
    expect(await screen.findByText('1 of 1')).toBeTruthy();
    await tap(THIS_YEAR);
    await tap('Continue');
    await waitFor(() => expect(saves()).toEqual([{ dance_started_year: new Date().getFullYear() }]));
  });

  it('nothing is pre-filled and Continue is off with a reason', async () => {
    mount();
    expect(off()).toBe(true);
    expect(screen.getByText('Pick one to continue.')).toBeTruthy();
  });

  it('partner Yes opens "Your ideal partner", nothing there is required; "5+ years" sends an empty "to" year with the "from" year', async () => {
    mount(['partner']);
    expect(off()).toBe(true);
    await tap(YES);
    await tap('Continue');
    expect(saves()).toEqual([]);
    expect(await screen.findByText('Your ideal partner')).toBeTruthy();
    expect(off()).toBe(false);
    for (const b of ['Classes', 'Either', '5+ years', 'Continue']) await tap(b);
    await waitFor(() => expect(saves()).toEqual([{ looking_for_partner: true, partner_practice_goals: ['Practice'], partner_search_role: 'Lead and Follow', partner_years_min: 5, partner_years_max: null }]));
  });

  describe('the line to possible partners', () => {
    const LINE = 'I practise on Tuesdays';
    const toLine = async () => {
      await tap(YES);
      await tap('Continue');
      fireEvent.change(await screen.findByTestId('partner-details'), { target: { value: LINE } });
    };
    const line = () => (screen.getByTestId('partner-details') as HTMLInputElement).value;
    /** As the live database: the finish save refuses the key. */
    const live = (fail: () => boolean = () => false) => rpc.mockImplementation(async (fn: string, a?: { p_payload: Record<string, unknown> }) => {
      if (fn === 'my_profile_finish_save_v2' && 'partner_details' in a!.p_payload) return { data: null, error: { message: 'unknown_key' } };
      if (fn === 'save_my_dancer_profile_v2' && fail()) return { data: null, error: { message: 'offline' } };
      return reply();
    });

    it('is saved by the profile save, never sent to the finish save that refuses it', async () => {
      live();
      const { onDone } = mount(['partner']);
      await toLine();
      await tap('Continue');
      await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
      expect(rpc).toHaveBeenCalledWith('save_my_dancer_profile_v2', { p_payload: { partner_details: LINE } });
      expect(saves()).toHaveLength(1);
      expect(saves()[0]).not.toHaveProperty('partner_details');
    });

    it('its failed save keeps the typed line and Continue tries again', async () => {
      let down = true;
      live(() => down);
      const { onDone } = mount(['partner']);
      await toLine();
      await tap('Continue');
      expect(await screen.findByText(/could not save/)).toBeTruthy();
      expect(line()).toBe(LINE);
      expect(onDone).not.toHaveBeenCalled();
      down = false;
      await tap('Continue');
      await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    });

    it('taken off again after it was saved: cleared', async () => {
      live();
      mount(['partner'], ['bio']);
      await toLine();
      await tap('Continue');
      await screen.findByText('Extra 1 of 1');
      await tap('Back');
      await waitFor(() => expect(line()).toBe(LINE));
      fireEvent.change(screen.getByTestId('partner-details'), { target: { value: '' } });
      await tap('Continue');
      await waitFor(() => expect(rpc).toHaveBeenCalledWith('save_my_dancer_profile_v2', { p_payload: { partner_details: null } }));
    });

    it('phone Back goes to the yes or no, then one question back; a reload keeps the line', async () => {
      const { onLeave } = mount(['start_year', 'partner']);
      await tap(THIS_YEAR);
      await tap('Continue');
      await toLine();
      const phoneBack = () => act(async () => { window.history.back(); await new Promise((d) => setTimeout(d, 50)); });
      await phoneBack();
      expect(screen.getByTestId('poster-partner-yes').getAttribute('aria-checked')).toBe('true');
      await tap('Continue');
      expect(line()).toBe(LINE);
      await phoneBack();
      await phoneBack();
      expect(screen.getByText('How long have you danced?')).toBeTruthy();
      expect(onLeave).not.toHaveBeenCalled();
      cleanup();
      mount(['partner']);
      await tap('Continue');
      expect(line()).toBe(LINE);
    });
  });

  it('"5+" over an older stored range: the old range is replaced first, not a dead end', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'invalid_partner_years_range' } });
    const { onDone } = mount(['partner']);
    for (const b of [YES, 'Continue', 'Classes', 'Leader', '5+ years', 'Continue']) await tap(b);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(rpc.mock.calls.map((c) => c[0])).toEqual(['my_profile_finish_save_v2', 'save_my_dancer_profile_v2', 'my_profile_finish_save_v2']);
    expect(rpc.mock.calls[1][1]).toEqual({ p_payload: { partner_years_min: 5, partner_years_max: null } });
  });

  it('the server still calls the answer missing: says so and stays, never finished', async () => {
    rpc.mockResolvedValue(reply({ missing: ['partner'] }));
    const { onDone } = mount(['partner']);
    await tap(NO);
    await tap('Continue');
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('a must the server adds on the way is asked before the end', async () => {
    rpc.mockResolvedValueOnce(reply({ missing: ['whatsapp'] }));
    const { onDone } = mount(['partner'], [], 0);
    await tap(NO);
    await tap('Continue');
    expect(await screen.findByText('What is your WhatsApp?')).toBeTruthy();
    expect(screen.getByText('2 of 2')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('WhatsApp no longer applies to the account: carries on, never a dead end', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'whatsapp_not_allowed' } });
    const { onDone } = mount(['whatsapp']);
    type('What is your WhatsApp?', '07700 900123');
    await tap('Continue');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('Back on the first question leaves unfinished, without a save', async () => {
    const { onLeave } = mount();
    await tap('Back');
    await waitFor(() => expect(onLeave).toHaveBeenCalledWith(false));
    expect(saves()).toEqual([]);
  });

  it('a list that did not load says so and can be tried again', async () => {
    countries.mockRejectedValueOnce(new Error('chunk'));
    mount(['nationality']);
    await tap('Try again');
    expect(await screen.findByRole('button', { name: 'United Kingdom' })).toBeTruthy();
  });
});

describe('saving', () => {
  it.each([
    ['refused', () => rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } })],
    ['no signal', () => rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'))],
  ])('a failed save (%s) keeps the answer, says so, and the retry works', async (_n, fail) => {
    mount([], ['bio', 'surname']);
    type('Say a little about you', 'Hello');
    fail();
    await tap('Next');
    expect((await screen.findByRole('alert')).textContent).toContain('Check your connection');
    expect((screen.getByLabelText('Say a little about you') as HTMLTextAreaElement).value).toBe('Hello');
    expect(off('Skip')).toBe(false);
    await tap('Try again');
    expect(await screen.findByText('What is your surname?')).toBeTruthy();
  });

  it('two taps send one save; Back shows the saved pick; an unchanged answer is not sent again', async () => {
    mount();
    await tap(THIS_YEAR);
    const go = screen.getByRole('button', { name: 'Continue' });
    act(() => { go.click(); go.click(); });
    await screen.findByText('6 of 7');
    expect(saves()).toHaveLength(1);
    await tap('Back');
    await screen.findByText('5 of 7');
    expect((await screen.findByRole('radio', { name: THIS_YEAR })).getAttribute('aria-checked')).toBe('true');
    await tap('Continue');
    await screen.findByText('6 of 7');
    expect(saves()).toHaveLength(1);
  });

  it('a song typed but not added is still there after Back and return', async () => {
    mount([], ['bio', 'songs']);
    await tap('Skip');
    type('Your favourite songs?', 'Half');
    await tap('Back');
    await screen.findByLabelText('Say a little about you');
    await tap('Skip');
    expect(((await screen.findByLabelText('Your favourite songs?')) as HTMLInputElement).value).toBe('Half');
  });

  it('a half-typed song is added by Continue, after the ones already added', async () => {
    const { onDone } = mount([], ['songs']);
    type('Your favourite songs?', 'One');
    await tap('+ Add');
    type('Your favourite songs?', 'Two');
    await tap('Next');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(saves()).toEqual([{ favorite_songs: ['One', 'Two'] }]);
  });

  it('a phone number another account holds: said, kept on screen, and Skip still leaves', async () => {
    rpc.mockResolvedValue(reply({ not_saved: ['phone'] }));
    const { onDone } = mount([], ['phone']);
    type('What is your phone number?', '07700 900123');
    await tap('Next');
    expect((await screen.findByRole('alert')).textContent).toBe(PHONE_TAKEN);
    await tap('Skip');
    expect(onDone).toHaveBeenCalled();
  });

  it.each([
    ['website', 'mysite.com', { website_url: 'https://mysite.com/' }],
    ['website', 'http://a.co/x', { website_url: 'http://a.co/x' }],
    ['website', 'javascript:alert(1)', null],
    ['website', 'javascript://a.co/%0aalert(1)', null],
    ['website', 'data:text/html,x', null],
    ['facebook', '@ana.dances', { facebook: 'https://www.facebook.com/ana.dances' }],
    ['facebook', 'facebook.com/ana', { facebook: 'https://facebook.com/ana' }],
    ['facebook', 'https://evil.com/facebook.com/ana', null],
    ['facebook', 'javascript:alert(1)', null],
  ] as Array<[MoreKey, string, object | null]>)('%s "%s" is safe to open, or refused before it is sent', (key, text, want) => {
    const run = () => payloadFor(key, { picks: {}, texts: { [key]: text }, partner: {} });
    if (want) expect(run()).toEqual(want);
    else expect(run).toThrow(/invalid_/);
  });
});

describe('questions that can be skipped', () => {
  it('all eleven, in order, each with Skip, which sends nothing and is remembered', async () => {
    const { onDone } = mount([], EXTRAS);
    for (let i = 0; i < EXTRAS.length; i += 1) {
      await screen.findByText(`Extra ${i + 1} of 11`);
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(EXTRA_TITLE[EXTRAS[i]]);
      await tap('Skip');
    }
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(rpc).not.toHaveBeenCalled();
    expect(readSkipped('u1')).toEqual(EXTRAS);
  });

  it('come after the musts, and the empty box of a screen cannot be sent', async () => {
    mount(['partner'], ['bio'], 0);
    await tap(NO);
    await tap('Continue');
    expect(await screen.findByText('Extra 1 of 1')).toBeTruthy();
    type('Say a little about you', '   ');
    expect(off('Next')).toBe(true);
  });
});

it('counts each screen once: shown, then ok or skipped, Back included', async () => {
  mount(['partner'], ['bio', 'surname'], 0);
  await tap(NO);
  await tap('Continue');
  await screen.findByText('Extra 1 of 2');
  await tap('Back');
  await screen.findByText('1 of 1');
  await tap('Continue');
  await screen.findByText('Extra 1 of 2');
  await tap('Skip');
  await screen.findByText('Extra 2 of 2');
  expect(track.mock.calls.map(([c]) => `${c.step}:${c.outcome}`)).toEqual(['q_partner:shown', 'q_partner:ok', 'q_bio:shown', 'q_bio:skipped', 'q_surname:shown']);
});

describe('Skip on each', () => {
  it('only on questions that can be skipped; each skip is remembered and the last one ends, sending nothing', async () => {
    const { onDone } = mount(['partner'], ['languages', 'styles', 'bio'], 0);
    await tap(NO);
    expect(screen.queryByRole('button', { name: 'Skip the rest' })).toBeNull();
    await tap('Continue');
    await screen.findByText('Extra 1 of 3');
    await tap('Skip');
    await screen.findByText('Extra 2 of 3');
    await tap('Skip');
    await screen.findByText('Extra 3 of 3');
    await tap('Skip');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(readSkipped('u1')).toEqual(['languages', 'styles', 'bio']);
    expect(saves()).toHaveLength(1);
  });

  it('sign out and in again on this device: none of them comes back', async () => {
    mount([], EXTRAS);
    await skipAll();
    clearPersonScopedStorage();
    expect(orderedQuestions({ basics: [], musts: [], extras: EXTRAS }, readSkipped('u1')).extras).toEqual([]);
    expect(orderedQuestions({ basics: [], musts: [], extras: EXTRAS }, readSkipped('someone-else')).extras).toEqual(EXTRAS);
  });

  it('Next, Skip, Back and the box are all locked while saving, and one save is sent', async () => {
    rpc.mockReturnValue(new Promise(() => {}));
    const { onDone } = mount([], ['bio', 'surname']);
    type('Say a little about you', 'Hello');
    await tap('Next');
    for (const name of ['Next', 'Skip', /Back/]) expect(screen.getByRole('button', { name }).matches(':disabled')).toBe(true);
    expect(screen.getByLabelText('Say a little about you').matches(':disabled')).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('Saving\u2026');
    expect(screen.queryByRole('button', { name: 'Skip the rest' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(saves()).toHaveLength(1);
    expect(onDone).not.toHaveBeenCalled();
    expect(readSkipped('u1')).toEqual([]);
  });
});

describe('a typed answer', () => {
  it('survives a failed save and a reload, and is dropped once saved', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    mount([], ['bio']);
    type('Say a little about you', 'I dance');
    await tap('Next');
    expect((await screen.findByRole('alert')).textContent).toContain('Something went wrong');
    cleanup();
    rpc.mockResolvedValue(reply());
    const { onDone } = mount([], ['bio']);
    expect((screen.getByLabelText('Say a little about you') as HTMLTextAreaElement).value).toBe('I dance');
    await tap('Next');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    cleanup();
    mount([], ['bio']);
    expect((screen.getByLabelText('Say a little about you') as HTMLTextAreaElement).value).toBe('');
  });

  it('picks, the partner choices and the typed WhatsApp number come back too; sign-out clears them', async () => {
    mount(['partner'], [], 0);
    await tap(YES);
    await tap('Continue');
    await tap('Classes');
    cleanup();
    mount(['partner'], [], 0);
    expect((await screen.findByRole('radio', { name: YES })).getAttribute('aria-checked')).toBe('true');
    await tap('Continue');
    expect(screen.getByRole('button', { name: 'Classes' }).getAttribute('aria-pressed')).toBe('true');
    cleanup();
    mount(['whatsapp'], [], 0);
    expect(screen.queryByRole('switch')).toBeNull();
    type('What is your WhatsApp?', '+44 77');
    cleanup();
    mount(['whatsapp'], [], 0);
    expect((screen.getByLabelText('What is your WhatsApp?') as HTMLInputElement).value).toBe('+44 77');
    cleanup();
    clearPersonScopedStorage();
    mount(['partner'], [], 0);
    expect((await screen.findByRole('radio', { name: YES })).getAttribute('aria-checked')).toBe('false');
  });

  it('another account, or a broken store: starts empty', () => {
    sessionStorage.setItem('da-poster-draft:more:u2:bio', JSON.stringify({ text: 'theirs' }));
    sessionStorage.setItem('da-poster-draft:more:u1:bio', '{"text":5}');
    mount([], ['bio']);
    expect((screen.getByLabelText('Say a little about you') as HTMLTextAreaElement).value).toBe('');
  });
});

describe('readProfileFinish', () => {
  const read = (missing: string[], values: Record<string, unknown>) => {
    rpc.mockResolvedValue({ data: { profile_id: 'p1', missing, values }, error: null });
    return readProfileFinish();
  };
  const FULL = { languages: ['English'], dance_styles: ['Zouk'], bio: 'x', instagram: 'a', surname: 'P', phone: '+44', display_name: 'A', favorite_songs: ['s'], achievements: ['a'], facebook: 'f', website_url: 'https://a.co' };
  it.each([
    ['all empty', ['photo', 'nationality', 'start_year', 'partner', 'whatsapp'], { dance_styles: [], favorite_songs: [] }, MUSTS, EXTRAS, ['year', 'surname', 'instagram', 'phone', 'styles', 'bio']],
    ['no Instagram ticked', [], { ...FULL, instagram: null, no_instagram: true }, [], [], []],
    ['blank text', ['partner'], { ...FULL, surname: ' ', bio: '' }, ['partner'], ['bio', 'surname'], ['surname', 'bio']],
  ])('%s', async (_n, missing, values, more, extras, winner) => {
    const a = await read(missing, values);
    expect(a.more).toEqual(more);
    expect(a.extras).toEqual(extras);
    expect(a.winner).toEqual(winner);
  });
  it('an answer of the wrong shape is a failure, never "unfinished"', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(readProfileFinish()).rejects.toThrow();
  });
});

describe('"You\'re in" stands between the musts and the questions that can be skipped', () => {
  const MARK = 'setup-profile:started:u1';
  const SIGN_UP = '/app/welcome';
  const TAP = 'da-poster-draft:youre-in:u1';
  const inFlow = () => localStorage.setItem('poster_in_flow_v1:u1', '1');
  const youreIn = () => screen.findByTestId('youre-in');

  it('a must is asked first, then "You\'re in", then Add more opens the questions; Back returns one at a time', async () => {
    inFlow();
    const { onDone } = mount(['partner'], ['bio', 'surname'], 4, SIGN_UP);
    expect(screen.queryByTestId('youre-in')).toBeNull();
    const first = window.history.state.smq;
    await tap(NO);
    await tap('Continue');
    await youreIn();
    for (const t of ['Sam', 'Follower \u00b7 London', 'Your dancer profile', 'Add more is optional. Skip any time.']) expect(screen.getByText(t)).toBeTruthy();
    await tap('Add more');
    await screen.findByText('Extra 1 of 2');
    // Every screen is one history entry, "You're in" too: the page takes exactly that many away at the end.
    expect(window.history.state.smq - first).toBe(2);
    await tap('Back');
    await youreIn();
    expect(sessionStorage.getItem(TAP)).toBeNull();
    await tap('Add more');
    await screen.findByText('Extra 1 of 2');
    await tap('Skip');
    await tap('Skip');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(track.mock.calls.map(([c]) => c.step)).not.toContain('youre_in');
  });

  it.each([
    ['sign-up, no return path', SIGN_UP, () => inFlow(), 'Not now, go to Home'],
    ['/finish-profile, from an event', '/finish-profile?returnTo=%2Fevent%2Fe1', () => localStorage.setItem(MARK, 'create'), 'Not now, back to the event'],
    ['/finish-profile, from another page', '/finish-profile?returnTo=%2Fdancers', () => localStorage.setItem(MARK, 'restore'), 'Not now, carry on'],
    ['/finish-profile, no return path', '/finish-profile', () => localStorage.setItem(MARK, 'create'), 'Not now, carry on'],
  ])('%s: the way out names where it goes, ends once and is not asked again', async (_n, url, before, words) => {
    before();
    const { onDone } = mount([], ['bio', 'surname'], 4, url);
    await youreIn();
    const b = screen.getByRole('button', { name: words });
    fireEvent.click(b);
    fireEvent.click(b);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(rpc).not.toHaveBeenCalled();
    expect(readSkipped('u1')).toEqual(['bio', 'surname']);
  });

  it.each([
    ['asked for from a button', '/app/welcome?ask=1', () => inFlow()],
    ['a member past sign-up', SIGN_UP, () => { inFlow(); account.created_at = '2020-01-01T00:00:00Z'; }],
    ['no sign-up under way', SIGN_UP, () => {}],
    ['/finish-profile without "Set up my profile"', '/finish-profile', () => {}],
  ])('%s: straight to the question, as today', async (_n, url, before) => {
    before();
    mount([], ['bio'], 0, url);
    expect(await screen.findByText('Extra 1 of 1')).toBeTruthy();
    expect(screen.queryByTestId('youre-in')).toBeNull();
  });

  it('a person who already said they teach: no "Do you teach", and the way out names no place', async () => {
    inFlow();
    const client = new QueryClient();
    client.setQueryData(myDancerEditKey('u1'), { buyer_roles: ['dancer', 'teacher'] });
    mount([], ['bio'], 4, SIGN_UP, client);
    await youreIn();
    expect(screen.queryByText('Do you teach, DJ or run events?')).toBeNull();
    expect(screen.getByRole('button', { name: 'Not now, carry on' })).toBeTruthy();
  });

  it('a reload after Add more keeps the question and its text; Back then opens "You\'re in"', async () => {
    inFlow();
    mount([], ['bio', 'surname'], 4, SIGN_UP);
    await tap('Add more');
    type('Say a little about you', 'Half');
    cleanup();
    const { onLeave } = mount([], ['bio', 'surname'], 4, SIGN_UP);
    expect((screen.getByLabelText('Say a little about you') as HTMLTextAreaElement).value).toBe('Half');
    await tap('Back');
    await youreIn();
    expect(onLeave).not.toHaveBeenCalled();
    act(() => window.history.back());
    await waitFor(() => expect(onLeave).toHaveBeenCalledWith(true));
    expect(readSkipped('u1')).toEqual([]);
  });

  describe('the end of the set-up', () => {
    let path = '';
    const Spy = () => { path = useLocation().pathname; return null; };
    const end = (url: string, onMore?: () => void) => {
      const onCarryOn = vi.fn();
      render(<MemoryRouter initialEntries={[url]}><QueryClientProvider client={new QueryClient()}><Spy /><YoureIn onCarryOn={onCarryOn} onMore={onMore} carryOnLabel="Next: join the team" /></QueryClientProvider></MemoryRouter>);
      return onCarryOn;
    };
    it('"You\'re in" was there already: goes on at once, never a second one', async () => {
      sessionStorage.setItem(TAP, 'seen');
      const onCarryOn = end(SIGN_UP);
      expect(onCarryOn).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('youre-in')).toBeNull();
      expect(sessionStorage.getItem(TAP)).toBeNull();
    });
    it.each([[SIGN_UP, true, SIGN_UP], ['/finish-profile', false, '/account/areas']])('"Do you teach" on %s opens the areas', (url, own, want) => {
      sessionStorage.setItem(TAP, 'organiser');
      const onMore = vi.fn();
      const onCarryOn = end(url, own ? onMore : undefined);
      expect(onMore).toHaveBeenCalledTimes(own ? 1 : 0);
      expect(onCarryOn).toHaveBeenCalledTimes(own ? 0 : 1);
      expect(path).toBe(want);
    });
    it('nothing to skip was left: the one button keeps its own words', () => {
      const onCarryOn = end(SIGN_UP);
      expect(screen.queryByText('Add more')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Next: join the team' }));
      expect(onCarryOn).toHaveBeenCalledTimes(1);
    });
    it.each([
      ['loading', { isPending: true }, '\u200b'],
      ['failed', { isPending: false }, 'Your name'],
      ['no role or city', { data: { firstName: 'Sam', cityName: null, danceRole: null, avatarUrl: null } }, 'Sam'],
    ])('own row %s: no dangling dot, the button works', (_n, value, name) => {
      me.value = value;
      end(SIGN_UP);
      expect(document.querySelector('.name')!.textContent).toBe(name);
      expect(screen.queryByText(/\u00b7/)).toBeNull();
      expect(off('Next: join the team')).toBe(false);
    });
    it('a photo that does not open: the first letter instead', () => {
      me.value = { data: { firstName: 'Sam', cityName: null, danceRole: null, avatarUrl: 'https://x.test/a.jpg' } };
      end(SIGN_UP);
      fireEvent.error(document.querySelector('.face img')!);
      expect(document.querySelector('.face')!.textContent).toBe('S');
    });
  });
});

describe('the country, last and optional', () => {
  const ROOTS = 'Where are your roots?';
  const SIGN_UP = '/app/welcome';
  const inFlow = () => localStorage.setItem('poster_in_flow_v1:u1', '1');
  beforeEach(() => { me.value = { data: { id: 'p1', firstName: 'Sam', cityName: 'London', danceRole: 'Follower', avatarUrl: null, nationalityCode: null } }; });

  it.each([['sign-up', SIGN_UP, inFlow], ['/finish-profile', '/finish-profile', () => localStorage.setItem('setup-profile:started:u1', 'create')]])('%s: after the musts, the common ones first; a skip sends nothing and is remembered', async (_n, url, before) => {
    before();
    mount(['partner'], ['bio'], 4, url);
    expect(await screen.findByText('5 of 5')).toBeTruthy();
    await tap(NO);
    await tap('Continue');
    expect(await screen.findByText(ROOTS)).toBeTruthy();
    expect(screen.getByText('Last one, optional')).toBeTruthy();
    await screen.findByRole('button', { name: 'United Kingdom' });
    const rows = screen.getAllByRole('button').map((b) => b.textContent);
    expect(rows.indexOf('United Kingdom')).toBeLessThan(rows.indexOf('Afghanistan'));
    await tap('Skip for now');
    await screen.findByTestId('youre-in');
    expect(saves()).toEqual([{ looking_for_partner: false }]);
    expect(readSkipped('u1')).toEqual(['nationality']);
    cleanup();
    mount(['partner'], ['bio'], 4, url);
    await tap(NO);
    await tap('Continue');
    await screen.findByTestId('youre-in');
    expect(screen.queryByText(ROOTS)).toBeNull();
  });
  it('a member past sign-up is never asked it', async () => {
    const { onDone } = mount(['partner'], [], 0);
    await tap(NO);
    await tap('Continue');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(screen.queryByText(ROOTS)).toBeNull();
  });
  it.each([['a saved tap', true, '/event/e1'], ['no tap', false, '/event/e1'], ['a tap, but the way out is not the event', true, '/dancers']])('"You will be marked as going": %s', async (_n, tapped, to) => {
    if (tapped) localStorage.setItem('going_intent_v1', JSON.stringify({ eventId: 'e1', occurrenceId: 'o1', at: Date.now(), userId: 'u1', profile: 'unfinished' }));
    localStorage.setItem('setup-profile:started:u1', 'create');
    mount(['partner'], ['bio'], 4, `/finish-profile?returnTo=${encodeURIComponent(to)}`);
    await tap(NO);
    await tap('Continue');
    await tap('Skip for now');
    expect((await screen.findByTestId('youre-in')).textContent!.includes('You will be marked as going.')).toBe(tapped && to.startsWith('/event'));
  });
});

describe('the cream question screens', () => {
  it('all 183 languages, searched, more than one picked, saved by name', async () => {
    languages.mockResolvedValue([...LANGUAGES]);
    const { onDone } = mount([], ['languages']);
    await screen.findByRole('button', { name: 'English' });
    expect(document.querySelectorAll('.rows .chip')).toHaveLength(183);
    await tap('English');
    type('Search languages', 'zul');
    expect(document.querySelectorAll('.rows .chip')).toHaveLength(1);
    await tap('Zulu');
    type('Search languages', 'qqq');
    expect(screen.getByText('Nothing found.')).toBeTruthy();
    await tap('Next');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(saves()).toEqual([{ languages: ['English', 'Zulu'] }]);
  });

  it('the language list does not load: says so, Try again works, and Skip is there all along', async () => {
    languages.mockRejectedValueOnce(new Error('chunk'));
    mount([], ['languages']);
    expect(screen.getByRole('status').textContent).toBe('Loading\u2026');
    expect(screen.getByRole('button', { name: 'Skip' })).toBeTruthy();
    expect((await screen.findByRole('alert')).textContent).toContain('load the list');
    expect(screen.getByRole('button', { name: 'Skip' })).toBeTruthy();
    await tap('Try again');
    expect(await screen.findByRole('button', { name: 'Zulu' })).toBeTruthy();
  });

  it('styles are saved by their stored name, never the bracketed one; class skills are not dances', async () => {
    mount([], ['styles']);
    await tap('Dominican bachata (Traditional)');
    expect(screen.queryByRole('button', { name: 'Footwork' })).toBeNull();
    await tap('Next');
    await waitFor(() => expect(saves()).toEqual([{ dance_styles: ['Dominican bachata'] }]));
  });

  it('a song: return adds it, a second of the same is not added, a tap takes it off', async () => {
    mount([], ['songs']);
    const box = screen.getByLabelText('Your favourite songs?');
    for (const v of ['One', 'Two', 'One']) { type('Your favourite songs?', v); fireEvent.keyDown(box, { key: 'Enter' }); }
    fireEvent.click(screen.getByRole('button', { name: /^Two/ }));
    await tap('Next');
    await waitFor(() => expect(saves()).toEqual([{ favorite_songs: ['One'] }]));
  });

  it('return in a one-line box saves it; the boxes keep a name and autofill', async () => {
    mount([], ['surname']);
    const box = screen.getByLabelText('What is your surname?');
    expect(box.getAttribute('autocomplete')).toBe('family-name');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(saves()).toEqual([]);
    type('What is your surname?', 'Lee');
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(saves()).toEqual([{ surname: 'Lee' }]));
  });

  it('only the .dc rules of the mockup sheet reach the page', () => {
    // Read from disk: vitest gives every stylesheet back empty.
    const css = creamRules(readFileSync('src/modules/dancer-app/screens/cream/cream.css', 'utf8'));
    expect(css).toContain('.dc .btn{');
    expect(css).toContain('@keyframes fall');
    expect(css).not.toMatch(/@import|html,body|(^|\n)(p|\*|\.me|\.phone|body)[ {]/);
    expect(creamRules('@import x;\nbody{a}\n.dc{b}\n.me p{c}')).toBe('\n.dc{b}');
  });
});
