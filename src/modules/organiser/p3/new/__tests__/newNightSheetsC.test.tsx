// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useState } from 'react';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), functions: { invoke: vi.fn() } } }));
vi.mock('../../../shared/publicVenues', async (orig) => ({
  ...(await orig<typeof import('../../../shared/publicVenues')>()),
  useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Ritmo Club', neighbourhood: 'Soho', city_name: 'London', address: null, postcode: null }], isPending: false, isError: false }),
}));

import { NewNightSheets } from '../newNightSheets';
import { blankCreate, type CreateDraft } from '../model';
import type { SheetId } from '../NewNightPage';

afterEach(cleanup);

let last: CreateDraft;
let writes = 0;
function Host({ id, init }: { id: SheetId; init?: Partial<CreateDraft> }) {
  const [d, setD] = useState<CreateDraft>({ ...blankCreate('one_date', 'sid'), ...init });
  const [open, setOpen] = useState<SheetId | null>(id);
  last = d;
  return <NewNightSheets sheet={open} draft={d} commit={(f) => { writes += 1; setD(f); }} close={() => setOpen(null)} today="2026-11-02" />;
}
const go = (id: SheetId, init?: Partial<CreateDraft>) => {
  writes = 0;
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Host id={id} init={init} /></MemoryRouter></QueryClientProvider>);
};
const type = (tid: string, value: string) => fireEvent.change(screen.getByTestId(tid), { target: { value } });

describe('Session sheet', () => {
  it('Add it writes one session with its type, name, times and level', () => {
    go('session', { sessions: [] });
    fireEvent.click(screen.getByTestId('nns-type-masterclass'));
    type('nns-sess-title', 'Salsa footwork');
    type('nns-sess-start', '19:00');
    type('nns-sess-end', '20:00');
    fireEvent.click(screen.getByText('Beginner'));
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.sessions).toHaveLength(1);
    expect(last.sessions[0]).toMatchObject({ type: 'masterclass', title: 'Salsa footwork', start: '19:00', end: '20:00', levels: ['beginner'] });
    expect(screen.queryByTestId('nns-sheet-session')).toBeNull();
  });
  it('an empty end is allowed', () => {
    go('session', { sessions: [] });
    type('nns-sess-start', '21:00');
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.sessions[0]).toMatchObject({ start: '21:00', end: '' });
  });
  it('no start: says so, writes nothing, keeps what was typed', () => {
    go('session', { sessions: [] });
    type('nns-sess-title', 'Keep me');
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(screen.getByTestId('nns-sess-nostart')).toBeTruthy();
    expect(writes).toBe(0);
    expect((screen.getByTestId('nns-sess-title') as HTMLInputElement).value).toBe('Keep me');
  });
  it('an end before the start blocks Add it', () => {
    go('session', { sessions: [] });
    type('nns-sess-start', '20:00');
    type('nns-sess-end', '19:00');
    expect(screen.getByTestId('nns-sess-bad')).toBeTruthy();
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(writes).toBe(0);
  });
  it('an end after midnight (before 06:00) is fine', () => {
    go('session', { sessions: [] });
    type('nns-sess-start', '22:00');
    type('nns-sess-end', '02:00');
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.sessions[0].end).toBe('02:00');
  });
  it('Close discards; the draft is untouched', () => {
    go('session');
    const before = last;
    type('nns-sess-start', '19:00');
    fireEvent.click(screen.getByTestId('nns-close'));
    expect(writes).toBe(0);
    expect(last).toBe(before);
  });
  it('replaces untouched blank sessions, keeps edited ones', () => {
    const kept = { type: 'party', title: 'Late', start: '22:00', end: '', levels: [], roomId: null };
    go('session', { sessions: [{ type: 'class', title: 'Class', start: '', end: '', levels: [], roomId: null }, kept] });
    type('nns-sess-start', '19:00');
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.sessions.map((s) => s.start)).toEqual(['22:00', '19:00']);
  });
  it('a party has no level row', () => {
    go('session');
    fireEvent.click(screen.getByTestId('nns-type-party'));
    expect(screen.queryByText('Beginner')).toBeNull();
  });
});

describe('Place sheet', () => {
  it('shows the three ways in, and Now: when a venue is set', () => {
    go('place', { venue: { id: 'v9', name: 'The Vaults', place: 'Soho', cityName: 'London' } });
    expect(screen.getByTestId('nns-how-name').textContent).toBe('Venue name');
    expect(screen.getByTestId('nns-how-postcode').textContent).toBe('Postcode');
    expect(screen.getByTestId('nns-how-link').textContent).toBe('Google Maps link');
    expect(screen.getByTestId('nns-place-now').textContent).toContain('The Vaults');
  });
  it('Back closes with no write', () => {
    go('place');
    fireEvent.click(screen.getByTestId('nns-place-back'));
    expect(writes).toBe(0);
    expect(screen.queryByTestId('nns-sheet-place')).toBeNull();
  });
  it('a way in opens the existing find flow and picking a listed venue writes the draft', async () => {
    go('place');
    fireEvent.click(screen.getByTestId('nns-how-name'));
    expect(screen.getByTestId('nns-place-flow')).toBeTruthy();
    fireEvent.change(screen.getByTestId('venue-add-box'), { target: { value: 'ritmo' } });
    fireEvent.click(await screen.findByText('Ritmo Club'));
    expect(last.venue).toMatchObject({ id: 'v1', name: 'Ritmo Club' });
    expect(screen.queryByTestId('nns-sheet-place')).toBeNull();
  });
});
