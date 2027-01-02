// Made-up data only (course-everyone-screens). The screens only show what is in here and in the answers.
import type { Answers } from '@/modules/organiser/course/answers';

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
/** A first class date that is over. */
export const PAST_START = '2026-11-03';
export const LINK = 'bachatacalendar.co.uk/event/example-course';

/** A finished set of answers, for the cases that start late in the journey. */
export const FULL: Partial<Answers> = {
  name: 'Bachata for Beginners', days: [1], t1s: '19:30', t1e: '20:30', n: 6, start: '2027-01-12', venue: 'Example Dance Studio',
  amt: '60', pay: ['Booking link'], link: 'example.com/book', book: 'No, just turn up', photo: true, me: 'maria@example.com', pname: 'Maria Silva', town: 'London', pic: true,
};
/** What a flyer or a link fills in. The booking link is only what the QR code holds; anything not printed stays empty. */
export const READS = {
  flyer: { name: 'Bachata for Beginners', days: [1], t1s: '19:30', n: 6, start: '2027-01-12', venue: 'Example Dance Studio', amt: '60', pay: ['Booking link'], link: 'example.com/book', photo: true },
  link: { name: 'Bachata for Beginners', days: [1], t1s: '19:30', n: 6, start: '2027-01-12', venue: 'Example Dance Studio', pay: ['Booking link'], link: 'example.com/your-course', photo: true },
} satisfies Record<string, Partial<Answers>>;
