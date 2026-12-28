// MOCKUP ONLY. Every name, address and picture here is made up. Nothing is read from or sent to a server.
import type { OpenNight } from '@/modules/raffle-win/model';
import type { NightFactsData } from './views/NightFacts';
import type { WinTicketData } from './views/WinTicket';

/** A made-up flyer, drawn here so no real picture is used. */
export const flyer = (top: string, big: string, foot: string, a: string, b: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`
    + `<rect width="400" height="500" fill="url(#g)"/><circle cx="330" cy="90" r="120" fill="#fff" opacity=".12"/><circle cx="60" cy="430" r="150" fill="#000" opacity=".14"/>`
    + `<text x="200" y="170" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="#fff" opacity=".9">${top}</text>`
    + `<text x="200" y="250" text-anchor="middle" font-family="Arial,sans-serif" font-size="52" font-weight="900" fill="#fff">${big}</text>`
    + `<text x="200" y="330" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" font-weight="700" fill="#fff">${foot}</text></svg>`,
  )}`;

export const FLYER_USUAL = flyer('BACHATA FRIDAYS', 'FRIDAYS', 'AT THE VAULTS BAR', '#7a1d4f', '#e2532d');
export const FLYER_BIRTHDAY = flyer('BACHATA FRIDAYS', 'BIRTHDAY', 'AT SAMPLE DANCE ROOMS', '#0f4c5c', '#2a9d8f');
export const FLYER_SUNDAY = flyer('SENSUAL SUNDAYS', 'SUNDAY', 'AT HARBOUR HALL', '#33266e', '#8f5bd6');

const VAULTS = { venue: 'The Vaults Bar', address: '3 Example Lane, London', postcode: 'W1 1AB' };
const ROOMS = { venue: 'Sample Dance Rooms', address: '14 Example Road, London', postcode: 'E1 1AA' };
const mapOf = (v: { venue: string; postcode: string | null }) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.venue} ${v.postcode ?? ''}`.trim())}`;
const eventOf = (date: string) => `https://bachatacalendar.co.uk/event/bachata-fridays?date=${date}`;

/** The facts of one date, as every holder screen shows them. */
export const FACTS_OWN_VENUE: NightFactsData = { ...ROOMS, mapUrl: mapOf(ROOMS), eventUrl: eventOf('2027-01-15') };
export const FACTS_USUAL: NightFactsData = { ...VAULTS, mapUrl: mapOf(VAULTS), eventUrl: eventOf('2027-01-29') };
export const FACTS_NO_ADDRESS: NightFactsData = { venue: 'Sample Dance Rooms', address: null, postcode: 'E1 1AA', mapUrl: mapOf(ROOMS), eventUrl: eventOf('2027-01-15') };

const QR = 'made-up-door-code';
/** S1: the date has its own venue, flyer and title. */
export const WIN_ONE: WinTicketData = {
  id: 'w1', title: 'Birthday Special', seriesName: 'Bachata Fridays', dateLine: 'Friday 15 Jan', timeLine: null,
  posterUrl: FLYER_BIRTHDAY, facts: FACTS_OWN_VENUE, qrToken: QR, canGiveBack: true,
};
export const WIN_SECOND: WinTicketData = {
  id: 'w2', title: 'Bachata Fridays', seriesName: null, dateLine: 'Friday 29 Jan', timeLine: null,
  posterUrl: FLYER_USUAL, facts: FACTS_USUAL, qrToken: `${QR}-2`, canGiveBack: true,
};
export const WIN_NO_ADDRESS: WinTicketData = { ...WIN_ONE, facts: FACTS_NO_ADDRESS };
export const WINNER = { first: 'Maya', hi: 'Good evening, Maya' };
export const CANCELLED = { night: 'Friday 15 Jan', chooseBy: 'Sunday 31 Jan' };

/** S2: what the pick list is given. One event has dates at two venues, one date with its own title and flyer,
 * and one date (22 Jan) whose venue changed, so its old flyer is hidden: no flyer is handed in for it. */
const n = (occurrenceId: string, title: string, startLocal: string, venueName: string, posterUrl: string | null, publicEventId: string): OpenNight =>
  ({ occurrenceId, title, startLocal, venueName, posterUrl, publicEventId });
export const NIGHTS_MIXED: OpenNight[] = [
  n('f1', 'Bachata Fridays', '2027-01-08T20:00:00', 'The Vaults Bar', FLYER_USUAL, 'ev-fridays'),
  n('f2', 'Birthday Special', '2027-01-15T20:00:00', 'Sample Dance Rooms', FLYER_BIRTHDAY, 'ev-fridays'),
  n('f3', 'Bachata Fridays', '2027-01-22T20:00:00', 'Sample Dance Rooms', null, 'ev-fridays'),
  n('f4', 'Bachata Fridays', '2027-01-29T20:00:00', 'The Vaults Bar', FLYER_USUAL, 'ev-fridays'),
  n('r1', 'Rooftop Social', '2027-01-09T19:00:00', 'Sky Terrace', null, 'ev-roof'),
  n('r2', 'Rooftop Social', '2027-01-23T19:00:00', 'Sky Terrace', null, 'ev-roof'),
  n('s1', 'Sensual Sundays', '2027-01-10T18:00:00', 'Harbour Hall', FLYER_SUNDAY, 'ev-sundays'),
];
export const NIGHTS_ONE: OpenNight[] = [NIGHTS_MIXED[6]];

/** S3 and S4: the emails. */
export const MAIL = {
  from: 'Bachata Calendar', fromAddress: 'hello@bachatacalendar.co.uk',
  title: 'Birthday Special', seriesName: 'Bachata Fridays', dateLine: 'Friday 15 Jan', longDate: 'Friday 15 January', firstName: 'Maya', timeLine: '8:00pm', endLine: '1:00am',
  posterUrl: FLYER_BIRTHDAY, facts: FACTS_OWN_VENUE, qrToken: QR,
  old: { ...VAULTS, timeLine: '8:00pm' }, newTime: '9:00pm', newEnd: '2:00am',
};

/** S3 and S4, the other shapes the emails must survive. All made up. */
const eventLong = 'https://bachatacalendar.co.uk/event/sensual-thursdays-wolverhampton?date=2027-01-14';
export const MAIL_NO_ADDRESS = { ...MAIL, facts: FACTS_NO_ADDRESS };
/** A venue with a name only: no street, no postcode, no stored map link and no pin, so there is nothing a Map button could open. */
export const MAIL_NO_MAP = { ...MAIL, facts: { venue: 'Sample Dance Rooms', address: null, postcode: null, mapUrl: null, eventUrl: eventOf('2027-01-15') } };
export const MAIL_LONG = {
  ...MAIL,
  title: 'Bachata Sensual Weekender Pre-Party with Live Band and Showcase Night', seriesName: 'Supercalifragilistic Sensual Thursdays Wolverhampton', dateLine: 'Thursday 14 Jan', longDate: 'Thursday 14 January',
  facts: {
    venue: 'The Grand Northern Assembly Rooms and Ballroom at Wolverhampton Racecourse',
    address: '2nd Floor, Units 14 to 16, Gorsebrook Industrial Estate, Dunstall Park Road, Wolverhampton', postcode: 'WV6 0PE',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=The%20Grand%20Northern%20Assembly%20Rooms%20WV6%200PE', eventUrl: eventLong,
  },
};
/** A date with no title of its own: the series name is the title and nothing sits under it. */
export const MAIL_SERIES_ONLY = { ...MAIL, title: 'Bachata Fridays', seriesName: null, dateLine: 'Friday 29 Jan', posterUrl: FLYER_USUAL, facts: FACTS_USUAL };
/** The date moved one week: same venue, new date, so the flyer is still right. */
export const MAIL_MOVED = { ...MAIL, dateLine: 'Friday 22 Jan', facts: { ...FACTS_OWN_VENUE, eventUrl: eventOf('2027-01-22') }, oldDate: 'Friday 15 Jan' };

/** S6 and S7: the organiser's change. The page behind is the app's own test event (Bachata Fridays, Fri 15 Jan, The Vaults Bar). */
export const CHANGE = {
  dateWords: 'Fri 15 Jan', from: 'The Vaults Bar', to: 'Sample Dance Rooms', toAddress: '14 Example Road, London E1 1AA',
  holders: 4, guestList: 3, large: 126, largeGuest: 12, ownVenueDates: 34,
  flyerUrl: FLYER_USUAL,
};
