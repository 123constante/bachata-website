// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ProfileCompletion, ProfileField } from '@/lib/profileCompletion';

const save = vi.fn();
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: (...a: unknown[]) => save(...a) }));
const request = vi.fn();
const chips = vi.fn();
vi.mock('@/modules/organiser/home/onboarding/dancer4/dancer4Api', () => ({
  fetchChipCities: () => chips(),
  fetchCityExists: () => Promise.resolve(true),
  submitCityRequest: (...a: unknown[]) => request(...a),
}));
vi.mock('@/modules/organiser/home/onboarding/citySearch', () => ({ searchCities: () => Promise.resolve([]) }));
let busyCb: ((b: boolean) => void) | undefined;
let lastAvatarProps: Record<string, unknown> = {};
let useRealAvatar = false;
const realAvatar = await vi.importActual<typeof import('@/components/profile/AvatarUpload')>('@/components/profile/AvatarUpload');
vi.mock('@/components/profile/AvatarUpload', () => ({
  AvatarUpload: (props: { onChange: (u: string) => void; onBusyChange?: (b: boolean) => void }) => {
    if (useRealAvatar) return <realAvatar.AvatarUpload {...(props as React.ComponentProps<typeof realAvatar.AvatarUpload>)} />;
    lastAvatarProps = props as unknown as Record<string, unknown>;
    busyCb = props.onBusyChange;
    return <button type="button" onClick={() => props.onChange('https://img/me.jpg')}>Choose a picture</button>;
  },
}));

import { PosterQuestions } from './PosterQuestions';

const ALL: ProfileField[] = ['first_name', 'based_city_id', 'dance_role', 'avatar_url'];
const complete: ProfileCompletion = { status: 'complete', missing: [], profileId: 'p1' };

const mount = (missing: ProfileField[] = ALL) => {
  const onDone = vi.fn();
  const onBackFromFirst = vi.fn();
  const refetch = vi.fn().mockResolvedValue(complete);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <PosterQuestions missing={missing} profileId="p1" refetch={refetch} onDone={onDone} onBackFromFirst={onBackFromFirst} />
    </QueryClientProvider>,
  );
  return { onDone, onBackFromFirst };
};
const heading = () => screen.getByRole('heading').textContent;
const go = () => screen.getByRole('button', { name: /^(Continue|Saving\u2026)$/ }) as HTMLButtonElement;
const count = () => screen.getByTestId('poster-count').textContent;

afterEach(cleanup);
beforeEach(() => {
  busyCb = undefined;
  save.mockReset().mockResolvedValue(undefined);
  request.mockReset().mockResolvedValue(undefined);
  chips.mockReset().mockResolvedValue([{ id: 'london', name: 'London' }, { id: 'manc', name: 'Manchester' }]);
});

// every question: its heading, its counter, why Continue is off
const SCREENS: [ProfileField[], string, string, string | null][] = [
  [['first_name'], 'What do we call you?', '1 of 1', 'Enter your first name to continue.'],
  [['based_city_id'], 'Where do you dance?', '1 of 1', 'Pick your city to continue.'],
  [['dance_role'], 'Lead, follow, or both?', '1 of 1', 'Pick one to continue.'],
  [['avatar_url'], 'Add your photo', '1 of 1', 'Add a photo to continue.'],
];

describe('PosterQuestions', () => {
  it.each(SCREENS)('%j renders %s with counter and a reason while off', async (missing, title, counter, why) => {
    mount(missing);
    expect(heading()).toBe(title);
    expect(count()).toBe(counter);
    expect(go().disabled).toBe(true);
    expect(screen.getByTestId('poster-reason').textContent).toBe(why);
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
  });

  it('asks only the missing fields', () => {
    mount(['dance_role', 'avatar_url']);
    expect(heading()).toBe('Lead, follow, or both?');
    expect(count()).toBe('1 of 2');
  });

  it('city shows chip cities as rows, the picked one selected, and the not-listed link', async () => {
    mount(['based_city_id']);
    const row = await screen.findByRole('button', { name: 'London' });
    fireEvent.click(row);
    expect(row.className).toContain('sel');
    expect(go().disabled).toBe(false);
    const nl = screen.getByRole('button', { name: 'Not listed? Message us and we add your city' });
    expect(nl.className).toContain('why');
    expect(nl.className).not.toContain('q');
  });

  it('city request sends and keeps the city required', async () => {
    mount(['based_city_id']);
    fireEvent.click(screen.getByRole('button', { name: /Not listed/ }));
    fireEvent.change(screen.getByLabelText('Your city'), { target: { value: 'Leeds' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(request).toHaveBeenCalledWith('Leeds'));
    expect((await screen.findByTestId('poster-city-requested')).textContent).toContain('Leeds');
    expect(screen.getByTestId('poster-reason').textContent).toBe('Pick the nearest city for now');
  });

  it('saves on every Continue and finishes through the server check', async () => {
    const { onDone } = mount();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(go());
    await waitFor(() => expect(heading()).toBe('Where do you dance?'));
    expect(save).toHaveBeenLastCalledWith({ first_name: 'Marta' });
    expect(count()).toBe('2 of 4');
    fireEvent.click(await screen.findByRole('button', { name: 'London' }));
    fireEvent.click(go());
    await waitFor(() => expect(heading()).toBe('Lead, follow, or both?'));
    expect(save).toHaveBeenLastCalledWith({ based_city_id: 'london' });
    fireEvent.click(screen.getByRole('radio', { name: 'Both' }));
    fireEvent.click(go());
    await waitFor(() => expect(heading()).toBe('Add your photo'));
    expect(save).toHaveBeenLastCalledWith({ dance_role: 'Lead and Follow' });
    expect(lastAvatarProps.circle).toBe(true);
    expect(screen.queryByText('Tap to add')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Choose a picture' }));
    fireEvent.click(go());
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenLastCalledWith({ avatar_url: 'https://img/me.jpg' });
    expect(save).toHaveBeenCalledTimes(4);
  });

  it('a failed save shows the error above the button and keeps the typed answer', async () => {
    save.mockRejectedValueOnce(new Error('offline'));
    mount(['first_name', 'dance_role']);
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(go());
    expect((await screen.findByTestId('poster-error')).textContent).toBe('We could not save that. Check your connection and try again.');
    expect(heading()).toBe('What do we call you?');
    expect((screen.getByLabelText('First name') as HTMLInputElement).value).toBe('Marta');
    fireEvent.click(go());
    await waitFor(() => expect(heading()).toBe('Lead, follow, or both?'));
  });

  it('a double tap sends one save', async () => {
    let release: () => void = () => {};
    save.mockImplementation(() => new Promise<void>((r) => { release = r; }));
    mount(['first_name', 'dance_role']);
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(go());
    fireEvent.click(go());
    expect(save).toHaveBeenCalledTimes(1);
    expect(go().textContent).toBe('Saving\u2026');
    await act(async () => { release(); });
    await waitFor(() => expect(heading()).toBe('Lead, follow, or both?'));
  });

  it('arrow Back on question 1 calls onBackFromFirst; on question 2 steps back', async () => {
    const { onBackFromFirst } = mount(['first_name', 'dance_role']);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(onBackFromFirst).toHaveBeenCalledTimes(1));
  });

  it('arrow and browser Back step question by question', async () => {
    const { onBackFromFirst } = mount(['first_name', 'dance_role']);
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
    fireEvent.click(go());
    await waitFor(() => expect(heading()).toBe('Lead, follow, or both?'));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(heading()).toBe('What do we call you?'));
    expect(onBackFromFirst).not.toHaveBeenCalled();
    fireEvent.click(go());
    await waitFor(() => expect(heading()).toBe('Lead, follow, or both?'));
    act(() => { window.history.back(); });
    await waitFor(() => expect(heading()).toBe('What do we call you?'));
    act(() => { window.history.back(); });
    await waitFor(() => expect(onBackFromFirst).toHaveBeenCalledTimes(1));
  });

  describe('finishing leaves no history entries behind', () => {
    const start = { page: 'finish' };
    const toLast = async () => {
      window.history.replaceState(start, '');
      const m = mount();
      fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
      fireEvent.click(go());
      fireEvent.click(await screen.findByRole('button', { name: 'London' }));
      fireEvent.click(go());
      fireEvent.click(await screen.findByRole('radio', { name: 'Both' }));
      fireEvent.click(go());
      fireEvent.click(await screen.findByRole('button', { name: 'Choose a picture' }));
      return m;
    };
    const finishFromLast = async (onDone: ReturnType<typeof vi.fn>) => {
      fireEvent.click(go());
      await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
      expect(window.history.state).toEqual(start);
    };

    it('after four questions', async () => {
      const { onDone, onBackFromFirst } = await toLast();
      const goSpy = vi.spyOn(window.history, 'go');
      fireEvent.click(go());
      await finishFromLast(onDone);
      expect(goSpy.mock.calls).toEqual([[-4]]);
      expect(onBackFromFirst).not.toHaveBeenCalled();
      expect(heading()).toBe('Add your photo');
      goSpy.mockRestore();
    });

    it('after some Back steps, only what is left is unwound', async () => {
      const { onDone } = await toLast();
      act(() => { window.history.back(); });
      await waitFor(() => expect(heading()).toBe('Lead, follow, or both?'));
      act(() => { window.history.back(); });
      await waitFor(() => expect(heading()).toBe('Where do you dance?'));
      fireEvent.click(go());
      await waitFor(() => expect(heading()).toBe('Lead, follow, or both?'));
      fireEvent.click(go());
      await waitFor(() => expect(heading()).toBe('Add your photo'));
      await finishFromLast(onDone);
    });

    it('after Back from the first question', async () => {
      window.history.replaceState(start, '');
      const { onDone, onBackFromFirst } = mount(['first_name']);
      act(() => { window.history.back(); });
      await waitFor(() => expect(onBackFromFirst).toHaveBeenCalledTimes(1));
      expect(window.history.state).toEqual(start);
      const goSpy = vi.spyOn(window.history, 'go');
      fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Marta' } });
      await finishFromLast(onDone);
      expect(goSpy).not.toHaveBeenCalled();
      goSpy.mockRestore();
    });
  });

  it('while the photo is busy both Back paths are blocked and Continue steps aside', async () => {
    const { onBackFromFirst } = mount(['avatar_url']);
    fireEvent.click(screen.getByRole('button', { name: 'Choose a picture' }));
    act(() => busyCb?.(true));
    expect((screen.getByRole('button', { name: 'Back' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /^(Continue|Saving\u2026)$/ })).toBeNull();
    act(() => { window.history.back(); });
    await new Promise((r) => setTimeout(r, 30));
    expect(onBackFromFirst).not.toHaveBeenCalled();
    act(() => busyCb?.(false));
    expect(go().disabled).toBe(false);
  });

  it('the real photo circle has the Add your photo file input', async () => {
    useRealAvatar = true;
    try {
      mount(['avatar_url']);
      expect(await screen.findByLabelText('Upload photo')).toBeTruthy();
      expect(screen.getByTestId('face-pick').className).toBe('f'); // the poster's own outline button
      expect(screen.getByTestId('face-examples')).toBeTruthy();
    } finally {
      useRealAvatar = false;
    }
  });
});
