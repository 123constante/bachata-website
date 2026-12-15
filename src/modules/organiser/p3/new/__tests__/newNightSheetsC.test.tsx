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
    fireEvent.click(screen.getByText('Improver'));
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.sessions).toHaveLength(1);
    expect(last.sessions[0]).toMatchObject({ type: 'masterclass', title: 'Salsa footwork', start: '19:00', end: '20:00', levels: ['improver'] });
    expect(screen.queryByTestId('nns-sheet-session')).toBeNull();
  });
  it.each([
    ['start with no end', 'Keep', '21:00', '', 'Add the end time.'],
    ['23:00 to 23:02', 'Keep', '23:00', '23:02', null],
    ['07:00 to 05:30', 'Keep', '07:00', '05:30', null],
    ['a name with <', 'a<b', '19:00', '20:00', null],
  ])('%s: reason shown, draft unchanged, typed values kept', (_n, title, st, en, msg) => {
    go('session', { sessions: [] });
    type('nns-sess-title', title);
    type('nns-sess-start', st);
    if (en) type('nns-sess-end', en);
    fireEvent.click(screen.getByTestId('nns-done'));
    const why = screen.queryByTestId('nns-sess-problem') ?? screen.queryByTestId('nns-sess-bad');
    expect(why?.textContent).toBeTruthy();
    if (msg) expect(why?.textContent).toBe(msg);
    expect(writes).toBe(0);
    expect(last.sessions).toHaveLength(0);
    expect((screen.getByTestId('nns-sess-title') as HTMLInputElement).value).toBe(title);
    expect((screen.getByTestId('nns-sess-start') as HTMLInputElement).value).toBe(st);
    expect((screen.getByTestId('nns-sess-end') as HTMLInputElement).value).toBe(en);
  });
  it('a titled untimed session survives Add it', () => {
    const titled = { type: 'class', title: 'Open floor', start: '', end: '', levels: [], roomId: null };
    go('session', { sessions: [titled] });
    type('nns-sess-start', '19:00');
    type('nns-sess-end', '20:00');
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.sessions.map((s) => s.title)).toEqual(['Open floor', 'Class']);
  });
  it('level takes one pick', () => {
    go('session');
    fireEvent.click(screen.getByText('Beginner'));
    fireEvent.click(screen.getByText('Improver'));
    expect(screen.getByText('Beginner').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Improver').getAttribute('aria-pressed')).toBe('true');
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
    type('nns-sess-end', '20:00');
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.sessions.map((s) => s.start)).toEqual(['22:00', '19:00']);
  });
  it.each(['one_date', 'monthly', 'class_party'] as const)('%s: the page\'s own starting rows leave no blank row after Add it', (kind) => {
    writes = 0;
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Host id="session" init={blankCreate(kind, 'sid')} /></MemoryRouter></QueryClientProvider>);
    type('nns-sess-start', '19:00');
    type('nns-sess-end', '20:00');
    fireEvent.click(screen.getByTestId('nns-done'));
    expect(last.sessions.length).toBeGreaterThan(0);
    expect(last.sessions.filter((x) => !x.start && !x.end && !(x.people ?? []).length && !(x.levels ?? []).length)).toEqual([]);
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
