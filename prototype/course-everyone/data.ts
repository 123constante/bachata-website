// Made-up data only (course-everyone-screens). The screens only show what is in here and in the answers.
export const VENUES = [
  { name: 'Example Dance Studio', line: '1 Example Road, London' },
  { name: 'Example Hall', line: '2 Sample Street, London' },
];
export const MANY_VENUES = Array.from({ length: 140 }, (_, i) => ({ name: `Example Venue ${i + 1}`, line: `${i + 1} Sample Street, London` }));
export const PEOPLE = ['Sam Example', 'Alex Sample'];
export const MANY_PEOPLE = Array.from({ length: 120 }, (_, i) => `Sample Teacher ${i + 1}`);
export const PAGES = [{ name: 'Maria', kind: 'Teacher page' }, { name: 'Example Nights', kind: 'Organiser page' }];
export const DRAFTS = ['Bachata for Beginners', 'Improvers Sensual Course', 'Ladies Styling Block'];
export const MANY_DRAFTS = Array.from({ length: 110 }, (_, i) => `Draft course ${i + 1}`);
export const PAY = ['Pay at the door', 'Bank transfer', 'Cash', 'Booking link'];
export const LEVELS = ['Beginner', 'Improver', 'Intermediate', 'Advanced', 'All levels'];
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const OFTEN = ['Every week', 'Every 2 weeks', 'Every 4 weeks', 'Dates I pick'];
export const PICK_DATES = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2027, 0, 12 + i * 7)).toISOString().slice(0, 10));
export const LINK = 'bachatacalendar.co.uk/event/example-course';

/** One class that differs from the rest, kept under the date it would have had. */
export interface Changed { date: string; s: string; e: string }
export interface Answers {
  name: string; days: number[]; own: boolean; days2: number[]; t1s: string; t1e: string; t2s: string; t2e: string;
  often: string; n: number; start: string; picked: string[]; skips: number[]; odd: Record<string, Changed>;
  venue: string; amt: string; free: boolean; one: boolean; amt1: string; pay: string[]; link: string; photo: boolean;
  desc: string; book: string; join: string; upto: number; raffle: string; level: string; teachers: string[];
  me: string; code: string; pname: string; town: string; pic: boolean; page: string;
  url: string; q: string; vname: string; vpost: string;
  out: Record<string, { text: string; data: Partial<Answers> }>;
}
export const BLANK: Answers = {
  name: '', days: [], own: false, days2: [], t1s: '', t1e: '', t2s: '', t2e: '',
  often: 'Every week', n: 0, start: '', picked: [], skips: [], odd: {},
  venue: '', amt: '', free: false, one: false, amt1: '', pay: [], link: '', photo: false,
  desc: '', book: 'Yes, book first', join: 'No, from the first class only', upto: 3, raffle: 'Off', level: '', teachers: [],
  me: '', code: '', pname: '', town: '', pic: false, page: '', url: '', q: '', vname: '', vpost: '', out: {},
};
/** A finished set of answers, for the cases that start late in the journey. */
export const FULL: Partial<Answers> = {
  name: 'Bachata for Beginners', days: [1], t1s: '19:30', t1e: '20:30', n: 6, start: '2027-01-12', venue: 'Example Dance Studio',
  amt: '60', pay: ['Booking link'], link: 'example.com/book', photo: true, me: 'maria@example.com', pname: 'Maria Silva', town: 'London', pic: true,
};
/** What a flyer or a link fills in. The booking link is only what the QR code holds; anything not printed stays empty. */
export const READS = {
  flyer: { name: 'Bachata for Beginners', days: [1], t1s: '19:30', n: 6, start: '2027-01-12', venue: 'Example Dance Studio', amt: '60', pay: ['Booking link'], link: 'example.com/book', photo: true },
  link: { name: 'Bachata for Beginners', days: [1], t1s: '19:30', n: 6, start: '2027-01-12', venue: 'Example Dance Studio', pay: ['Booking link'], link: 'example.com/your-course', photo: true },
} satisfies Record<string, Partial<Answers>>;
