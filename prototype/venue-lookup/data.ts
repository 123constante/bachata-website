// Made up: venues, people and phone numbers. Numbers are from Ofcom's drama range.
import type { ComponentProps } from 'react';
import type { VenueAddSheet } from '@/modules/organiser/shared/VenueAddSheet';
import type { VenueFind } from '@/modules/organiser/p3/v2/VenueFind';
import type { VenueEditSheet } from '@/modules/organiser/shared/VenueEditSheet';

type Finder = NonNullable<ComponentProps<typeof VenueFind>['finder']>;
type AddDraw = NonNullable<ComponentProps<typeof VenueAddSheet>['draw']>;
type Edit = Partial<ComponentProps<typeof VenueEditSheet>>;

const pic = (c: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${c}"/><circle cx="200" cy="120" r="55" fill="#fff" opacity=".35"/><rect x="60" y="210" width="280" height="40" fill="#fff" opacity=".25"/></svg>`)}`;

const rows: NonNullable<Finder['rows']> = [
  { id: 'a', name: 'The Copper Room', address: '12 Lantern Street, ZZ1 4AB', photo: pic('#8a4a12'), ours: true },
  { id: 'b', name: 'Copper Room Studios', address: '3 Orchard Yard, ZZ2 8CD', ours: true },
  { id: 'c', name: 'Copper Kettle Hall', address: '88 Mill Road, ZZ3 1EF', photo: pic('#2f6b5e') },
  { id: 'd', name: 'The Old Coppersmiths Social and Dance Club', address: 'Unit 4, Foundry Lane Trading Estate, ZZ4 9GH' },
  { id: 'e', name: 'Coppergate Arms', address: '1 Gate Walk, ZZ5 2JK', photo: pic('#4b3f72') },
];

const all = {
  photo: { value: pic('#8a4a12') }, name: { value: 'The Copper Room' }, street: { value: '12 Lantern Street' },
  postcode: { value: 'ZZ1 4AB', status: 'check' }, city: { value: 'London' }, station: { value: 'Lantern Cross', status: 'check' },
  stationType: { value: 'Underground' }, walk: { value: '4', status: 'check' }, parking: { value: 'Street parking after 6.30pm' },
  wheelchair: { value: 'Step-free', status: 'check' }, website: { value: 'https://copperroom.example' }, phone: { value: '020 7946 0123' },
} as const;
const none = { value: '' };
const blanks = { ...all, photo: none, postcode: none, stationType: none, walk: none, parking: none, wheelchair: none, website: none, phone: none };
const empty = { photo: none, name: none, street: none, postcode: none, city: none, station: none, stationType: none, walk: none, parking: none, wheelchair: none, website: none, phone: none };
export const fixFacts = all;
const typed = { ...empty, name: { value: 'Salon de Baile Luna' }, street: { value: 'Calle Inventada 7' }, city: { value: 'Valencia' }, postcode: { value: '46999' }, parking: { value: 'Small car park behind' } };
const postcodes = ['ZZ1 4AB', 'ZZ1 4AD', 'ZZ1 4AE'];
const match = (r: (typeof rows)[number]) => ({ id: r.id, name: r.name, address: r.address, photo: r.photo });

type Case = { label: string } & (
  | { kind: 'find'; finder: Finder }
  | { kind: 'add'; draw: AddDraw }
  | { kind: 'where'; creator: boolean }
  | { kind: 'edit'; edit: Edit }
  | { kind: 'event'; full: boolean }
  | { kind: 'venue'; full: boolean });

// Journey order: the index page lists them like this.
export const CASES: Record<string, Case> = {
  's1-empty': { label: 'S1 Find box, empty', kind: 'find', finder: { phase: 'idle', text: '' } },
  's1-loading': { label: 'S1 Loading', kind: 'find', finder: { phase: 'loading', text: 'copper' } },
  's1-slow': { label: 'S1 Slow', kind: 'find', finder: { phase: 'slow', text: 'copper' } },
  's1-error': { label: 'S1 Could not check', kind: 'find', finder: { phase: 'error', text: 'copper' } },
  's1-list': { label: 'S1 Which one?', kind: 'find', finder: { phase: 'list', text: 'copper', rows } },
  's1-wider': { label: 'S1 After Search wider', kind: 'find', finder: { phase: 'list', text: 'copper', wider: true, rows: [...rows, { id: 'f', name: 'Copperfield Centre', address: '40 Far Road, Bristol, ZZ9 7LM' }] } },
  's2-found': { label: 'S2 Is this it? All found', kind: 'add', draw: { step: 'isit', facts: all, postcodes } },
  's2-blanks': { label: 'S2 Is this it? Some blank', kind: 'add', draw: { step: 'isit', facts: blanks, postcodes } },
  's2-failed': { label: 'S2 Is this it? Could not check', kind: 'add', draw: { step: 'isit', facts: blanks, checkFailed: true } },
  's3-empty': { label: 'S3 Type it in, empty', kind: 'add', draw: { step: 'typed', facts: empty } },
  's3-failed': { label: 'S3 Save failed, typing kept', kind: 'add', draw: { step: 'typed', facts: typed, saveFailed: true } },
  's4-one': { label: 'S4 Is it this venue?', kind: 'add', draw: { step: 'duplicate', matches: [match(rows[0])] } },
  's4-several': { label: 'S4 Several close by', kind: 'add', draw: { step: 'duplicate', matches: rows.slice(0, 3).map(match) } },
  's5-button': { label: 'S5 Where sheet, creator', kind: 'where', creator: true },
  's5-not-creator': { label: 'S5 Where sheet, not the creator', kind: 'where', creator: false },
  's5-blanks': { label: 'S5 Fix venue details, blanks', kind: 'edit', edit: { facts: blanks } },
  's5-filled': { label: 'S5 Fix venue details, filled', kind: 'edit', edit: { facts: all } },
  's5-shared': { label: 'S5 Shared venue, some locked', kind: 'edit', edit: { facts: all, shared: true } },
  's5-saving': { label: 'S5 Saving', kind: 'edit', edit: { facts: all, saving: true } },
  's5-changed': { label: 'S5 Changed since you opened', kind: 'edit', edit: { facts: all, changed: true } },
  's6-facts': { label: 'S6 Event page venue block, all facts', kind: 'event', full: true },
  's6-none': { label: 'S6 Event page venue block, no facts', kind: 'event', full: false },
  's7-facts': { label: 'S7 Venue page, all facts', kind: 'venue', full: true },
  's7-none': { label: 'S7 Venue page, blank facts', kind: 'venue', full: false },
};

export const VENUE_ID = '00000000-0000-4000-8000-000000000001';

/** The public event page's location, as VenueBlock reads it. */
export const eventLocation = (full: boolean) => ({
  venueId: VENUE_ID, venueName: 'The Copper Room', address: '12 Lantern Street', postcode: full ? 'ZZ1 4AB' : null, cityName: 'London',
  venueImageUrl: full ? pic('#8a4a12') : null,
  transportJson: full ? { nearest_stations: [{ station: 'Lantern Cross', walking_distance_minutes: 4, mode: 'metro' }] } : null,
});
export const eventFacts = (full: boolean) => (full ? { stationType: 'Underground', parking: 'Street parking after 6.30pm', wheelchair: 'Step-free' } : {});

/** What get_public_venue_by_venues_id would send. */
export const publicVenue = (full: boolean) => ({
  id: VENUE_ID, name: 'The Copper Room', address: '12 Lantern Street', city_name: 'London', postcode: 'ZZ1 4AB', country: 'United Kingdom',
  image_url: full ? [pic('#8a4a12')] : [],
  ...(full ? {
    transport_json: { nearest_stations: [{ station: 'Lantern Cross', walking_distance_minutes: 4, mode: 'metro' }] },
    parking: 'Street parking after 6.30pm', accessibility: 'Step-free entrance and toilet.',
    website: 'https://copperroom.example', phone: '020 7946 0123',
  } : {}),
});
