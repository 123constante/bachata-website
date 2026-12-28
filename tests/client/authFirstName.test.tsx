// @vitest-environment jsdom
/** The one first-name rule on the /auth create-account form. The Supabase client is mocked. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

// The sign-in paths take the QueryClient (the self-claim invalidates the persona caches).
const WithQueryClient = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

const rpc = vi.hoisted(() => vi.fn());
const signInWithOtp = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc, auth: { signInWithOtp } },
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/ui/city-picker', () => ({
  CityPicker: ({ onChange }: { onChange: (id: string, city: { name: string }) => void }) => (
    <button type="button" onClick={() => onChange('city-1', { name: 'Madrid' })}>Pick city</button>
  ),
}));

import Auth from '@/pages/Auth';
import { installJsdomPolyfills } from './jsdomPolyfills';

beforeEach(() => {
  installJsdomPolyfills();
  document.elementFromPoint = () => null;
  localStorage.clear();
  // The code step is kept over a reload in sessionStorage (D7): each test starts on the form.
  sessionStorage.clear();
  rpc.mockReset().mockResolvedValue({ data: null, error: { message: 'permission denied', code: '42501' } });
  signInWithOtp.mockReset().mockResolvedValue({ data: {}, error: null });
  toast.mockReset();
});
afterEach(cleanup);

const toDetails = async (name: string) => {
  render(<MemoryRouter initialEntries={['/auth?mode=signup&userType=dancer']}><Routes><Route path="/auth" element={<Auth />} /></Routes></MemoryRouter>, { wrapper: WithQueryClient });
  fireEvent.click(screen.getByRole('button', { name: /^continue$/i }));
  fireEvent.change(await screen.findByLabelText(/first name/i), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Pick city' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Leader' }));
};

it.each([
  ['', 'First name is required.'],
  ['Al', 'First name needs at least 3 letters.'],
  ['x'.repeat(41), 'First name can be 40 characters at most.'],
])('"%s" does not go on and says why', async (name, why) => {
  await toDetails(name);
  fireEvent.click(screen.getByRole('button', { name: /^continue$/i }));
  expect(await screen.findByText(why)).toBeTruthy();
  expect((screen.getByLabelText(/first name/i) as HTMLInputElement).value).toBe(name);
  expect(screen.queryByLabelText(/^email$/i)).toBeNull();
});

it('a good name is sent tidied', async () => {
  await toDetails('  Ana   Maria ');
  const cont = screen.queryByRole('button', { name: /^continue$/i });
  if (cont) fireEvent.click(cont);
  fireEvent.change(await screen.findByLabelText(/^email$/i), { target: { value: 'sam@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: /email me a link/i }));
  await waitFor(() => expect(signInWithOtp).toHaveBeenCalledTimes(1));
  expect(signInWithOtp.mock.calls[0][0].options.data).toMatchObject({ first_name: 'Ana Maria' });
});
