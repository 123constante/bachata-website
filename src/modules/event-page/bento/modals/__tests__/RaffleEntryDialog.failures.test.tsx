// @vitest-environment jsdom
// B71/B72: a failed load or a failed send never leaves an empty step or a stuck dialog.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({
  getSupabase: vi.fn(),
  countries: vi.fn(),
  // The languages chunk fails on its first import, then loads.
  languages: vi.fn().mockImplementationOnce(() => { throw new Error('chunk failed'); }),
}));

vi.mock('@/lib/featureFlags', () => ({ flags: { raffleV2: true } }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: () => h.getSupabase() }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/lib/raffleWaVerify', () => ({
  sendWaConfirmation: vi.fn(), pollWaVerifyStatus: vi.fn(), sendPoolWaConfirm: vi.fn(), pollPoolWaStatus: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/confetti', () => ({ triggerMicroConfetti: vi.fn() }));
vi.mock('../RafflePhoneInput', () => ({
  RafflePhoneInput: ({ value, onChange }: { value: string; onChange: (e: string, v: boolean) => void }) => (
    <input data-testid="phone" value={value} onChange={() => onChange('+447700900123', true)} />
  ),
}));
vi.mock('@/modules/dancer-app/screens/edit/languages', async (load) => { h.languages(); return load(); });
vi.mock('@/constants/countries', () => ({ loadCountries: () => h.countries(), getLoadedCountries: () => [] }));
vi.mock('@/components/ui/nationality-picker', () => ({ NationalityPicker: () => <div data-testid="picker" /> }));
vi.mock('@/modules/dancer-app/screens/edit/editModel', () => ({ nationalityCodeForPick: (p: string) => p }));

import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { RaffleEntryDialog } from '../RaffleEntryDialog';
import { LanguagesStep } from '@/modules/raffle-win/profile/LanguagesStep';
import { NationalityStep } from '@/modules/raffle-win/profile/NationalityStep';

const SERVER = 'Something went wrong on our side. Try again.';
const NO_NET = 'No internet. Check your connection and try again.';
const reply = (r: unknown) => h.getSupabase.mockResolvedValue({ rpc: vi.fn(async () => r) });
const faults = {
  load: () => h.getSupabase.mockRejectedValue(new Error('Importing a module script failed.')),
  network: () => reply({ data: null, error: { message: 'TypeError: Failed to fetch' }, status: 0 }),
  server: () => reply({ data: null, error: { message: 'boom' }, status: 500 }),
};
afterEach(() => { cleanup(); h.getSupabase.mockReset(); h.countries.mockReset(); });

describe('rpcLoose never rejects', () => {
  it.each(['load', 'network', 'server'] as const)('%s fault is returned with its kind', async (kind) => {
    faults[kind]();
    await expect(rpcLoose('x')).resolves.toMatchObject({ error: { kind } });
  });

  it('a throwing rpc call is returned too', async () => {
    h.getSupabase.mockResolvedValue({ rpc: vi.fn(async () => { throw new TypeError('Load failed'); }) });
    await expect(rpcLoose('x')).resolves.toMatchObject({ error: { kind: 'network' } });
  });
});

describe('RaffleEntryDialog failed send', () => {
  it.each([['load', NO_NET], ['network', NO_NET], ['server', SERVER]] as const)(
    '%s fault: back to the form, number kept, can be closed', async (kind, words) => {
      faults[kind]();
      const onOpenChange = vi.fn();
      const { toast } = await import('sonner');
      vi.mocked(toast.error).mockClear();
      render(<RaffleEntryDialog open onOpenChange={onOpenChange} eventId="e" consentVersion="v2" onSubmitted={vi.fn()} />);
      fireEvent.change(await screen.findByTestId('phone'), { target: { value: '1' } });
      fireEvent.click(screen.getByRole('button', { name: /Enter raffle/i }));
      await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith(words));
      expect((screen.getByTestId('phone') as HTMLInputElement).value).toBe('+447700900123');
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
});

const chrome = { index: 0, total: 1, intro: null, night: null, onBack: vi.fn(), onBackToPick: vi.fn() };

describe('LanguagesStep failed list', () => {
  it('shows the failed state, keeps the typed search, and Try again brings the list', async () => {
    render(<LanguagesStep value={[]} onChange={vi.fn()} onContinue={vi.fn()} chrome={chrome} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'spa' } });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('spa');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Spanish' })).toBeTruthy();
    expect(h.languages).toHaveBeenCalledTimes(2);
  });
});

describe('NationalityStep failed list', () => {
  it('shows the failed state, and Try again brings the picker back', async () => {
    h.countries.mockRejectedValueOnce(new Error('chunk failed')).mockResolvedValue([]);
    render(<NationalityStep value="" onChange={vi.fn()} onContinue={vi.fn()} chrome={chrome} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('picker')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(h.countries).toHaveBeenCalledTimes(2);
  });
});
