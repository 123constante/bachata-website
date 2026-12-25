// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.hoisted(() => vi.fn());
const countries = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/constants/countries', () => ({ loadCountries: countries }));

import { MoreQuestionsFlow } from '../MoreQuestionsFlow';
import { readProfileFinish, type MoreKey } from '../profileFinishApi';

const ok = { data: { profile_id: 'p1', missing: [], finished: true, values: {}, not_saved: [] }, error: null };
const saves = () => rpc.mock.calls.filter((c) => c[0] === 'my_profile_finish_save_v2').map((c) => c[1].p_payload);
const ALL: MoreKey[] = ['nationality', 'languages', 'start_year'];

const mount = (missing: MoreKey[] = ALL, before = 4) => {
  const onDone = vi.fn();
  const onLeave = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MoreQuestionsFlow missing={missing} before={before} onDone={onDone} onLeave={onLeave} />
    </QueryClientProvider>,
  );
  return { onDone, onLeave };
};
const tap = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));

beforeEach(() => {
  rpc.mockReset().mockResolvedValue(ok);
  countries.mockReset().mockResolvedValue([{ code: 'AF', name: 'Afghanistan' }, { code: 'GB', name: 'United Kingdom' }]);
});
afterEach(cleanup);

describe('MoreQuestionsFlow', () => {
  it('asks the three in order, common first, each saved on its own, then ends', async () => {
    const { onDone } = mount();
    expect(await screen.findByText('5 of 7')).toBeTruthy();
    await tap('United Kingdom');
    const rows = screen.getAllByRole('button').map((b) => b.textContent);
    expect(rows.indexOf('United Kingdom')).toBeLessThan(rows.indexOf('Afghanistan'));
    await tap('Continue');
    await tap('English');
    await tap('Spanish');
    await tap('Continue');
    expect(await screen.findByText('7 of 7')).toBeTruthy();
    await tap('I don\u2019t dance yet');
    await tap('Continue');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(saves()).toEqual([{ nationality: 'GB' }, { languages: ['English', 'Spanish'] }, { not_dancing_yet: true }]);
  });

  it('a year band saves a number, and only what is missing is asked', async () => {
    mount(['start_year'], 0);
    expect(await screen.findByText('1 of 1')).toBeTruthy();
    await tap('Under 1 year');
    await tap('Continue');
    await waitFor(() => expect(saves()).toEqual([{ dance_started_year: new Date().getFullYear() }]));
  });

  it('nothing is pre-filled and Continue is off with a reason', async () => {
    mount();
    expect((screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Pick a country to continue.')).toBeTruthy();
  });

  it.each([
    ['refused', () => rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } })],
    ['no signal', () => rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'))],
  ])('a failed save (%s) keeps the pick, says so, and the retry works', async (_n, fail) => {
    mount();
    await tap('United Kingdom');
    fail();
    await tap('Continue');
    expect((await screen.findByRole('alert')).textContent).toContain('Check your connection');
    expect(screen.getByRole('button', { name: 'United Kingdom' }).getAttribute('aria-pressed')).toBe('true');
    await tap('Continue');
    expect(await screen.findByText('6 of 7')).toBeTruthy();
  });

  it('two taps send one save; Back shows the saved pick; an unchanged answer is not sent again', async () => {
    mount();
    await tap('United Kingdom');
    const go = screen.getByRole('button', { name: 'Continue' });
    act(() => { go.click(); go.click(); });
    await screen.findByText('6 of 7');
    expect(saves()).toHaveLength(1);
    await tap('Back');
    await screen.findByText('5 of 7');
    expect((await screen.findByRole('button', { name: 'United Kingdom' })).getAttribute('aria-pressed')).toBe('true');
    await tap('Continue');
    await screen.findByText('6 of 7');
    expect(saves()).toHaveLength(1);
  });

  it('Not now, and Back on the first question, leave without a save', async () => {
    const { onLeave } = mount();
    await tap('Not now');
    expect(onLeave).toHaveBeenCalledTimes(1);
    await tap('Back');
    await waitFor(() => expect(onLeave).toHaveBeenCalledTimes(2));
    expect(saves()).toEqual([]);
  });

  it('a list that did not load says so and can be tried again', async () => {
    countries.mockRejectedValueOnce(new Error('chunk'));
    mount();
    await tap('Try again');
    expect(await screen.findByRole('button', { name: 'United Kingdom' })).toBeTruthy();
  });
});

describe('readProfileFinish', () => {
  const read = (missing: string[], values: Record<string, unknown>) => {
    rpc.mockResolvedValue({ data: { profile_id: 'p1', missing, values }, error: null });
    return readProfileFinish();
  };
  it.each([
    ['all empty', ['photo', 'nationality', 'languages', 'start_year'], { dance_styles: [] }, ALL, ['year', 'surname', 'instagram', 'phone', 'styles', 'bio']],
    ['no Instagram ticked', [], { surname: 'P', no_instagram: true, phone: '+44', dance_styles: ['Zouk'], bio: 'x' }, [], []],
    ['blank text', ['languages'], { surname: ' ', instagram: 'a', phone: '+44', dance_styles: ['Zouk'], bio: '' }, ['languages'], ['surname', 'bio']],
  ])('%s', async (_n, missing, values, more, winner) => {
    const a = await read(missing, values);
    expect(a.more).toEqual(more);
    expect(a.winner).toEqual(winner);
  });
  it('an answer of the wrong shape is a failure, never "unfinished"', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(readProfileFinish()).rejects.toThrow();
  });
});
