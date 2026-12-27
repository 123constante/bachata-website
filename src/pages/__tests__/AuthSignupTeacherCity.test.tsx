// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, auth: { signInWithOtp: vi.fn() } } }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/ui/city-picker', () => ({
  CityPicker: ({ anyCity }: { anyCity?: boolean }) => <div data-testid="city" data-any={String(!!anyCity)} />,
}));

import Auth from '../Auth';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

beforeEach(() => {
  installJsdomPolyfills();
  document.elementFromPoint = () => null;
  localStorage.clear();
  sessionStorage.clear();
  rpc.mockReset().mockResolvedValue({ data: null, error: { message: 'x', code: '42501' } });
});
afterEach(cleanup);

const reachCity = (teacher: boolean) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/auth?mode=signup']}><Routes><Route path="/auth" element={<Auth />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  );
  if (teacher) fireEvent.click(screen.getByRole('button', { name: /^Teacher\b/i }));
  fireEvent.click(screen.getByRole('button', { name: /^continue$/i }));
  return screen.findByTestId('city');
};

describe('sign-up City picker anyCity', () => {
  it('Teacher ticked: anyCity', async () => {
    expect((await reachCity(true)).dataset.any).toBe('true');
  });
  it('no Teacher: no anyCity', async () => {
    expect((await reachCity(false)).dataset.any).toBe('false');
  });
});
