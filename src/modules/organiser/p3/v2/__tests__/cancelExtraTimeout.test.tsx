// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: () => new Promise(() => undefined) } }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...((await orig()) as object), flags: { organiserMatchEventPage: true } }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), fetchCancellationReasons: async () => [{ key: 'no_reason', label: 'No reason' }] }));
import { NightCancelArea } from '../CancelNight';
import { SAVE_TIMEOUT_MS } from '../../../shared/venueAdd';

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('cancel a course date: the extra class check never answers', () => {
  it('stops waiting, says so and lets the person cancel', async () => {
    vi.useFakeTimers();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NightCancelArea courseDateId="o1" cancelLabel="Cancel Fri 11 Dec" eventCancelled={false} nightCancelled={false} dateLong="Friday 11 December"
          onCancelNight={async () => ({ ok: true, error: null })} onBringBack={async () => ({ ok: true, error: null })} />
      </QueryClientProvider>);
    fireEvent.click(screen.getByTestId('cancel-open'));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.getByTestId('cancel-extra').textContent).toContain('Checking');
    expect((screen.getByTestId('cancel-go') as HTMLButtonElement).disabled).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(SAVE_TIMEOUT_MS + 100));
    expect(screen.getByTestId('cancel-extra').textContent).toBe('We could not check whether an extra class will be added.');
    expect((screen.getByTestId('cancel-go') as HTMLButtonElement).disabled).toBe(false);
  });
});
