// @vitest-environment jsdom
// Venues in any country, signed in: the save payload, town_needed on add and edit, and price lists in any currency.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn(), row: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: h.rpc, functions: { invoke: h.invoke }, auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: h.row, error: null }) }) }) }),
} }));
vi.mock('../VenueMiniMap', () => ({ default: () => <div /> }));

import type { EventWorkspace } from '../../events/eventModel';
import { currencyChoices, newPriceRow, nextCurrency, priceLabel, priceRows, pricesCommand, pricesLock } from '../../events/seriesExtras';
import { VenueFix, VenueFlow } from '../VenueFlow';
import { currencyOfCountry, currencyTyped } from '../currencies';
import { typedAbroad, ukHit, whereOf } from '../towns';
import { pickTown } from '../venueAdd';
import { cardFromMap, editFact, newVenueDraft, venuePayload, type OwnVenue } from '../venueLookup';

const MUMBAI = { town_key: 'geo:1275339', town_name: 'Mumbai', country_code: 'IN', country_name: 'India', big_city: null, city_id: null };
let saves: unknown[];
const saveCalls = () => h.rpc.mock.calls.filter(([fn]) => fn === 'venue_save_v3').map(([, a]) => (a as { p: Record<string, unknown> }).p);
const show = (el: JSX.Element) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } })}>{el}</QueryClientProvider>);
const barn = cardFromMap({ name: 'Far Barn', street: '1 Track', city: 'Powai', postcode: '', lat: 19.9, lng: 72.1, country: 'IN' });
beforeEach(() => {
  sessionStorage.clear(); h.rpc.mockReset(); h.invoke.mockReset(); h.row = null;
  h.invoke.mockResolvedValue({ data: { ok: true, details: { facts: {} } }, error: null });
  h.rpc.mockImplementation(async (fn: string) => ({ data: fn === 'search_towns_v1' ? [MUMBAI] : saves.length > 1 ? saves.shift() : saves[0], error: null, status: 200 }));
});
afterEach(cleanup);

const typed = { ...barn, facts: { ...barn.facts, name: { value: 'Far Barn', hand: true } }, ask: false };
const flow = () => {
  const done = vi.fn(); const base = { onPickListed: vi.fn(), onPickNearby: vi.fn(), onClose: vi.fn() };
  sessionStorage.setItem(newVenueDraft(), JSON.stringify({ text: 'far barn', mode: 'isit', requestId: 'r1', card: typed }));
  show(<VenueFlow {...base} onPickNew={done} />);
  return done;
};

describe('where a place is', () => {
  it('London and Leeds get nothing extra; abroad gets its country', () => {
    expect(whereOf({ city: 'London', code: 'GB' })).toBeUndefined();
    expect(whereOf({ city: 'Leeds', pin: { lat: 53.8, lng: -1.5 } })).toBeUndefined();
    expect(whereOf({ city: 'London', code: 'GB', district: 'Croydon' })).toEqual({ city: 'London', district: 'Croydon' });
    expect(whereOf({ city: 'Mumbai', code: 'IN' })).toEqual({ city: 'Mumbai', country: 'India', code: 'IN', abroad: true });
    expect(whereOf({ city: '', pin: { lat: 40.7, lng: -74 } })).toEqual({ city: '', abroad: true });
  });
  it('a picked town goes as its key; typing over it goes as typed', () => {
    const picked = editFact(barn, 'city', 'Mumbai', { id: 'geo:1275339', name: 'Mumbai' });
    expect(venuePayload(picked).facts.city_name).toBe('geo:1275339');
    expect(venuePayload(editFact(picked, 'city', 'Thane')).facts.city_name).toBe('Thane');
  });
});

it('a second town replaces the first one\u2019s country, but never the lookup\u2019s', () => {
  const us = { id: 'geo:1', name: 'Paris', code: 'US' }; const fr = { id: 'geo:2', name: 'Paris', code: 'FR' };
  const blank = { ...barn, country: undefined };
  expect(editFact(editFact(blank, 'city', 'Paris', us), 'city', 'Paris', fr).country).toBe('FR');
  expect(editFact(editFact(blank, 'city', 'Paris', us), 'city', 'Pari').country).toBeUndefined();
  expect(editFact(barn, 'city', 'Paris', fr).country).toBe('IN');
  const p = { name: 'X', street: '', city: '', postcode: '', lat: 1, lng: 1 };
  expect(pickTown(pickTown(p, us), fr)).toMatchObject({ cityKey: 'geo:2', country: 'FR' });
  expect(pickTown({ ...p, country: 'IN' }, fr).country).toBe('IN');
});

describe('a new venue', () => {
  it('abroad: country and local time on the card, no station row, and one save', async () => {
    saves = [{ ok: true, id: 'v1', name: 'Far Barn', city_name: 'Mumbai', version: 1 }];
    const done = flow();
    expect((await screen.findByTestId('venue-time')).textContent).toBe('Event times are Powai time');
    expect(screen.getByTestId('venue-fact-row-city').textContent).toContain('Powai, India');
    expect(screen.queryByTestId('venue-fact-row-station')).toBeNull();
    fireEvent.click(screen.getByTestId('venue-add-save'));
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  });
  it('saved with no town: says it is not public yet, and the town is sent as an edit of that venue', async () => {
    saves = [{ ok: true, id: 'v1', name: 'Far Barn', city_name: null, version: 3, town_needed: true }, { ok: true, id: 'v1', name: 'Far Barn', city_name: 'Mumbai', version: 4 }];
    const done = flow();
    fireEvent.click(await screen.findByTestId('venue-add-save'));
    await screen.findByText('Venue saved. It is not public yet.');
    expect(done).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Which town is it in?') as HTMLInputElement).value).toBe('Powai');
    fireEvent.click((await screen.findByTestId('town-picks', {}, { timeout: 3000 })).querySelector('button')!);
    fireEvent.click(screen.getByText('Add the town'));
    await waitFor(() => expect(done).toHaveBeenCalledWith({ id: 'v1', name: 'Far Barn', city_name: 'Mumbai' }));
    expect(saveCalls()).toHaveLength(2);
    expect(saveCalls()[1]).toMatchObject({ venue_id: 'v1', version: 3, facts: { city_name: 'geo:1275339' } });
  });
  it('that second save without signal keeps the typing and never makes a second venue', async () => {
    saves = [{ ok: true, id: 'v1', name: 'Far Barn', version: 3, town_needed: true }];
    flow();
    fireEvent.click(await screen.findByTestId('venue-add-save'));
    await screen.findByText('Venue saved. It is not public yet.');
    h.rpc.mockRejectedValue(new Error('offline'));
    fireEvent.click(screen.getByText('Add the town'));
    expect((await screen.findByText(/Check your signal/)).textContent).toContain('What you typed is kept');
    expect((screen.getByLabelText('Which town is it in?') as HTMLInputElement).value).toBe('Powai');
    expect(saveCalls().filter((p) => !p.venue_id)).toHaveLength(1);
  });
});

it('an edit refused with town_needed: its own words, the typing kept, and the resend carries city_name', async () => {
  saves = [{ ok: false, reason: 'town_needed' }, { ok: true, id: 'v1', name: 'Far Barn', version: 6 }];
  const venue: OwnVenue = { id: 'v1', version: 5, card: { ...barn, ask: false }, raw: { transport: null, photos: [] } };
  const onClose = vi.fn();
  show(<VenueFix venue={venue} onClose={onClose} />);
  fireEvent.click(screen.getByTestId('venue-fact-row-phone'));
  fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '0123' } });
  fireEvent.click(screen.getByText('Done')); fireEvent.click(screen.getByTestId('venue-add-save'));
  expect((await screen.findByTestId('venue-add-error')).textContent).toContain('No town in our list is near this pin');
  expect(screen.getByTestId('venue-fact-row-phone').textContent).toContain('0123');
  fireEvent.click(screen.getByTestId('venue-ask-town'));
  fireEvent.click((await screen.findByTestId('town-picks', {}, { timeout: 3000 })).querySelector('button')!);
  fireEvent.click(screen.getByText('Done')); fireEvent.click(screen.getByTestId('venue-add-save'));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(saveCalls()[1].facts).toEqual({ phone: '0123', city_name: 'geo:1275339' });
});

describe('the country of a typed town', () => {
  const towns = (...rows: [string, string][]) => h.rpc.mockResolvedValue({ data: rows.map(([town_name, country_code], i) => ({ town_key: `geo:${i}`, town_name, country_code })), error: null });
  it('abroad is named, so London does not pull the pin', async () => {
    towns(['Mumbai', 'IN']);
    expect(await typedAbroad('mumbai')).toEqual({ city: 'mumbai', code: 'IN' });
  });
  it('a UK town of that name stays in the UK', async () => {
    towns(['Cambridge', 'US'], ['Cambridge', 'GB']);
    expect(await typedAbroad('Cambridge')).toBeUndefined();
  });
  it('Newcastle is Newcastle upon Tyne, not the one in Australia', async () => {
    towns(['Newcastle', 'AU'], ['Newcastle', 'ZA'], ['Newcastle upon Tyne', 'GB']);
    expect(await typedAbroad('Newcastle')).toBeUndefined();
  });
  it('a UK map result in the typed town wins over the town list', () => {
    const at = (city: string, country: string) => ({ name: '', street: '', postcode: '', city, lat: 0, lng: 0, country });
    expect(ukHit([at('London', 'GB'), at('Whitby', 'GB')], 'whitby')).toEqual(at('Whitby', 'GB'));
    expect(ukHit([at('London', 'GB'), at('Mumbai', 'IN')], 'Mumbai')).toBeUndefined();
    expect(ukHit([at('London', 'GB')], '')).toBeUndefined();
  });
  it('no town typed, or the town list failing, changes nothing', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    expect(await typedAbroad('')).toBeUndefined();
    expect(await typedAbroad('Mumbai')).toBeUndefined();
  });
});

describe('price lists in any currency', () => {
  const pass = { id: '11111111-1111-4111-8111-111111111111', name: 'Entry', price: 500, currency: 'INR' };
  const ws = { series: { id: 's1', name: 'Night', passes: [pass] } } as unknown as EventWorkspace;
  it('an untouched rupee list sends nothing; an edited one keeps INR', () => {
    expect(pricesLock(ws)).toBeNull();
    const rows = priceRows(ws);
    expect(priceLabel(rows[0])).toBe('\u20b9500');
    expect(pricesCommand(ws, rows)).toBeNull();
    expect(JSON.stringify(pricesCommand(ws, [{ ...rows[0], price: '600' }]))).toContain('"currency":"INR"');
  });
  it('offers the price\u2019s own, the venue country\u2019s, then the usual three; a new price follows the list or the venue', () => {
    expect(currencyChoices('INR', 'MXN')).toEqual(['INR', 'MXN', 'GBP', 'EUR', 'USD']);
    expect(currencyChoices('GBP', 'GBP')).toEqual(['GBP', 'EUR', 'USD']);
    expect([nextCurrency([], 'INR'), nextCurrency([newPriceRow('EUR')], 'INR'), nextCurrency([])]).toEqual(['INR', 'EUR', 'GBP']);
  });
  it('countries and typed signs', () => {
    expect(['GB', 'ES', 'IN', 'US', 'LI', 'XX', null].map(currencyOfCountry)).toEqual(['GBP', 'EUR', 'INR', 'USD', 'CHF', null, null]);
    expect([currencyTyped('\u20ac8', 'GBP'), currencyTyped('$8', 'MXN'), currencyTyped('$8', 'GBP'), currencyTyped('8', 'GBP')]).toEqual(['EUR', null, 'USD', null]);
  });
});
