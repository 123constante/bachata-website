// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { ORGANISER_AREA_HOME_PATH } from '@/lib/accountRouting';

const h = vi.hoisted(() => ({ rpc: vi.fn(), own: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: h.own }));
vi.mock('@/components/profile/AvatarUpload', () => ({ AvatarUpload: () => null }));
import AboutYouScreen from '../AboutYouScreen';

const Where = () => <output data-testid="where">{useLocation().pathname}</output>;
const mount = (props: { onBack?: () => void } = { onBack: () => undefined }) => render(
  <MemoryRouter initialEntries={['/claim/x']}><AboutYouScreen userId="u1" signInEmail="a@b.co" onSaved={vi.fn()} onSkip={vi.fn()} {...props} /><Where /></MemoryRouter>);
const later = () => fireEvent.click(screen.getByTestId('about-you-later'));
const name = () => screen.getByTestId('about-you-name') as HTMLInputElement;
const where = () => screen.getByTestId('where').textContent;
const refuse = (reason: string) => h.rpc.mockResolvedValue({ data: { ok: false, reason }, error: null });
afterEach(() => { cleanup(); h.rpc.mockReset(); h.own.mockReset(); });

it('hunt_w3_b91_fixed: finish later saves what was typed, then leaves', async () => {
  h.rpc.mockResolvedValue({ data: { ok: true }, error: null });
  mount();
  fireEvent.change(name(), { target: { value: 'Ana' } });
  fireEvent.click(screen.getByTestId('about-you-use-email'));
  later();
  await waitFor(() => expect(where()).toBe(ORGANISER_AREA_HOME_PATH));
  expect(h.rpc).toHaveBeenCalledWith('save_my_about_you_v1', expect.objectContaining({ p_first_name: 'Ana', p_email: 'a@b.co' }));
});
it('hunt_w3_b91_fixed: nothing typed: leaves without a save', async () => {
  mount(); later();
  await waitFor(() => expect(where()).toBe(ORGANISER_AREA_HOME_PATH));
  expect(h.rpc).not.toHaveBeenCalled();
});
it('hunt_w3_b91_fixed: only a name typed: the name is saved by its own write, then leaves', async () => {
  refuse('invalid_photo');
  mount(); fireEvent.change(name(), { target: { value: 'Ana' } }); later();
  await waitFor(() => expect(where()).toBe(ORGANISER_AREA_HOME_PATH));
  expect(h.own).toHaveBeenCalledWith({ first_name: 'Ana' });
});
it('hunt_w3_b91_fixed: an email the server cannot take yet: stays, says why, keeps it', async () => {
  refuse('invalid_photo');
  mount(); fireEvent.click(screen.getByTestId('about-you-use-email')); later();
  expect((await screen.findByTestId('about-you-error-photo')).textContent).toBe('Please add a photo of yourself.');
  expect((screen.getByTestId('about-you-email') as HTMLInputElement).value).toBe('a@b.co');
  expect(where()).toBe('/claim/x');
});
it('hunt_w3_b91_fixed: no signal: says so, Try again brings the typed name back', async () => {
  h.rpc.mockRejectedValue(new TypeError('Failed to fetch'));
  mount(); fireEvent.change(name(), { target: { value: 'Ana' } }); later();
  fireEvent.click(await screen.findByTestId('about-you-try-again'));
  expect(name().value).toBe('Ana');
  expect(where()).toBe('/claim/x');
});
it('hunt_w3_b91_fixed: a host with no screen before this one shows no Back', () => {
  mount({}); expect(screen.queryByTestId('about-you-back')).toBeNull();
});
