// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ on: true, rpc: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<object>()), flags: new Proxy({}, { get: (_t, k) => (k === 'organiserMatchEventPage' ? h.on : false) }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));

import { SeriesSwitchCard } from '../RaffleParts';

afterEach(cleanup);
const read = { ok: true, series_id: 's1', series_raffle_enabled: false, can_edit: true, view_only_reason: null, nights: [], series_raffle_locked: true };

describe.each([true, false])('admin-locked raffle, flag %s', (on) => {
  it('note vs chip', async () => {
    h.on = on;
    h.rpc.mockResolvedValue({ data: read, error: null });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SeriesSwitchCard seriesId="s1" /></QueryClientProvider>);
    await screen.findByTestId('raffle-series-switch');
    expect(!!screen.queryByTestId('raffle-series-chip')).toBe(!on);
    const note = screen.queryByText('Switched off by Bachata Calendar. Message us to change this.');
    expect(!!note).toBe(on);
    if (note) expect(note.className).toContain('p3-note');
  });
});
