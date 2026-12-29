// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
const countries = vi.hoisted(() => vi.fn());
const track = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/constants/countries', () => ({ loadCountries: countries }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: track }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

import { ladderRows } from '@/lib/yearsDancing';
import { MoreQuestionsFlow } from '../MoreQuestionsFlow';
import { payloadFor } from '../moreQuestionData';
import { PHONE_TAKEN, readProfileFinish, type ExtraKey, type MoreKey, type MustKey } from '../profileFinishApi';
import { EXTRA_TITLE, orderedQuestions } from '../questionOrder';
import { readSkipped } from '../skippedQuestions';
import { clearPersonScopedStorage } from '@/lib/personScopedStorage';

const reply = (over: Record<string, unknown> = {}) => ({ data: { profile_id: 'p1', missing: [], finished: true, values: {}, not_saved: [], ...over }, error: null });
const saves = () => rpc.mock.calls.filter((c) => c[0] === 'my_profile_finish_save_v2').map((c) => c[1].p_payload);
const MUSTS: MustKey[] = ['nationality', 'start_year', 'partner', 'whatsapp'];
const EXTRAS: ExtraKey[] = ['languages', 'styles', 'bio', 'instagram', 'surname', 'phone', 'display', 'songs', 'achievements', 'facebook', 'website'];

const mount = (missing: MustKey[] = MUSTS, extras: ExtraKey[] = [], before = 4) => {
  const onDone = vi.fn();
  const onLeave = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MoreQuestionsFlow missing={missing} extras={extras} before={before} onDone={onDone} onLeave={onLeave} />
    </QueryClientProvider>,
  );
  return { onDone, onLeave };
};
/** A row is a button, or a radio on the sign-up's own years and partner screens. */
const row = (name: string) => screen.queryByRole('radio', { name }) ?? screen.getByRole('button', { name });
const tap = async (name: string) => fireEvent.click(await waitFor(() => row(name)));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const THIS_YEAR = ladderRows()[0].label;
const YES = 'Yes, I am';
const NO = 'No, just social dancing';
const off = () => (screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement).disabled;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  track.mockReset();
  rpc.mockReset().mockResolvedValue(reply());
  countries.mockReset().mockResolvedValue([{ code: 'AF', name: 'Afghanistan' }, { code: 'GB', name: 'United Kingdom' }]);
});
afterEach(cleanup);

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
  it('asked in order, common first, each saved on its own, never a Skip', async () => {
    const { onDone } = mount();
    expect(await screen.findByText('5 of 8')).toBeTruthy();
    await tap('United Kingdom');
    const rows = screen.getAllByRole('button').map((b) => b.textContent);
    expect(rows.indexOf('United Kingdom')).toBeLessThan(rows.indexOf('Afghanistan'));
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    await tap('Continue');
    await tap('I don\u2019t dance yet');
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    await tap('Continue');
    await tap(NO);
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    await tap('Continue');
    expect(await screen.findByText('8 of 8')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    type('What is your WhatsApp?', ' +44 7700 900123 ');
    await tap('Continue');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(saves()).toEqual([{ nationality: 'GB' }, { not_dancing_yet: true }, { looking_for_partner: false }, { whatsapp: '+44 7700 900123', show_whatsapp_publicly: false }]);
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
    expect(screen.getByText('Pick a country to continue.')).toBeTruthy();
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
      const { onLeave } = mount(['nationality', 'partner']);
      await tap('United Kingdom');
      await tap('Continue');
      await toLine();
      const phoneBack = () => act(async () => { window.history.back(); await new Promise((d) => setTimeout(d, 50)); });
      await phoneBack();
      expect(screen.getByTestId('poster-partner-yes').getAttribute('aria-checked')).toBe('true');
      await tap('Continue');
      expect(line()).toBe(LINE);
      await phoneBack();
      await phoneBack();
      expect(screen.getByText('Where are your roots?')).toBeTruthy();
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
    mount();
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
    await tap('Continue');
    expect((await screen.findByRole('alert')).textContent).toContain('Check your connection');
    expect((screen.getByLabelText('Say a little about you') as HTMLTextAreaElement).value).toBe('Hello');
    await tap('Continue');
    expect(await screen.findByText('What is your surname?')).toBeTruthy();
  });

  it('two taps send one save; Back shows the saved pick; an unchanged answer is not sent again', async () => {
    mount();
    await tap('United Kingdom');
    const go = screen.getByRole('button', { name: 'Continue' });
    act(() => { go.click(); go.click(); });
    await screen.findByText('6 of 8');
    expect(saves()).toHaveLength(1);
    await tap('Back');
    await screen.findByText('5 of 8');
    expect((await screen.findByRole('button', { name: 'United Kingdom' })).getAttribute('aria-pressed')).toBe('true');
    await tap('Continue');
    await screen.findByText('6 of 8');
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
    await tap('Continue');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(saves()).toEqual([{ favorite_songs: ['One', 'Two'] }]);
  });

  it('a phone number another account holds: said, kept on screen, and Skip still leaves', async () => {
    rpc.mockResolvedValue(reply({ not_saved: ['phone'] }));
    const { onDone } = mount([], ['phone']);
    type('What is your phone number?', '07700 900123');
    await tap('Continue');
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
    const run = () => payloadFor(key, { picks: {}, texts: { [key]: text }, partner: {}, showWhatsApp: false });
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
      // Styles is the teacher journey's grouped list, with its own words.
      await tap(EXTRAS[i] === 'styles' ? 'Skip for now' : 'Skip');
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
    expect(off()).toBe(true);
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

describe('Skip the rest', () => {
  it('only on questions that can be skipped; remembers every one left and ends, sending nothing', async () => {
    const { onDone } = mount(['partner'], ['languages', 'styles', 'bio'], 0);
    await tap(NO);
    expect(screen.queryByRole('button', { name: 'Skip the rest' })).toBeNull();
    await tap('Continue');
    await screen.findByText('Extra 1 of 3');
    await tap('Skip');
    await screen.findByText('Extra 2 of 3');
    await tap('Skip the rest');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(readSkipped('u1')).toEqual(['languages', 'styles', 'bio']);
    expect(saves()).toHaveLength(1);
  });

  it('sign out and in again on this device: none of them comes back', async () => {
    mount([], EXTRAS);
    await tap('Skip the rest');
    clearPersonScopedStorage();
    expect(orderedQuestions({ basics: [], musts: [], extras: EXTRAS }, readSkipped('u1')).extras).toEqual([]);
    expect(orderedQuestions({ basics: [], musts: [], extras: EXTRAS }, readSkipped('someone-else')).extras).toEqual(EXTRAS);
  });

  it('Continue, Skip and Skip the rest are all locked while saving', async () => {
    rpc.mockReturnValue(new Promise(() => {}));
    const { onDone } = mount([], ['bio', 'surname']);
    type('Say a little about you', 'Hello');
    await tap('Continue');
    for (const name of ['Saving\u2026', 'Skip', 'Skip the rest']) expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(true);
    expect(onDone).not.toHaveBeenCalled();
    expect(readSkipped('u1')).toEqual([]);
  });
});

describe('a typed answer', () => {
  it('survives a failed save and a reload, and is dropped once saved', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    mount([], ['bio']);
    type('Say a little about you', 'I dance');
    await tap('Continue');
    expect((await screen.findByRole('alert')).textContent).toContain('could not save');
    cleanup();
    rpc.mockResolvedValue(reply());
    const { onDone } = mount([], ['bio']);
    expect((screen.getByLabelText('Say a little about you') as HTMLTextAreaElement).value).toBe('I dance');
    await tap('Continue');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    cleanup();
    mount([], ['bio']);
    expect((screen.getByLabelText('Say a little about you') as HTMLTextAreaElement).value).toBe('');
  });

  it('picks, the partner choices and the WhatsApp switch come back too; sign-out clears them', async () => {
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
    fireEvent.click(screen.getByRole('switch'));
    cleanup();
    mount(['whatsapp'], [], 0);
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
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
