// The front door's pure rules. The reasons and details below are typed out from the contract page, never read from the table under test.
import { describe, expect, it } from 'vitest';
import {
  DOOR_STORE_KEY, EMPTY_ANSWERS, PAY_CHIPS, SETUP_STEPS, WORDS, checkStep, dateWords, firstProblem, freshStored, isSignedOutAnswer, isUnknownRefusal,
  newSetupKey, openStored, parsePrice, parseSetupAnswer, parseSetupError, percentOf, priceCurrency, proveAgain, readStored, refusalRow, setupPayload, togglePay, writeStored,
  type Answers, type DoorStep,
} from '../doorModel';

const FULL: Answers = {
  email: 'ana@example.com', name: 'Ritmo Leeds', townText: 'Leeds', town: { id: 'c-leeds', name: 'Leeds' }, photoUrl: 'https://img.example/logo.jpg',
  event: 'Bachata Tuesday', date: '2027-01-12', starts: '19:30', ends: '23:00', venueText: 'dock', venue: { id: 'v1', name: 'The Dock' }, flyerUrl: 'https://img.example/flyer.jpg',
  pay: ['door'], link: '', price: '', who: '',
};
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage; };

const DATE = 'Pick a date that is today or later.';
const TIMES = 'Add a start and end time.';
const VENUE = 'Choose a venue to carry on.';
const TOWN = 'No town called \u201cLeeds\u201d. Message us on WhatsApp.';
const CLOSED = 'New pages are closed right now. Message us on WhatsApp.';
const FAIL = 'Something went wrong. Nothing was saved. Your answers are kept, tap again.';
const NOT_MADE = 'We could not make your page. Message us on WhatsApp.';
/** Every refusal of the contract page: [reason, detail, step, line]. */
const CONTRACT: [string, string | undefined, string, string][] = [
  ['not_authenticated', undefined, 'email', ''],
  ['signin_doorway_read_only', undefined, 'pay', 'You signed in with a second email. Sign in with your main email, then try again.'],
  ['flag_off', undefined, 'pay', CLOSED],
  ['setup_key_missing', undefined, 'pay', FAIL],
  ['setup_invalid', undefined, 'pay', NOT_MADE],
  ['email_not_proven', undefined, 'email', ''],
  ['name_or_city_missing', undefined, 'name', 'Choose your town from the list.'],
  ['name_invalid', undefined, 'name', 'Add a name.'],
  ['city_not_found', undefined, 'name', TOWN],
  ['city_not_uk', undefined, 'name', TOWN],
  ['town_needed', undefined, 'pay', 'Which town is it in? Your event cannot go public without it.'],
  ['town_needed', 'listed', 'venue', 'We do not know which town that venue is in. Choose another, or add it as a new venue.'],
  ['photo_required', undefined, 'photo', 'Add a logo to continue.'],
  ['event_invalid', 'not_an_object', 'pay', FAIL],
  ['event_invalid', 'name_required', 'event', 'Add a name.'],
  ['event_invalid', 'timezone_invalid', 'pay', FAIL],
  ['event_invalid', 'date_invalid', 'event', DATE],
  ['event_invalid', 'times_required', 'event', TIMES],
  ['event_invalid', 'times_invalid', 'event', TIMES],
  ['date_past', undefined, 'event', DATE],
  ['flyer_required', undefined, 'flyer', 'Add your flyer to continue.'],
  ['pay_invalid', undefined, 'pay', 'Pick at least one.'],
  ['ticket_url_invalid', undefined, 'pay', 'A ticket link must start with https://'],
  ['price_invalid', undefined, 'pay', 'Type the price as a number, like 8 or 8.50.'],
  ['venue_invalid', undefined, 'venue', VENUE],
  ['venue_invalid', 'name_required', 'venue', VENUE],
  ['venue_not_found', undefined, 'venue', VENUE],
  ['venue_not_uk', undefined, 'venue', 'That place is outside the UK. Message us on WhatsApp.'],
  ['venue_nearby', undefined, 'pay', 'Is it one of these?'],
  ['already_owns_page', undefined, 'home', ''],
  ['name_taken', undefined, 'pay', 'Another organiser page already has that name. Try another.'],
  ['limit_reached', undefined, 'pay', 'That is the limit for today. Try again tomorrow, or message us on WhatsApp.'],
  ['signup_not_open', undefined, 'pay', CLOSED],
  ['not_publishable', undefined, 'pay', NOT_MADE],
  ['event_refused', 'anything', 'pay', NOT_MADE],
  ['not_ready', undefined, 'pay', NOT_MADE],
  ['publish_refused', 'anything', 'pay', NOT_MADE],
];

describe('refusals: one table', () => {
  it.each(CONTRACT)('%s (%s) opens %s', (reason, detail, step, line) => {
    const row = refusalRow({ reason, detail }, FULL);
    expect([row.step, row.line]).toEqual([step, line]);
    expect(isUnknownRefusal({ reason, detail })).toBe(line === FAIL);
  });
  it.each(['brand_new_reason', '__proto__', 'constructor', ''])('an unknown reason (%s) gives the standard line', (reason) => {
    expect(refusalRow({ reason }, FULL)).toEqual({ step: 'pay', line: FAIL });
    expect(isUnknownRefusal({ reason })).toBe(true);
  });
  it('name_or_city_missing points at the box that is empty', () => {
    expect(refusalRow({ reason: 'name_or_city_missing' }, { ...FULL, name: ' ' })).toMatchObject({ slot: 'name', line: 'Add a name.' });
    expect(refusalRow({ reason: 'name_or_city_missing' }, FULL)).toMatchObject({ slot: 'town' });
  });
});

describe('the server answer', () => {
  it('a replay is success', () => {
    const ok = { ok: true, outcome: 'created', organiser_id: 'o1', slug: 'ritmo', display_name: 'Ritmo' };
    expect(parseSetupAnswer({ ...ok, replayed: true })).toEqual(parseSetupAnswer(ok));
    expect(parseSetupAnswer(ok)).toEqual({ kind: 'live', organiserId: 'o1', slug: 'ritmo', name: 'Ritmo' });
  });
  it.each([null, 'text', {}, { ok: true }, { ok: false }, { ok: false, reason: 'Free text!' }])('an unreadable answer fails: %j', (d) => expect(parseSetupAnswer(d).kind).toBe('failed'));
  it('signed out is exactly HTTP 401 with 42501', () => {
    const words = 'permission denied for function organiser_setup_v1';
    expect(parseSetupError(words, '42501', 401)).toEqual({ kind: 'refused', refusal: { reason: 'not_authenticated' }, venues: [] });
    for (const [status, code] of [[403, '42501'], [401, 'PGRST301'], [401, undefined], [undefined, '42501'], [500, 'XX000']] as const) {
      expect(isSignedOutAnswer(status, code)).toBe(false);
      expect(parseSetupError(words, code, status)).toEqual({ kind: 'failed', code: 'raised_error' });
    }
  });
  it('the second-email reason also arrives raised; other raised text is never reported', () => {
    expect(parseSetupError('signin_doorway_read_only', 'P0001', 400)).toMatchObject({ refusal: { reason: 'signin_doorway_read_only' } });
    expect(parseSetupError('ana@example.com exists')).toEqual({ kind: 'failed', code: 'raised_error' });
  });
});

describe('the phone runs the same checks', () => {
  const lines = (step: (typeof SETUP_STEPS)[number], patch: Partial<Answers>, opts = {}) => checkStep(step, { ...FULL, ...patch }, { today: '2026-12-23', ...opts }).map((r) => refusalRow(r, { ...FULL, ...patch }).line);
  it('a full set of answers passes every step', () => { for (const s of SETUP_STEPS) expect(lines(s, {})).toEqual([]); });
  it.each([
    ['name', { name: ' ', town: null }, ['Add a name.', 'Choose your town from the list.']],
    ['photo', { photoUrl: '' }, ['Add a logo to continue.']],
    ['event', { event: '', date: '2026-12-22', starts: '' }, ['Add a name.', DATE, TIMES]],
    ['event', { date: '' }, [DATE]],
    ['event', { starts: '20:00', ends: '20:00' }, [TIMES]],
    ['venue', { venue: null }, [VENUE]],
    ['flyer', { flyerUrl: 'http://x.example/a.jpg' }, ['Add your flyer to continue.']],
    ['pay', { pay: [] }, ['Pick at least one.']],
    ['pay', { pay: ['ticket_link'], link: 'http://x.example' }, ['A ticket link must start with https://']],
    ['pay', { price: 'eight' }, ['Type the price as a number, like 8 or 8.50.']],
  ] as [(typeof SETUP_STEPS)[number], Partial<Answers>, string[]][])('%s %j', (step, patch, want) => expect(lines(step, patch)).toEqual(want));
  it('today is fine; a town the search does not know gets the WhatsApp line', () => {
    expect(lines('event', { date: '2026-12-23' })).toEqual([]);
    expect(lines('name', { town: null }, { noTownHits: true })).toEqual([TOWN]);
  });
  it('the first step that is not ready wins', () => {
    expect(firstProblem(FULL, '2026-12-23')).toBeNull();
    expect(firstProblem({ ...FULL, pay: [] }, '2027-02-01')?.step).toBe('event');
  });
  it.each([['', null], ['8', 8], ['8.50', 8.5], ['\u00a38', 8], ['10000', 10000], ['0', 0], ['10001', NaN], ['8.505', NaN], ['-1', NaN], ['8 pounds', NaN]])('price %s', (t, want) => expect(parsePrice(t as string)).toEqual(want));
});

describe('the payload', () => {
  it('a listed venue, no price', () => {
    expect(setupPayload(FULL)).toEqual({
      name: 'Ritmo Leeds', city: 'c-leeds', photo_url: 'https://img.example/logo.jpg', venue: { id: 'v1' },
      event: { name: 'Bachata Tuesday', date: '2027-01-12', start_time: '19:30', end_time: '23:00', flyer_url: 'https://img.example/flyer.jpg' }, pay: { methods: ['door'] },
    });
  });
  it('a held venue, a ticket link and a price', () => {
    const p = setupPayload({ ...FULL, venue: { id: null, name: 'New Hall', lat: 53.8, lng: -1.5, address: '1 High St', postcode: '', city_name: 'Leeds' }, pay: ['ticket_link', 'cash'], link: ' https://t.example ', price: '8.50' });
    expect(p.venue).toEqual({ name: 'New Hall', lat: 53.8, lng: -1.5, address: '1 High St', city_name: 'Leeds' });
    expect(p.pay).toEqual({ methods: ['ticket_link', 'cash'], ticket_url: 'https://t.example', price: 8.5 });
  });
  // Venues in any country: the picked town and the currency on the screen are what is sent, and never a pound by default.
  const held = { id: null, address: '', postcode: '' } as const;
  const MUMBAI = { id: 'geo:1275339', name: 'Mumbai', code: 'IN', country: 'India' };
  const inMumbai = { ...held, name: 'Kite Hall', lat: 19.118, lng: 72.906, city_name: 'Mumbai' };
  const pay = (a: Partial<Answers>) => setupPayload({ ...FULL, price: '500', ...a }).pay;
  it('a Mumbai pin: town_key and rupees', () => {
    const p = setupPayload({ ...FULL, town: MUMBAI, price: '20000', venue: { ...inMumbai, country: 'IN' } });
    expect(p.city).toBe('geo:1275339');
    expect(p.pay).toEqual({ methods: ['door'], price: 20000, currency: 'INR' });
    expect(JSON.stringify(p)).not.toContain('GBP');
  });
  it('a New York pin with an unnamed country follows the picked town', () => expect(pay({ town: { id: 'geo:5128581', name: 'New York', code: 'US' }, venue: { ...held, name: 'Loft', lat: 40.75, lng: -73.99, city_name: '' } })).toEqual({ methods: ['door'], price: 500, currency: 'USD' }));
  it('a listed Madrid venue: euros', () => expect(pay({ price: '\u20ac12', venue: { id: 'v9', name: 'Sala', country: 'ES' } })).toEqual({ methods: ['door'], price: 12, currency: 'EUR' }));
  it('a UK organiser with a pin abroad nobody named: no currency is claimed, the server picks', () => {
    expect(priceCurrency({ ...FULL, town: { ...FULL.town!, code: 'GB' }, venue: inMumbai })).toBeNull();
    expect(pay({ town: { ...FULL.town!, code: 'GB' }, venue: inMumbai })).toEqual({ methods: ['door'], price: 500 });
  });
  it('Dublin with an unnamed country is euros; a pin that disagrees with the town claims nothing', () => {
    const at = (lat: number, lng: number) => ({ ...held, name: 'Hall', lat, lng, city_name: '' });
    const town = { id: 'geo:2964574', name: 'Dublin', code: 'IE' };
    expect(priceCurrency({ ...FULL, town, venue: at(53.35, -6.26) })).toBe('EUR');
    expect(priceCurrency({ ...FULL, town, venue: at(51.5, -0.12) })).toBeNull();
    expect([at(54.6, -5.93), at(50.27, -5.05), at(55.86, -4.25), at(51.62, -3.94)].map((venue) => priceCurrency({ ...FULL, venue }))).toEqual(['GBP', 'GBP', 'GBP', 'GBP']);
  });
  it('the currency a person chose wins, pounds too', () => expect(pay({ currency: 'GBP', venue: { id: 'v9', name: 'Sala', country: 'ES' } })).toEqual({ methods: ['door'], price: 500, currency: 'GBP' }));
  it('the town picked after town_needed goes as venue.city_name', () => expect(setupPayload({ ...FULL, venue: { ...inMumbai, city_name: 'Powai', town_key: 'geo:1275339' } }).venue).toMatchObject({ city_name: 'geo:1275339' }));
  it.each([['20000', 'INR', 20000], ['20000', 'EUR', NaN], ['999999', 'INR', 999999], ['\u20b9500', 'INR', 500], ['12 \u20ac', 'EUR', 12], ['12,50', 'EUR', 12.5], ['1,500', 'INR', NaN]])('cap and sign: %s %s', (t, c, want) => expect(parsePrice(t as string, c as string)).toEqual(want));
  it('a reload keeps the picked town, the venue country and the currency', () => {
    const m = memory(); const a: Answers = { ...FULL, town: { ...MUMBAI, city: 'Mumbai', cityId: 'c9' }, venue: { ...inMumbai, country: 'IN', town_key: 'geo:1' }, currency: 'INR' };
    writeStored(m, { ...freshStored('u1'), a }); expect(readStored(m)?.a).toEqual(a);
  });
  it('Free sends no price and no link', () => expect(setupPayload({ ...FULL, pay: ['free'], price: '8', link: 'https://t.example' }).pay).toEqual({ methods: ['free'] }));
  it('Free clears the others and the others clear Free', () => {
    expect(PAY_CHIPS.map(([, k]) => k)).toEqual(['door', 'ticket_link', 'bank_transfer', 'cash', 'free']);
    expect(togglePay(['door', 'cash'], 'free')).toEqual(['free']);
    expect(togglePay(['free'], 'door')).toEqual(['door']);
    expect(togglePay(['door'], 'door')).toEqual([]);
  });
});

describe('answers stay on the phone', () => {
  it.each([...SETUP_STEPS])('a reload on %s comes back to it with everything typed', (step) => {
    const s = memory(); const saved = { ...freshStored('u1'), step, a: FULL };
    writeStored(s, saved);
    expect(openStored(readStored(s), 'u1')).toEqual(saved);
  });
  it('another account starts clean, with its own key', () => {
    const saved = { ...freshStored('u1'), step: 'pay' as DoorStep, a: FULL };
    const other = openStored(saved, 'u2');
    expect(other.a).toEqual(EMPTY_ANSWERS);
    expect(other.uid).toBe('u2');
    expect(other.key).not.toBe(saved.key);
  });
  it('signed out with a set-up under way: the email step, then back to the same step', () => {
    const out = openStored({ ...freshStored('u1'), step: 'venue', a: FULL }, null);
    expect(out).toMatchObject({ step: 'email', resume: 'venue', a: FULL });
    expect(openStored(out, 'u1')).toMatchObject({ step: 'venue', resume: null, a: FULL });
  });
  it('proving the email again keeps every answer, both links and the key', () => {
    const s = { ...freshStored('u1'), step: 'pay' as DoorStep, a: FULL, sentTo: 'ana@example.com' };
    expect(proveAgain(s, 'pay', null)).toEqual({ ...s, step: 'email', resume: 'pay', sentTo: '' });
  });
  it.each(['{', '{}', '{"v":2}', '{"v":1,"step":"later","key":"k","a":{}}', 'null'])('stored text nobody can read starts clean: %s', (raw) => {
    const s = memory(); s.setItem(DOOR_STORE_KEY, raw);
    expect(readStored(s)).toBeNull();
  });
  it('no storage: reading and writing are quiet', () => {
    expect(readStored(null)).toBeNull();
    expect(() => writeStored({ setItem: () => { throw new Error('full'); } } as unknown as Storage, freshStored())).not.toThrow();
  });
  it('the key is a UUID', () => expect(newSetupKey()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/));
});

it('progress and the closed date box read as drawn', () => {
  expect(SETUP_STEPS.map(percentOf)).toEqual([17, 33, 50, 67, 83, 100]);
  expect(dateWords('2027-01-12')).toBe('Tue 12 Jan');
  expect(dateWords('2027-02-30')).toBe('');
  expect(WORDS.fail).toBe(FAIL);
});
