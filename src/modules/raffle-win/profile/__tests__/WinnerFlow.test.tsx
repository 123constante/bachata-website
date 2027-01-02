// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));

import { WinnerFlow } from '../WinnerFlow';
import type { WinnerKey } from '@/modules/setup-profile/profileFinishApi';
import type { ProfileField } from '../../profileFields';

const answer = (not_saved: string[] = []) => ({ data: { profile_id: 'p1', missing: [], values: {}, not_saved }, error: null });
const saves = () => rpc.mock.calls.filter((c) => c[0] === 'my_profile_finish_save_v2').map((c) => c[1].p_payload);
const mount = (extras: WinnerKey[], missing: ProfileField[] = []) => {
  const p = { onDone: vi.fn(), onBackToPick: vi.fn() };
  render(<WinnerFlow missing={missing} extras={extras} isNewAccount={false} night={null} userId="u1" {...p} />);
  return p;
};
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const heading = (name: string) => screen.findByRole('heading', { name });

beforeEach(() => { rpc.mockReset().mockResolvedValue(answer()); });
afterEach(cleanup);

describe('WinnerFlow', () => {
  it('asks every extra, all required, one save each', async () => {
    const { onDone } = mount(['year', 'surname', 'instagram', 'phone', 'styles', 'bio']);
    const off = () => (screen.getByRole('button', { name: /Continue|Finish/ }) as HTMLButtonElement).disabled;
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
    expect(off()).toBe(true);
    expect(screen.queryByText(/dance yet|dancing yet/i)).toBeNull();
    tap('Under 1 year'); tap('Continue');
    await heading('What is your surname?');
    expect(off()).toBe(true);
    type('Surname', ' Perez '); tap('Continue');
    await heading('What is your Instagram?');
    expect(off()).toBe(true);
    tap('I don\u2019t have it'); tap('Continue');
    await heading('What is your phone number?');
    type('Phone number', '07700 900123'); tap('Continue');
    await heading('Which styles do you dance?');
    tap('Zouk'); tap('Continue');
    await heading('Say a little about you');
    type('Your bio', 'Hello'); tap('Finish');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(saves()).toEqual([
      { dance_started_year: new Date().getFullYear() }, { surname: 'Perez' }, { no_instagram: true }, { phone: '07700 900123' }, { dance_styles: ['Zouk'] }, { bio: 'Hello' },
    ]);
  });

  it('a number another account holds: said on the phone screen, number kept, a new one goes through', async () => {
    const { onDone } = mount(['phone']);
    rpc.mockResolvedValueOnce(answer(['phone']));
    type('Phone number', '07700 900123'); tap('Finish');
    expect((await screen.findByRole('alert')).textContent).toContain('Another account already has that number');
    expect((screen.getByLabelText('Phone number') as HTMLInputElement).value).toBe('07700 900123');
    expect(onDone).not.toHaveBeenCalled();
    type('Phone number', '07700 900124'); tap('Finish');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('a held number: the same one again carries on without saving, and after a reload it takes two taps again', async () => {
    for (let visit = 1; visit <= 2; visit++) {
      rpc.mockResolvedValueOnce(answer(['phone']));
      const { onDone } = mount(['phone']);
      type('Phone number', '07700 900123'); tap('Finish');
      expect((await screen.findByRole('alert')).textContent).toContain('tap Finish again to carry on without it');
      expect(onDone).not.toHaveBeenCalled();
      tap('Finish');
      await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
      expect(saves()).toHaveLength(visit);
      cleanup();
    }
  });

  it.each([
    ['invalid_phone', 'phone number does not look right'],
    ['Failed to fetch', 'Check your connection'],
  ])('a failed save (%s) keeps what was typed', async (message, words) => {
    mount(['phone']);
    rpc.mockResolvedValueOnce({ data: null, error: { message } });
    type('Phone number', '123'); tap('Finish');
    expect((await screen.findByRole('alert')).textContent).toContain(words);
    expect((screen.getByLabelText('Phone number') as HTMLInputElement).value).toBe('123');
  });

  it('two taps save once; Back keeps the text; unchanged is not saved again; the first Back goes to the nights', async () => {
    const { onBackToPick } = mount(['surname', 'bio']);
    type('Surname', 'Perez');
    const go = screen.getByRole('button', { name: 'Continue' });
    act(() => { go.click(); go.click(); });
    await heading('Say a little about you');
    tap('Back');
    await heading('What is your surname?');
    expect((screen.getByLabelText('Surname') as HTMLInputElement).value).toBe('Perez');
    tap('Continue');
    await heading('Say a little about you');
    expect(saves()).toHaveLength(1);
    tap('Back'); tap('Back');
    expect(onBackToPick).toHaveBeenCalledTimes(1);
  });

  it('follows the profile steps in one count, and Back returns to the last of them as it was', async () => {
    mount(['surname'], ['first_name']);
    expect(screen.getByText('Step 1 of 2')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Maria' } });
    tap('Continue');
    await heading('What is your surname?');
    expect(screen.getByText('Step 2 of 2')).toBeTruthy();
    tap('Back');
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('Maria');
  });
});
