// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), functions: { invoke: vi.fn() } } }));
const state = vi.hoisted(() => ({ isError: false }));
const row = (id: string, name: string, city: string | null) => ({ id, name, neighbourhood: null, city_name: city, address: null, postcode: null });
vi.mock('../../../shared/publicVenues', async (orig) => ({
  ...(await orig<typeof import('../../../shared/publicVenues')>()),
  useVenueOptions: () => ({
    data: state.isError ? undefined : [row('v1', 'Ritmo Club', 'London'), row('v2', "O'Neill's Bar", null)],
    isPending: false, isError: state.isError, refetch: vi.fn(),
  }),
}));

import { VenueSheet } from '../sheets';
import { AddVenueButton, addVenueLabel } from '../../../shared/AddVenueButton';
import { setVenueSaveInFlight } from '../../../shared/venueAdd';

afterEach(() => { cleanup(); setVenueSaveInFlight(false); vi.unstubAllEnvs(); state.isError = false; });

const mount = () => render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><VenueSheet onPick={vi.fn()} onClose={vi.fn()} /></QueryClientProvider></MemoryRouter>);
const type = (v: string) => fireEvent.change(screen.getByTestId('p3-new-venue-search'), { target: { value: v } });
const before = (a: HTMLElement, b: HTMLElement) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

type Case = { name: string; term: string; error?: boolean; saving?: boolean };
const CASES: Case[] = [
  { name: 'empty search', term: '' },
  { name: 'matches', term: 'ritmo' },
  { name: 'no match', term: '  Salsa Bar Leeds ' },
  { name: 'venues error', term: '', error: true },
  { name: 'save in flight', term: '', saving: true },
];

describe.each([false, true])('new-event VenueSheet, top flag %s', (on) => {
  it.each(CASES)('$name', (c) => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true');
    vi.stubEnv('VITE_ENABLE_VENUE_ADD_TOP', on ? 'true' : 'false');
    state.isError = !!c.error;
    mount();
    if (c.term) type(c.term);
    if (c.saving) act(() => setVenueSaveInFlight(true));
    const btn = screen.queryByTestId('p3-new-venue-add') as HTMLButtonElement | null;
    const hasMatches = c.term === 'ritmo';
    if (on) {
      expect(btn).toBeTruthy();
      expect(btn!.disabled).toBe(!!c.saving);
      expect(btn!.textContent).toBe(c.saving ? 'Saving your last venue\u2026' : c.term.trim() && !hasMatches && !c.error ? `+ Add ${c.term.trim()}` : '+ Add a new venue');
      expect(before(screen.getByTestId('p3-new-venue-search'), btn!)).toBe(true);
      const list = screen.queryByTestId('p3-new-venue-list') ?? screen.queryByTestId('p3-new-venue-none') ?? screen.queryByTestId('p3-new-venue-error');
      expect(list).toBeTruthy();
      expect(before(btn!, list!)).toBe(true);
      if (c.name === 'no match') {
        expect(screen.getByTestId('p3-new-venue-none').textContent).toBe('No venue called Salsa Bar Leeds.');
        expect(screen.queryByTestId('p3-new-venue-help')).toBeNull();
      }
    } else {
      // Exactly as main: bottom button after matches, button inside the no-match card, none in the error state.
      if (c.error) expect(btn).toBeNull();
      else {
        expect(btn).toBeTruthy();
        expect(btn!.textContent).toBe(c.saving ? 'Saving your last venue\u2026' : 'Not listed? Add it');
        if (hasMatches || c.name === 'save in flight' || c.name === 'empty search') expect(before(screen.getByTestId('p3-new-venue-list'), btn!)).toBe(true);
        else expect(screen.getByTestId('p3-new-venue-none').contains(btn)).toBe(true);
      }
    }
  });
});

it('top flag on but venue add off: sheet is as on main', () => {
  vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'false');
  vi.stubEnv('VITE_ENABLE_VENUE_ADD_TOP', 'true');
  mount();
  expect(screen.queryByTestId('p3-new-venue-add')).toBeNull();
});

it('tap opens the add sheet', () => {
  vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true');
  vi.stubEnv('VITE_ENABLE_VENUE_ADD_TOP', 'true');
  mount();
  fireEvent.click(screen.getByTestId('p3-new-venue-add'));
  expect(screen.getByTestId('venue-add-box')).toBeTruthy();
});

describe('AddVenueButton words', () => {
  it.each([
    ['', true, false, '+ Add a new venue'],
    ['   ', false, false, '+ Add a new venue'],
    ['rit', true, false, '+ Add a new venue'],
    ['  Salsa Bar Leeds ', false, false, '+ Add Salsa Bar Leeds'],
    ["O'Neill's", false, false, "+ Add O'Neill's"],
    ['zzz', false, true, 'Saving your last venue\u2026'],
  ])('%j matches=%s saving=%s', (term, m, s, out) => {
    expect(addVenueLabel(term, m, s)).toBe(out);
    render(<AddVenueButton term={term} hasMatches={m} saving={s} onClick={vi.fn()} testId="b" />);
    const b = screen.getByTestId('b') as HTMLButtonElement;
    expect(b.textContent).toBe(out);
    expect(b.disabled).toBe(s);
    expect(b.style.minHeight).toBe('48px');
    expect(b.style.border).toContain('2px solid');
  });
});
