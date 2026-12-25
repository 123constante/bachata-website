// @vitest-environment jsdom
/** A failed (or never-sent, offline) read must not read as "No event appearances yet". */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));

import ProfileEventTimeline from '../ProfileEventTimeline';

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ProfileEventTimeline personType="teacher" personId="p1" />
      </MemoryRouter>
    </QueryClientProvider>,
  );

afterEach(() => { cleanup(); rpc.mockReset(); onlineManager.setOnline(true); });

describe('ProfileEventTimeline: a read with no answer', () => {
  it('failed read shows the error and retry reads again', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    rpc.mockResolvedValue({ data: [], error: null });
    mount();
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByText('No event appearances yet.')).toBeNull();
    fireEvent.click(retry);
    expect(await screen.findByText('No event appearances yet.')).toBeTruthy();
  });

  it('offline shows the error, not the empty state', async () => {
    onlineManager.setOnline(false);
    mount();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.queryByText('No event appearances yet.')).toBeNull();
  });
});
