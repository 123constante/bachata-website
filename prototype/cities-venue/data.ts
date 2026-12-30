// Made up: every venue, street, person and event here. Nothing is read from a server.
import type { ComponentProps } from 'react';
import type { P } from '@/modules/organiser/doors/screens';
import type { VenueDuplicate, VenueFinderProps } from '@/modules/organiser/shared/VenueFlow';
import type { VenueFactsCardProps, VenueWhere } from '@/modules/organiser/shared/VenueEditSheet';
import type { VenueAddSheet } from '@/modules/organiser/shared/VenueAddSheet';

export const MUMBAI: VenueWhere = { city: 'Mumbai', country: 'India', district: 'Powai', abroad: true };
export const MADRID: VenueWhere = { city: 'Madrid', country: 'Spain', abroad: true };
export const NEW_YORK: VenueWhere = { city: 'New York', country: 'United States', abroad: true };
const CROYDON: VenueWhere = { city: 'London', district: 'Croydon' };
/** Outside the UK, and no town found: nothing is filled in for it. */
const NO_TOWN: VenueWhere = { city: '', abroad: true };

type Sheet = ComponentProps<typeof VenueAddSheet>;
type Place = NonNullable<Sheet['initialPlace']>;
const place = (name: string, street: string, city: string, postcode: string, lat: number, lng: number): Place => ({ name, street, city, postcode, lat, lng });
const inMumbai = place('Monsoon Dance Hall', '14 Example Lake Road', 'Mumbai', '400076', 19.118, 72.906);
const inMadrid = place('Sala Farolillo', 'Calle Inventada 7', 'Madrid', '28012', 40.412, -3.703);
const inNewYork = place('Copper Loft Studio', '88 Sample Avenue', 'New York', '10001', 40.75, -73.99);

type VenueStep = Partial<P['venue']>;
export type Door = {
  path: 'door'; step: 'name' | 'match' | 'venue' | 'pay'; label: string;
  a?: Partial<P['a']>; towns?: P['towns']; townUnlisted?: boolean; match?: P['match']['page']; country?: string;
  venue?: VenueStep; currency?: 'GBP' | 'EUR' | 'INR' | 'USD'; currencyOpen?: boolean; refused?: boolean;
  /** The words to see on the screen, and the words that must not be on it (checked by walk.mjs). */
  see: string[]; no?: string[];
};
type Signed = { path: 'signed'; label: string; see: string[]; no?: string[] } & (
  | { kind: 'find'; finder: Pick<VenueFinderProps, 'phase' | 'text' | 'rows' | 'abroad'> }
  | { kind: 'card'; card: Pick<VenueFactsCardProps, 'mode' | 'facts' | 'where' | 'saveFailed' | 'saveError'> }
  | { kind: 'duplicate'; matches: ComponentProps<typeof VenueDuplicate>['matches']; where: VenueWhere });

const rows: P['venue']['list'] = [
  { id: 'm1', name: 'Monsoon Dance Hall', line: '400076, Mumbai', where: MUMBAI },
  { id: 'm2', name: 'Studio Kite', line: '400050, Mumbai', where: { city: 'Mumbai', country: 'India', abroad: true } },
  { id: 'm3', name: 'The Blue Verandah', line: '400051, Mumbai', where: { city: 'Mumbai', country: 'India', district: 'Bandra West', abroad: true } },
];
const answers: Partial<P['a']> = { name: 'Luna Socials', event: 'Friday Bachata', pay: ['door'], price: '10' };
const venueStep = (where: VenueWhere | undefined, more: VenueStep = {}): VenueStep => ({ where, ...more });
const sheet = (initialPlace: Place, where?: VenueWhere, openDetails?: boolean): VenueStep => ({ where, adding: true, sheet: { initialPlace, where, openDetails } });

type FactSet = VenueFactsCardProps['facts'];
const facts = (v: Partial<Record<keyof FactSet, string>>): FactSet => Object.fromEntries(
  (['photo', 'name', 'street', 'postcode', 'city', 'station', 'stationType', 'walk', 'parking', 'wheelchair', 'website', 'phone'] as const).map((k) => [k, { value: v[k] ?? '' }]),
) as FactSet;
const sala = { name: 'Sala Farolillo', street: 'Calle Inventada 7', city: 'Madrid', postcode: '28012' };
const londonFacts = { name: 'The Copper Room', street: '12 Lantern Street', city: 'London', postcode: 'ZZ1 4AB', station: 'Lantern Cross', stationType: 'Underground', walk: '4' };

// Journey order: the index page lists them like this.
export const CASES: Record<string, Door | Signed> = {
  'door-london': { path: 'door', step: 'venue', label: 'London, unchanged (to compare): "Is this it?"', a: answers, venue: sheet(place('The Copper Room', '12 Lantern Street', 'London', 'ZZ1 4AB', 51.5, -0.1)), see: ['Is this it?', 'Postcode', 'London'], no: ['United Kingdom', 'time'] },
  'door-town': { path: 'door', step: 'name', label: 'Town or city: any country', a: { name: 'Luna Socials', townText: 'm' }, towns: [
    { id: 't1', name: 'Madrid', country: 'Spain' }, { id: 't2', name: 'Mumbai', country: 'India' }, { id: 't3', name: 'Powai', city: 'Mumbai', country: 'India' },
    { id: 't4', name: 'Manchester', country: 'United Kingdom' }, { id: 't5', name: 'Melbourne', country: 'Australia' },
  ], see: ['Madrid, Spain', 'Powai, under Mumbai'], no: ['outside the UK'] },
  'door-town-unlisted': { path: 'door', step: 'name', label: 'Town the list does not have', a: { name: 'Luna Socials', townText: 'Lonavla' }, townUnlisted: true, see: ['that town in our list'], no: ['outside the UK', 'WhatsApp'] },
  'door-match': { path: 'door', step: 'match', label: '"Is this you?" for a page abroad', a: { name: 'Luna Socials' }, match: { id: 'p', name: 'Luna Socials', city: 'Madrid' } as P['match']['page'], country: 'Spain', see: ['Madrid, Spain'] },
  'door-venues': { path: 'door', step: 'venue', label: 'Venue list abroad', a: { ...answers, venue: { id: 'm1', name: 'Monsoon Dance Hall' } }, venue: venueStep(MUMBAI, { list: rows }), see: ['Mumbai, India', 'Powai, under Mumbai', 'Event times are Mumbai time'] },
  'door-venues-empty': { path: 'door', step: 'venue', label: 'Venue list empty', a: answers, venue: venueStep(MADRID), see: ['No venues in Madrid, Spain yet'] },
  'door-search': { path: 'door', step: 'venue', label: 'Add a venue: search results abroad', a: answers, venue: venueStep(MUMBAI, { adding: true, q: 'kite', sheet: { where: MUMBAI } }), see: ['Mumbai, India', 'Map results'], no: ['postcode'] },
  'door-isit-mumbai': { path: 'door', step: 'venue', label: '"Is this it?" Mumbai, with district', a: answers, venue: sheet(inMumbai, MUMBAI), see: ['Mumbai, India', 'Powai, under Mumbai', 'Event times are Mumbai time', 'Postal code'], no: ['Postcode'] },
  'door-isit-madrid': { path: 'door', step: 'venue', label: '"Is this it?" Madrid', a: answers, venue: sheet(inMadrid, MADRID), see: ['Madrid, Spain', 'Event times are Madrid time'], no: ['Postcode'] },
  'door-isit-newyork': { path: 'door', step: 'venue', label: '"Is this it?" New York', a: answers, venue: sheet(inNewYork, NEW_YORK), see: ['New York, United States', 'Event times are New York time'], no: ['Postcode'] },
  'door-typed': { path: 'door', step: 'venue', label: 'Typed venue form abroad', a: answers, venue: sheet(inMadrid, MADRID, true), see: ['Postal code', 'Madrid, Spain', 'Event times are Madrid time'], no: ['Postcode', 'Nearest station'] },
  'door-no-town': { path: 'door', step: 'venue', label: 'No town found: asked', a: answers, venue: sheet({ ...inMumbai, city: '' }, NO_TOWN), see: ['Which town is it in?', 'cannot go public'], no: ['London', 'time'] },
  'door-croydon': { path: 'door', step: 'venue', label: 'Croydon, under London', a: answers, venue: sheet(place('The Lantern Rooms', '3 Made Up Parade', 'London', 'ZZ9 2CD', 51.37, -0.1), CROYDON), see: ['Croydon, under London', 'Postcode'], no: ['time'] },
  'door-pay-euro': { path: 'door', step: 'pay', label: 'How do dancers pay? Euro (Madrid)', a: answers, currency: 'EUR', see: ['EUR'] },
  'door-pay-currency': { path: 'door', step: 'pay', label: 'How do dancers pay? Currency choice open', a: answers, currency: 'INR', currencyOpen: true, see: ['INR', 'Rupee', 'Dollar', 'Pound'] },
  'door-pay-no-town': { path: 'door', step: 'pay', label: '"Make my page live" refused: no town', a: answers, currency: 'INR', refused: true, see: ['cannot go public', 'Add the town'] },
  'signed-london': { path: 'signed', kind: 'card', label: 'Signed in, London, unchanged (to compare)', card: { mode: 'isit', facts: facts(londonFacts) }, see: ['London', 'Station', 'Postcode'], no: ['United Kingdom', 'time'] },
  'signed-find': { path: 'signed', kind: 'find', label: 'Finder abroad, with results', finder: { phase: 'list', text: 'sala', abroad: true, rows: [
    { id: 'a', name: 'Sala Farolillo', address: 'Calle Inventada 7', ours: true, where: MADRID },
    { id: 'b', name: 'Sala Verbena', address: 'Plaza Ficticia 2', where: MADRID },
    { id: 'c', name: 'Salon Monsoon', address: '14 Example Lake Road', where: MUMBAI },
  ] }, see: ['Madrid, Spain', 'Powai, under Mumbai'], no: ['postcode'] },
  'signed-isit': { path: 'signed', kind: 'card', label: '"Is this it?" abroad', card: { mode: 'isit', facts: facts(sala), where: MADRID }, see: ['Madrid, Spain', 'Event times are Madrid time', 'Postal code'], no: ['Station', 'Postcode'] },
  'signed-typed': { path: 'signed', kind: 'card', label: '"Type it in" abroad', card: { mode: 'typed', facts: facts({ name: 'Monsoon Dance Hall', street: '14 Example Lake Road', city: 'Mumbai' }), where: MUMBAI }, see: ['Mumbai, India', 'Powai, under Mumbai', 'Postal code'], no: ['Station', 'Postcode'] },
  'signed-no-town': { path: 'signed', kind: 'card', label: 'No town found', card: { mode: 'isit', facts: facts({ ...sala, city: '' }), where: NO_TOWN }, see: ['Which town is it in?', 'cannot go public'], no: ['London', 'time'] },
  'signed-duplicate': { path: 'signed', kind: 'duplicate', label: 'Duplicate "Is it …?" abroad', where: MADRID, matches: [{ id: 'd', name: 'Sala Farolillo', address: 'Calle Inventada 7', postcode: '28012', city_name: 'Madrid', distance_m: 14 }], see: ['Is it Sala Farolillo?', 'Madrid, Spain', 'Event times are Madrid time'] },
  'signed-save-failed': { path: 'signed', kind: 'card', label: 'Save failed, typing kept', card: { mode: 'typed', facts: facts({ ...sala, parking: 'Small car park behind' }), where: MADRID, saveFailed: true }, see: ['What you typed is kept', 'Small car park behind'] },
};

/** What the search and the "On Bachata Calendar" list answer for door-search. */
export const searchAnswer = { ok: true, results: [
  { name: 'Kite Social Club', street: 'Example Lake Road', housenumber: '2', city: 'Mumbai', postcode: '400076', lat: 19.11, lng: 72.9 },
  { name: 'Red Kite Studio', street: 'Sample Link Road', city: 'Mumbai', postcode: '400053', lat: 19.13, lng: 72.83 },
] };
export const listed = [{ id: 'm2', name: 'Studio Kite', neighbourhood: null, city_name: 'Mumbai', address: null, postcode: null }];
