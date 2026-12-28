// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ProfileCompletion, ProfileField } from '@/lib/profileCompletion';

const save = vi.fn();
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: (...a: unknown[]) => save(...a) }));
const request = vi.fn();
const chips = vi.fn();
const cityExists = vi.fn();
vi.mock('../dancer4Api', () => ({ fetchChipCities: () => chips(), fetchCityExists: (...a: unknown[]) => cityExists(...a), submitCityRequest: (...a: unknown[]) => request(...a) }));
const search = vi.fn();
vi.mock('../../citySearch', () => ({ searchCities: (...a: unknown[]) => search(...a) }));
vi.mock('@/components/profile/AvatarUpload', () => ({
  AvatarUpload: ({ onChange }: { onChange: (u: string) => void }) => <button type="button" onClick={() => onChange('https://img/me.jpg')}>Choose a picture</button>,
}));

import { Dancer4Flow } from '../Dancer4Flow';

const ALL: ProfileField[] = ['first_name', 'based_city_id', 'dance_role', 'avatar_url'];
const complete: ProfileCompletion = { status: 'complete', missing: [], profileId: 'p1' };

const mount = (props: Partial<React.ComponentProps<typeof Dancer4Flow>> = {}) => {
  const onDone = vi.fn();
  const refetch = vi.fn().mockResolvedValue(complete);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <Dancer4Flow missing={ALL} profileId="p1" refetch={refetch} onDone={onDone} {...props} />
    </QueryClientProvider>,
  );
  return { onDone, refetch };
};
type Land = { answer: (c: ProfileCompletion) => void; fail: (e: Error) => void };
const title = () => screen.getByTestId('dancer4-title').textContent;
const next = () => screen.getByRole('button', { name: /^(Next|Finish|Save my name|Try again)$/ }) as HTMLButtonElement;

afterEach(cleanup);
beforeEach(() => {
  save.mockReset().mockResolvedValue(undefined);
  request.mockReset().mockResolvedValue(undefined);
  chips.mockReset().mockResolvedValue([{ id: 'london', name: 'London' }]);
  search.mockReset().mockResolvedValue([]);
  cityExists.mockReset().mockResolvedValue(true);
});

describe('Dancer4Flow', () => {
  it('Back during a slow save is kept when the save lands (B58, hunt_w3_b58_fixed)', async () => {
    mount();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Which city do you dance in?'));
    fireEvent.click(await screen.findByRole('button', { name: 'London' }));
    let land!: () => void;
    save.mockImplementationOnce(() => new Promise<void>((r) => { land = r; }));
    fireEvent.click(next());
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(title()).toBe('What is your first name?');
    await act(async () => { land(); });
    expect(title()).toBe('What is your first name?');
  });

  it('walks all four questions, one per screen, and finishes through the server check', async () => {
    const { onDone, refetch } = mount();
    expect(title()).toBe('What is your first name?');
    expect(screen.getByTestId('dancer4-progress').textContent).toBe('Step 1 of 4');
    // Looks off, still answers a tap: the reason turns red by the box and nothing is sent.
    expect(next().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(next());
    expect(screen.getByRole('alert').textContent).toBe('Type your first name.');
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Which city do you dance in?'));
    expect(save).toHaveBeenLastCalledWith({ first_name: 'Marta' });

    expect(next().disabled).toBe(true);
    expect(screen.getByTestId('dancer4-reason').textContent).toBe('Pick your city');
    fireEvent.click(await screen.findByRole('button', { name: 'London' }));
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Do you lead or follow?'));
    expect(save).toHaveBeenLastCalledWith({ based_city_id: 'london' });

    expect(screen.getByTestId('dancer4-reason').textContent).toBe('Pick one');
    fireEvent.click(screen.getByRole('radio', { name: 'Follower' }));
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Add a photo of you'));
    expect(save).toHaveBeenLastCalledWith({ dance_role: 'Follower' });

    expect(next().disabled).toBe(true);
    expect(screen.getByTestId('dancer4-reason').textContent).toBe('Add a photo');
    fireEvent.click(screen.getByRole('button', { name: 'Choose a picture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenLastCalledWith({ avatar_url: 'https://img/me.jpg' });
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(4);
  });

  it('prefilled city is skipped and saved with the first answer; the prefilled name is shown, editable, on its step', async () => {
    mount({ prefill: { first_name: 'Marta', city_id: 'c9' } });
    await waitFor(() => expect(title()).toBe('What is your first name?'));
    expect(screen.getByTestId('dancer4-progress').textContent).toBe('Step 1 of 3');
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Marta');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Martina' } });
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Do you lead or follow?'));
    expect(save).toHaveBeenLastCalledWith({ based_city_id: 'c9', first_name: 'Martina' });
    expect(cityExists).toHaveBeenCalledWith('c9');
  });

  it('a prefill that answers the city and the name saves after the person confirms the name', async () => {
    const { onDone } = mount({ missing: ['first_name', 'based_city_id'], prefill: { first_name: 'Marta', city_id: 'c9' } });
    await waitFor(() => expect(title()).toBe('What is your first name?'));
    fireEvent.click(next());
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenCalledWith({ based_city_id: 'c9', first_name: 'Marta' });
  });

  // F1: whatever the invite carried, a city that does not exist (or cannot be checked) is asked, never saved unseen.
  it.each([
    ['unknown city id', () => cityExists.mockResolvedValue(false)],
    ['the city check fails', () => cityExists.mockRejectedValue(new Error('offline'))],
  ])('%s: the city question is asked and the stale id is never sent', async (_l, arrange) => {
    arrange();
    mount({ prefill: { first_name: null, city_id: 'stale' } });
    await waitFor(() => expect(title()).toBe('What is your first name?'));
    expect(screen.getByTestId('dancer4-progress').textContent).toBe('Step 1 of 4');
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Which city do you dance in?'));
    expect(save.mock.calls.every(([b]) => !('based_city_id' in b))).toBe(true);
  });

  it('a prefilled city the server then refuses is dropped, the question is asked, and what was saved stays', async () => {
    save.mockImplementation(async (b: Record<string, string>) => { if (b.based_city_id === 'c9') throw new Error('SAVE_FAILED'); });
    mount({ missing: ['based_city_id', 'dance_role'], prefill: { first_name: null, city_id: 'c9' } });
    await waitFor(() => expect(title()).toBe('Do you lead or follow?'));
    fireEvent.click(screen.getByRole('radio', { name: 'Leader' }));
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Which city do you dance in?'));
    expect(screen.queryByTestId('dancer4-error')).toBeNull();
    expect(save).toHaveBeenLastCalledWith({ dance_role: 'Leader' });
    // the person can now answer it and finish
    fireEvent.click(await screen.findByRole('button', { name: 'London' }));
    fireEvent.click(next());
    await waitFor(() => expect(save).toHaveBeenLastCalledWith({ based_city_id: 'london' }));
  });

  it('a genuine failure of an unrelated save is still an error, not a dropped prefill', async () => {
    save.mockRejectedValue(new Error('offline'));
    mount({ missing: ['based_city_id', 'dance_role'], prefill: { first_name: null, city_id: 'c9' } });
    await waitFor(() => expect(title()).toBe('Do you lead or follow?'));
    fireEvent.click(screen.getByRole('radio', { name: 'Leader' }));
    fireEvent.click(next());
    expect(await screen.findByTestId('dancer4-error')).toBeTruthy();
    expect(title()).toBe('Do you lead or follow?');
  });

  it('city not found: tell us your city, request sent, the city is still required', async () => {
    mount({ missing: ['based_city_id'] });
    fireEvent.change(screen.getByLabelText('Search for your city'), { target: { value: 'Kraków' } });
    const notFound = await screen.findByTestId('dancer4-city-notfound');
    expect(notFound.textContent).toBe("Can't find it? Tell us your city");
    fireEvent.click(notFound);
    expect((screen.getByLabelText('Your city') as HTMLInputElement).value).toBe('Kraków');
    fireEvent.click(screen.getByTestId('dancer4-city-send'));
    await waitFor(() => expect(request).toHaveBeenCalledWith('Kraków'));
    expect(screen.getByTestId('dancer4-city-requested').textContent).toContain('pick the nearest city above');
    expect(next().disabled).toBe(true);
    expect(screen.getByTestId('dancer4-reason').textContent).toBe('Pick the nearest city for now');
  });

  it('a failed city request says so and can be retried', async () => {
    request.mockRejectedValueOnce(new Error('x'));
    mount({ missing: ['based_city_id'] });
    fireEvent.change(screen.getByLabelText('Search for your city'), { target: { value: 'Kraków' } });
    fireEvent.click(await screen.findByTestId('dancer4-city-notfound'));
    fireEvent.click(screen.getByTestId('dancer4-city-send'));
    expect(await screen.findByText(/could not send that/i)).toBeTruthy();
    fireEvent.click(screen.getByTestId('dancer4-city-send'));
    await waitFor(() => expect(screen.getByTestId('dancer4-city-requested')).toBeTruthy());
  });

  it('a failed save stays on the question, says so, and sends nothing twice on retry', async () => {
    save.mockRejectedValueOnce(new Error('boom'));
    mount({ missing: ['first_name', 'dance_role'] });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(next());
    expect(await screen.findByTestId('dancer4-error')).toBeTruthy();
    expect(title()).toBe('What is your first name?');
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Do you lead or follow?'));
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('the server saying "not complete" after the last save is shown, not swallowed', async () => {
    const refetch = vi.fn().mockResolvedValue({ status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' });
    const { onDone } = mount({ missing: ['dance_role'], refetch });
    fireEvent.click(screen.getByRole('radio', { name: 'Leader' }));
    fireEvent.click(next());
    expect(await screen.findByTestId('dancer4-error')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });

  it.each([
    ['answers complete', (land: Land) => land.answer(complete)],
    ['fails', (land: Land) => land.fail(new Error('offline'))],
  ])('Back during the finish check is kept when the check %s, and the edit is saved (B58)', async (_name, settle) => {
    let land!: Land;
    const refetch = vi.fn().mockImplementationOnce(() => new Promise<ProfileCompletion>((answer, fail) => { land = { answer, fail }; }));
    refetch.mockResolvedValue(complete);
    const { onDone } = mount({ missing: ['first_name', 'dance_role'], refetch });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Do you lead or follow?'));
    fireEvent.click(screen.getByRole('radio', { name: /lead/i }));
    fireEvent.click(next());
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByTestId('dancer4-back'));
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Maria' } });
    await act(async () => { settle(land); });
    expect(onDone).not.toHaveBeenCalled();
    expect(title()).toBe('What is your first name?');
    expect(screen.queryByTestId('dancer4-error')).toBeNull();
    fireEvent.click(next());
    await waitFor(() => expect(save).toHaveBeenLastCalledWith({ first_name: 'Maria' }));
  });

  it.each(['Al', 'J.R.', 'x'.repeat(41)])('refuses %s on a tap, sends nothing, keeps what was typed', (typed) => {
    mount({ missing: ['first_name'] });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: typed } });
    fireEvent.click(next());
    expect(screen.getByRole('alert')).toBeTruthy();
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe(typed);
    expect(save).not.toHaveBeenCalled();
  });

  it('the only question: no "Step 1 of 1", "Save my name", and "Try again" with the name kept after a failed save', async () => {
    save.mockRejectedValueOnce(new Error('offline'));
    const { onDone } = mount({ missing: ['first_name'] });
    expect(screen.getByTestId('dancer4-progress').closest('.hidden')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: '  Ana  Maria ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save my name' }));
    const again = await screen.findByRole('button', { name: 'Try again' });
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('  Ana  Maria ');
    fireEvent.click(again);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenLastCalledWith({ first_name: 'Ana Maria' });
  });

  it('only the photo left: the button still says Finish, not "Save my name"', () => {
    mount({ missing: ['avatar_url'] });
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });

  it('a saved short name is in the box with the reason; one that arrives late never replaces what was typed', () => {
    mount({ missing: ['first_name'], savedName: 'D' });
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('D');
    expect(screen.getByTestId('first-name-was').textContent).toContain('saved as \u201cD\u201d');
    cleanup();
    const ui = (savedName: string | null) => (
      <QueryClientProvider client={new QueryClient()}>
        <Dancer4Flow missing={['first_name']} profileId="p1" refetch={vi.fn()} onDone={vi.fn()} savedName={savedName} />
      </QueryClientProvider>
    );
    const late = render(ui(null));
    late.rerender(ui('D'));
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('D');
    late.unmount();
    const typed = render(ui(null));
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Da' } });
    typed.rerender(ui('D'));
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Da');
  });

  it('Back after the full name is saved no longer says the short one is stored', async () => {
    mount({ missing: ['first_name', 'dance_role'], savedName: 'D' });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Dana' } });
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Do you lead or follow?'));
    fireEvent.click(screen.getByTestId('dancer4-back'));
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Dana');
    expect(screen.queryByTestId('first-name-was')).toBeNull();
  });

  it('Back returns to the previous question and is absent on the first', async () => {
    mount({ missing: ['first_name', 'dance_role'] });
    expect(screen.queryByTestId('dancer4-back')).toBeNull();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Do you lead or follow?'));
    fireEvent.click(screen.getByTestId('dancer4-back'));
    expect(title()).toBe('What is your first name?');
    // Changing the answer after Back sends the new value, not nothing.
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Maria' } });
    fireEvent.click(next());
    await waitFor(() => expect(title()).toBe('Do you lead or follow?'));
    expect(save).toHaveBeenLastCalledWith({ first_name: 'Maria' });
  });
});

describe('Dancer4Flow: the prefilled-city check always ends (arc 1 prefill fix 2, C)', () => {
  const PRE = { missing: ['based_city_id', 'dance_role'] as ProfileField[], prefill: { first_name: null, city_id: 'c9' } };
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const settle = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

  it('never resolves: Loading, then after 3 s the city question', async () => {
    cityExists.mockReturnValue(new Promise(() => {}));
    mount(PRE);
    expect(screen.getByTestId('dancer4-checking')).toBeTruthy();
    await settle(2900);
    expect(screen.queryByTestId('dancer4-checking')).not.toBeNull();
    await settle(200);
    expect(title()).toBe('Which city do you dance in?');
  });
  it('rejects: the city question at once', async () => {
    cityExists.mockRejectedValue(new Error('offline'));
    mount(PRE);
    await settle(10);
    expect(title()).toBe('Which city do you dance in?');
  });
  it('resolves late, after the timer: stays decided, what is typed is kept', async () => {
    let resolve!: (v: boolean) => void;
    cityExists.mockReturnValue(new Promise<boolean>((r) => { resolve = r; }));
    mount(PRE);
    await settle(3100);
    expect(title()).toBe('Which city do you dance in?');
    chips.mockResolvedValue([{ id: 'london', name: 'London' }]);
    await settle(10);
    fireEvent.click(screen.getByRole('button', { name: 'London' }));
    resolve(true);
    await settle(100);
    expect(title()).toBe('Which city do you dance in?');
    expect(screen.getByRole('button', { name: 'London' }).getAttribute('aria-pressed')).toBe('true');
  });
  it('resolves in time with true: the city is trusted (its question skipped)', async () => {
    cityExists.mockResolvedValue(true);
    mount(PRE);
    await settle(10);
    expect(title()).not.toBe('Which city do you dance in?');
  });
  it('resolves in time with false: the city question is asked', async () => {
    cityExists.mockResolvedValue(false);
    mount(PRE);
    await settle(10);
    expect(title()).toBe('Which city do you dance in?');
  });
});
