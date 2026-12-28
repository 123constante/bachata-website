// Made up: venues, people and phone numbers. Numbers are from Ofcom's drama range.
import type { ComponentProps } from 'react';
import type { VenueDuplicate, VenueFinderProps } from '@/modules/organiser/shared/VenueFlow';
import type { VenueFactsCardProps } from '@/modules/organiser/shared/VenueEditSheet';

type Finder = Pick<VenueFinderProps, 'phase' | 'text' | 'rows' | 'wider'>;
type FactSet = VenueFactsCardProps['facts'];
type Fix = Omit<VenueFactsCardProps, 'mode' | 'onSave' | 'onClose' | 'onEdit' | 'pin' | 'onPin'>;
type AddDraw = ({ step: 'facts'; mode: 'isit' | 'typed' } & Fix) | { step: 'duplicate'; matches: ComponentProps<typeof VenueDuplicate>['matches'] };

export const pic = (c: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${c}"/><circle cx="200" cy="120" r="55" fill="#fff" opacity=".35"/><rect x="60" y="210" width="280" height="40" fill="#fff" opacity=".25"/></svg>`)}`;

const rows: NonNullable<Finder['rows']> = [
  { id: 'a', name: 'The Copper Room', address: '12 Lantern Street, ZZ1 4AB', photo: pic('#8a4a12'), ours: true },
  { id: 'b', name: 'Copper Room Studios', address: '3 Orchard Yard, ZZ2 8CD', ours: true },
  { id: 'c', name: 'Copper Kettle Hall', address: '88 Mill Road, ZZ3 1EF', photo: pic('#2f6b5e') },
  { id: 'd', name: 'The Old Coppersmiths Social and Dance Club', address: 'Unit 4, Foundry Lane Trading Estate, ZZ4 9GH' },
  { id: 'e', name: 'Coppergate Arms', address: '1 Gate Walk, ZZ5 2JK', photo: pic('#4b3f72') },
];

const all: FactSet = {
  photo: { value: pic('#8a4a12') }, name: { value: 'The Copper Room' }, street: { value: '12 Lantern Street' },
  postcode: { value: 'ZZ1 4AB', check: true }, city: { value: 'London' }, station: { value: 'Lantern Cross', check: true },
  stationType: { value: 'Underground' }, walk: { value: '4', check: true }, parking: { value: 'Street parking after 6.30pm' },
  wheelchair: { value: 'Step-free', check: true }, website: { value: 'https://copperroom.example', check: true }, phone: { value: '020 7946 0123', check: true },
};
const none = { value: '' };
const saved = Object.fromEntries(Object.entries(all).map(([k, f]) => [k, { value: f.value }])) as FactSet;
const blankOut = (f: FactSet): FactSet => ({ ...f, photo: none, postcode: none, stationType: none, walk: none, parking: none, wheelchair: none, website: none, phone: none });
const empty = Object.fromEntries(Object.keys(all).map((k) => [k, none])) as FactSet;
const typed: FactSet = { ...empty, name: { value: 'Salon de Baile Luna' }, street: { value: 'Calle Inventada 7' }, city: { value: 'Valencia' }, postcode: { value: '46999' }, parking: { value: 'Small car park behind' } };
const postcodes = ['ZZ1 4AB', 'ZZ1 4AD', 'ZZ1 4AE', 'ZZ1 4AF', 'ZZ1 4AG'];
const match = (r: (typeof rows)[number], i = 0) => ({ id: r.id, name: r.name, address: r.address, postcode: null, city_name: null, distance_m: 12 + i * 23 });
/** A small box, opened from the "Is this it?" card. */
const boxed = (label: string, open: Fix['open'], facts = all): Case => ({ label: `Box: ${label}`, kind: 'add', draw: { step: 'facts', mode: 'isit', facts, postcodes, open } });

type Case = { label: string } & (
  | { kind: 'find'; finder: Finder }
  | { kind: 'add'; draw: AddDraw }
  | { kind: 'where'; creator: boolean }
  | { kind: 'edit'; edit: Fix }
  | { kind: 'live' }
  | { kind: 'event'; full: boolean }
  | { kind: 'venue'; full: boolean }
  | { kind: 'public'; page: 'event' | 'venue'; draw: string });

// Journey order: the index page lists them like this.
export const CASES: Record<string, Case> = {
  'live-isit': { label: 'LIVE card today, unchanged (to compare)', kind: 'live' },
  's1-empty': { label: 'S1 Find box, empty', kind: 'find', finder: { phase: 'idle', text: '' } },
  's1-loading': { label: 'S1 Loading', kind: 'find', finder: { phase: 'loading', text: 'copper' } },
  's1-slow': { label: 'S1 Slow', kind: 'find', finder: { phase: 'slow', text: 'copper' } },
  's1-error': { label: 'S1 Could not check', kind: 'find', finder: { phase: 'error', text: 'copper' } },
  's1-list': { label: 'S1 Which one?', kind: 'find', finder: { phase: 'list', text: 'copper', rows } },
  's1-wider': { label: 'S1 After Search wider', kind: 'find', finder: { phase: 'list', text: 'copper', wider: true, rows: [...rows, { id: 'f', name: 'Copperfield Centre', address: '40 Far Road, Bristol, ZZ9 7LM' }] } },
  's2-found': { label: 'S2 Is this it? All found', kind: 'add', draw: { step: 'facts', mode: 'isit', facts: all, postcodes } },
  's2-blanks': { label: 'S2 Is this it? Some blank', kind: 'add', draw: { step: 'facts', mode: 'isit', facts: blankOut(all), postcodes } },
  's2-failed': { label: 'S2 Is this it? Could not check', kind: 'add', draw: { step: 'facts', mode: 'isit', facts: blankOut(all), checkFailed: true } },
  'box-name': boxed('name', 'name'),
  'box-name-empty': boxed('name left blank', 'name', { ...all, name: none }),
  'box-street': boxed('street', 'street'),
  'box-city': boxed('city', 'city'),
  'box-postcode': boxed('postcode, with codes to pick', 'postcode', blankOut(all)),
  'box-station': boxed('station name', 'station'),
  'box-walk': boxed('minutes to walk', 'walk'),
  'box-parking': boxed('parking', 'parking', blankOut(all)),
  'box-wheelchair': boxed('wheelchair', 'wheelchair'),
  'box-website': boxed('website', 'website'),
  'box-website-bad': boxed('website looks wrong', 'website', { ...all, website: { value: 'copper room' } }),
  'box-phone': boxed('phone', 'phone'),
  'box-photo': boxed('photo', 'photo'),
  's3-empty': { label: 'S3 Type it in, empty', kind: 'add', draw: { step: 'facts', mode: 'typed', facts: empty } },
  's3-failed': { label: 'S3 Save failed, typing kept', kind: 'add', draw: { step: 'facts', mode: 'typed', facts: typed, saveFailed: true } },
  's4-one': { label: 'S4 Is it this venue?', kind: 'add', draw: { step: 'duplicate', matches: [rows[0]].map(match) } },
  's4-several': { label: 'S4 Several close by', kind: 'add', draw: { step: 'duplicate', matches: rows.slice(0, 3).map(match) } },
  's5-button': { label: 'S5 Where sheet, creator', kind: 'where', creator: true },
  's5-not-creator': { label: 'S5 Where sheet, not the creator', kind: 'where', creator: false },
  's5-blanks': { label: 'S5 Fix venue details, blanks', kind: 'edit', edit: { facts: blankOut(saved) } },
  's5-filled': { label: 'S5 Fix venue details, filled', kind: 'edit', edit: { facts: saved } },
  's5-shared': { label: 'S5 Shared venue, some locked', kind: 'edit', edit: { facts: saved, shared: true } },
  's5-saving': { label: 'S5 Saving', kind: 'edit', edit: { facts: saved, saving: true } },
  's5-changed': { label: 'S5 Changed since you opened', kind: 'edit', edit: { facts: saved, changed: true } },
  's6-facts': { label: 'S6 Event page venue block, all facts', kind: 'event', full: true },
  's6-none': { label: 'S6 Event page venue block, no facts', kind: 'event', full: false },
  's7-facts': { label: 'S7 Venue page, all facts', kind: 'venue', full: true },
  's7-none': { label: 'S7 Venue page, blank facts', kind: 'venue', full: false },
};

export const VENUE_ID = '00000000-0000-4000-8000-000000000001';

/** The live card's own input: the picked map result, and what the lookup answers. */
export const livePlace = { name: 'The Copper Room', street: '12 Lantern Street', city: 'London', postcode: '', lat: 51.5, lng: -0.1, osm: 'N1' };
export const liveAnswer = { ok: true, details: { venue: { postcode: 'ZZ1 4AB', website: 'https://copperroom.example', phone: '020 7946 0123' } } };

/** The public event page's location, as VenueBlock reads it. */
export const eventLocation = (full: boolean) => ({
  venueId: VENUE_ID, venueName: 'The Copper Room', address: '12 Lantern Street', postcode: full ? 'ZZ1 4AB' : null, cityName: 'London',
  venueImageUrl: full ? pic('#8a4a12') : null,
  transportJson: full ? { nearest_stations: [{ station: 'Lantern Cross', walking_distance_minutes: 4, mode: 'metro', line_names: ['Central'] }] } : null,
  parking: full ? 'Street parking after 6.30pm' : null, wheelchair: full ? 'yes' : null,
});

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
