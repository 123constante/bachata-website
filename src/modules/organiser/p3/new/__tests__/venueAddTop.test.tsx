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
import { findVenueRow } from '../../__tests__/pickVenue';

afterEach(() => { cleanup(); setVenueSaveInFlight(false); vi.unstubAllEnvs(); state.isError = false; });

const mount = () => render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><VenueSheet onPick={vi.fn()} onClose={vi.fn()} /></QueryClientProvider></MemoryRouter>);
const type = (v: string) => fireEvent.change(screen.getByTestId('vf-input'), { target: { value: v } });
const before = (a: HTMLElement, b: HTMLElement) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

type Case = { name: string; term: string; error?: boolean; saving?: boolean };
const CASES: Case[] = [
  { name: 'empty search', term: '' },
  { name: 'matches', term: 'ritmo' },
  { name: 'no match', term: '  Salsa Bar Leeds ' },
  { name: 'venues error', term: '', error: true },
  { name: 'save in flight', term: '', saving: true },
];

// The new-event sheet is the "Find it by" search now: with venue add off it has no link lookup and no add; the top switch changes nothing.
describe.each([['false', 'false'], ['true', 'false'], ['false', 'true'], ['true', 'true']])('new-event VenueSheet, venue add %s, top flag %s', (add, top) => {
  it.each(CASES)('$name', async (c) => {
    vi.stubEnv('VITE_ENABLE_VENUE_ADD', add);
    vi.stubEnv('VITE_ENABLE_VENUE_ADD_TOP', top);
    state.isError = !!c.error;
    mount();
    if (c.saving) act(() => setVenueSaveInFlight(true));
    for (const how of ['name', 'postcode']) expect((screen.getByTestId(`vf-how-${how}`) as HTMLButtonElement).disabled).toBe(false);
    expect(!!screen.queryByTestId('vf-how-link')).toBe(add === 'true');
    expect(screen.getByTestId('p3-new-venue-skip').textContent).toBe('Skip for now');
    expect(!!screen.queryByTestId('p3-venues-retry')).toBe(!!c.error);
    if (c.error) return;
    fireEvent.click(screen.getByTestId('vf-how-name'));
    type(c.term);
    fireEvent.click(screen.getByTestId('vf-go'));
    if (!c.term) { expect(await screen.findByTestId('vf-type-first')).toBeTruthy(); return; }
    if (c.name === 'matches') {
      const rows = await screen.findAllByTestId('vf-row');
      if (add === 'true') expect(before(screen.getByTestId('vf-results'), screen.getByTestId('vf-none'))).toBe(true);
      else expect(screen.queryByTestId('vf-none')).toBeNull();
      expect(rows[0].textContent).toContain('Ritmo Club');
    } else {
      // nothing listed and no map answer: a plain line, and the typed name stays in the box
      expect(await screen.findByTestId('vf-error')).toBeTruthy();
      expect((screen.getByTestId('vf-input') as HTMLInputElement).value).toBe(c.term);
    }
  });
});

it('"None of these" opens the add sheet', async () => {
  vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true');
  mount();
  await findVenueRow('ritmo', /Ritmo/);
  fireEvent.click(screen.getByTestId('vf-none'));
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
