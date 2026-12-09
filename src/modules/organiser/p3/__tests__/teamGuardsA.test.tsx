// @vitest-environment jsdom
// organiserTeamGuardsA: P384 raffle series switch (manager/contributor) + P376 live ticket editor (team member).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), upsert: vi.fn(), stripe: vi.fn(), off: { v: false } }));
vi.mock('../tickets/data', async (orig) => {
  const m = await orig<typeof import('../tickets/data')>();
  return { ...m, useStartOnboarding: (...a: Parameters<typeof m.useStartOnboarding>) => ({ ...m.useStartOnboarding(...a), switchedOff: h.off.v || m.useStartOnboarding(...a).switchedOff }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('../../tickets/ticketsApi', async (orig) => ({
  ...(await orig<object>()),
  upsertTicketType: (...a: unknown[]) => h.upsert(...a),
  fetchStripeAccount: (...a: unknown[]) => h.stripe(...a),
}));

import { flags } from '@/lib/featureFlags';
import { SeriesSwitchCard } from '../events/raffle/RaffleParts';
import { parseRead } from '../events/raffle/raffleModel';
import { TicketEditorForm, type EditorFormProps, PAY_BLOCK_LIVE, PAY_TITLE_ASK_OWNER, PAY_LINE_ASK_OWNER_LIVE } from '../tickets3/TicketEditor';

const mut = flags as { organiserTeamGuardsA: boolean };
const flagWas = mut.organiserTeamGuardsA;
const audWas = (flags as { raffleAudience: boolean }).raffleAudience;
const navShare = Object.getOwnPropertyDescriptor(navigator, 'share');
const navClip = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
beforeEach(() => { mut.organiserTeamGuardsA = true; window.localStorage.clear(); h.off.v = false; h.rpc.mockReset(); h.upsert.mockReset().mockResolvedValue({ ok: true, id: 'n1' }); h.stripe.mockReset().mockResolvedValue({ charges_enabled: false, details_submitted: false }); });
afterEach(() => {
  cleanup(); mut.organiserTeamGuardsA = flagWas; (flags as { raffleAudience: boolean }).raffleAudience = audWas;
  for (const [k, d] of [['share', navShare], ['clipboard', navClip]] as const) { if (d) Object.defineProperty(navigator, k, d); else delete (navigator as unknown as Record<string, unknown>)[k]; }
});

const read = (over: Record<string, unknown> = {}) => ({ ok: true, series_id: 's1', series_raffle_enabled: true, can_edit: true, view_only_reason: null, nights: [], ...over });
const wrapRaffle = (data: unknown) => {
  h.rpc.mockImplementation(() => Promise.resolve({ data, error: null }));
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SeriesSwitchCard seriesId="s1" /></QueryClientProvider>);
  return screen.findByTestId('raffle-series-switch') as Promise<HTMLButtonElement>;
};

describe('P384 raffle series switch', () => {
  it('parseRead reads role (string or null)', () => {
    const r = (d: unknown) => { const x = parseRead(d); return x.kind === 'ok' ? x.read.role : 'refused'; };
    expect(r(read({ role: 'manager' }))).toBe('manager');
    expect(r(read())).toBeNull();
  });
  for (const role of ['manager', 'contributor']) {
    it(`${role}: switch disabled and owner note shown`, async () => {
      const sw = await wrapRaffle(read({ role }));
      expect(sw.disabled).toBe(true);
      expect(screen.getByTestId('raffle-series-owner-only').textContent).toBe('Only an owner can switch this. Ask an owner.');
    });
  }
  for (const role of ['owner', 'admin', null]) {
    it(`${role}: unchanged (usable, no note)`, async () => {
      const sw = await wrapRaffle(read({ role }));
      expect(sw.disabled).toBe(false);
      expect(screen.queryByTestId('raffle-series-owner-only')).toBeNull();
    });
  }
  it('flag off: manager unchanged', async () => {
    mut.organiserTeamGuardsA = false;
    const sw = await wrapRaffle(read({ role: 'manager' }));
    expect(sw.disabled).toBe(false);
    expect(screen.queryByTestId('raffle-series-owner-only')).toBeNull();
  });
});

const base = (o: Partial<EditorFormProps> = {}): EditorFormProps => ({
  organiserId: 'o1', seriesId: 's1', seriesName: 'Ritmo Fridays', seriesLive: true, oneOff: false, type: null, basePence: 0, steps: [], sold: 0, soldMax: 0, soldKnown: true, readOnly: false, onBack: vi.fn(), role: 'manager', ...o,
});
const show = (o: Partial<EditorFormProps> = {}) => {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketEditorForm {...base(o)} /></MemoryRouter></QueryClientProvider>);
};
const fill = async () => {
  fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Door' } });
  fireEvent.change(screen.getByTestId('t-price'), { target: { value: '10' } });
  await screen.findByTestId('t-pay');
};
const TEXT = 'Can you connect payments, so we can sell tickets for Ritmo Fridays?';
const setNav = (k: 'share' | 'clipboard', v: unknown) => Object.defineProperty(navigator, k, { value: v, configurable: true });

describe('raffle audience buttons', () => {
  const aud = async (role: string | null) => {
    (flags as { raffleAudience: boolean }).raffleAudience = true;
    await wrapRaffle(read({ role, audience: 'new_only' }));
    return screen.findByTestId('raffle-audience-anyone') as Promise<HTMLButtonElement>;
  };
  for (const role of ['manager', 'contributor', 'staff']) {
    it(`${role}: audience buttons disabled`, async () => { expect((await aud(role)).disabled).toBe(true); });
  }
  for (const role of ['owner', 'admin', null]) {
    it(`${role}: audience buttons usable`, async () => { expect((await aud(role)).disabled).toBe(false); });
  }
  it('flag off: manager audience unchanged', async () => {
    mut.organiserTeamGuardsA = false;
    expect((await aud('manager')).disabled).toBe(false);
  });
});

describe('P376 live ticket editor, team member', () => {
  it('no Save; card asks the owner; share gets the exact text; typed input stays', async () => {
    const share = vi.fn().mockResolvedValue(undefined); setNav('share', share);
    show(); await fill();
    expect(screen.queryByTestId('t-save')).toBeNull();
    expect(screen.getByTestId('t-pay').textContent).toContain(PAY_TITLE_ASK_OWNER);
    expect(screen.getByTestId('t-pay-line').textContent).toBe(PAY_LINE_ASK_OWNER_LIVE);
    fireEvent.click(screen.getByTestId('t-pay-send'));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ text: TEXT }));
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Door');
    expect(screen.queryByTestId('t-pay-copied')).toBeNull();
  });
  it('cancelled share shows nothing', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('x', 'AbortError')); setNav('share', share);
    show(); await fill();
    fireEvent.click(screen.getByTestId('t-pay-send'));
    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(screen.queryByTestId('t-pay-copied')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('no navigator.share: clipboard then Message copied', async () => {
    setNav('share', undefined);
    const writeText = vi.fn().mockResolvedValue(undefined); setNav('clipboard', { writeText });
    show(); await fill();
    fireEvent.click(screen.getByTestId('t-pay-send'));
    expect((await screen.findByTestId('t-pay-copied')).textContent).toBe('Message copied');
    expect(writeText).toHaveBeenCalledWith(TEXT);
  });
  it('owner: Connect and Save, no send button', async () => {
    show({ role: 'owner' }); await fill();
    expect(screen.getByTestId('t-pay-connect')).toBeTruthy();
    expect(screen.getByTestId('t-save')).toBeTruthy();
    expect(screen.queryByTestId('t-pay-send')).toBeNull();
  });
  it('not live (hold path): Save stays', async () => {
    show({ seriesLive: false }); await fill();
    expect(screen.getByTestId('t-save')).toBeTruthy();
    expect(screen.queryByTestId('t-pay-send')).toBeNull();
  });
  it('flag off: Save shown and answers PAY_BLOCK_LIVE', async () => {
    mut.organiserTeamGuardsA = false;
    show(); await fill();
    expect(screen.queryByTestId('t-pay-send')).toBeNull();
    fireEvent.click(screen.getByTestId('t-save'));
    expect(await screen.findByText(PAY_BLOCK_LIVE)).toBeTruthy();
    expect(h.upsert).not.toHaveBeenCalled();
  });
});

describe('P376 manager in states where the owner cannot act', () => {
  it('switched off: own card, no send, no Save', async () => {
    h.off.v = true;
    show(); await fill();
    expect(screen.getByTestId('t-pay-line').textContent).toBe('Payments are not available right now.');
    expect(screen.queryByTestId('t-pay-send')).toBeNull();
    expect(screen.queryByTestId('t-save')).toBeNull();
  });
  it('waiting: Stripe-checking card, no send, no Save', async () => {
    h.stripe.mockResolvedValue({ charges_enabled: false, details_submitted: true });
    show(); await fill();
    expect((await screen.findByText('Stripe is checking your details'))).toBeTruthy();
    expect(screen.queryByTestId('t-pay-send')).toBeNull();
    expect(screen.queryByTestId('t-save')).toBeNull();
  });
  it('started: ask-owner card, no Save', async () => {
    h.stripe.mockResolvedValue({ charges_enabled: false, details_submitted: false });
    show(); await fill();
    expect(screen.getByTestId('t-pay-send')).toBeTruthy();
    expect(screen.queryByTestId('t-save')).toBeNull();
  });
  it('no share, no clipboard: shows the message text', async () => {
    setNav('share', undefined); setNav('clipboard', undefined);
    show(); await fill();
    fireEvent.click(screen.getByTestId('t-pay-send'));
    expect((await screen.findByTestId('t-pay-copied')).textContent).toBe(TEXT);
  });
  it('empty series name falls back to "our event"', async () => {
    setNav('share', undefined); setNav('clipboard', undefined);
    show({ seriesName: '' }); await fill();
    fireEvent.click(screen.getByTestId('t-pay-send'));
    expect((await screen.findByTestId('t-pay-copied')).textContent).toContain('for our event?');
  });
});
