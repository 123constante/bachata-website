// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ save: vi.fn(), dancer: {} as Record<string, unknown> }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'a@b.c' } }) }));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => null }));
vi.mock('@/components/profile/AvatarUpload', () => ({ AvatarUpload: () => null }));
vi.mock('@/modules/organiser/wizard/dancerApi', () => ({
  wizardDancerQueryKey: (id: string) => ['wizard-dancer', id],
  fetchWizardDancer: async () => h.dancer,
  saveWizardDancer: (d: Record<string, unknown>) => h.save(d),
  afterDancerSave: () => undefined,
}));
import { FinishYourPage } from '../FinishYourPage';

const stored = { other_roles: [], whatsapp: '+44 7700 900123', show_whatsapp_publicly: true, bio: null, avatar_url: null, based_city_id: null };

const open = async () => {
  h.save.mockImplementation(async (d: Record<string, unknown>) => ({ ...h.dancer, ...d }));
  render(<QueryClientProvider client={new QueryClient()}><FinishYourPage /></QueryClientProvider>);
  fireEvent.click(await screen.findByTestId('finish-open'));
  fireEvent.click(await screen.findByTestId('finish-use-different'));
};
const box = () => screen.getByTestId('finish-show-contact') as HTMLInputElement;

beforeEach(() => { h.save.mockReset(); h.dancer = { ...stored }; });
afterEach(cleanup);

describe('teacher finish: stored public number, "Use a different one"', () => {
  it('unticks the box and sends show_whatsapp_publicly false', async () => {
    await open();
    expect(box().checked).toBe(false);
    fireEvent.click(screen.getByTestId('finish-about-next'));
    await waitFor(() => expect(h.save).toHaveBeenCalledTimes(1));
    expect(h.save.mock.calls[0][0]).toEqual({ show_whatsapp_publicly: false });
  });

  it('typing a new number keeps the box unticked and the payload hidden', async () => {
    await open();
    fireEvent.change(screen.getByTestId('finish-whatsapp'), { target: { value: '+44 7700 900999' } });
    expect(box().checked).toBe(false);
    fireEvent.click(screen.getByTestId('finish-about-next'));
    await waitFor(() => expect(h.save).toHaveBeenCalledTimes(1));
    expect(h.save.mock.calls[0][0]).toMatchObject({ whatsapp: '+44 7700 900999', show_whatsapp_publicly: false });
  });
});
