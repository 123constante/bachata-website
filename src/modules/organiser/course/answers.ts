// What a course being added is: the answers, and the words the screens offer. No made-up data.
export const PAY = ['Pay at the door', 'Bank transfer', 'Cash', 'Booking link'];
export const LEVELS = ['Beginner', 'Improver', 'Intermediate', 'Advanced', 'All levels'];
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const OFTEN = ['Every week', 'Every 2 weeks', 'Every 4 weeks', 'Dates I pick'];

/** One class that differs from the rest, kept under the date it would have had. */
export interface Changed { date: string; s: string; e: string }
/** `id` is missing for a venue the person typed: it is made when the course is published. */
export interface Venue { id?: string; name: string; line: string }
export interface Page { id?: string; name: string; kind: string }

export interface Answers {
  name: string; days: number[]; own: boolean; days2: number[]; t1s: string; t1e: string; t2s: string; t2e: string;
  often: string; n: number; start: string; picked: string[]; skips: number[]; odd: Record<string, Changed>;
  venue: string; venueId: string; amt: string; free: boolean; one: boolean; amt1: string; pay: string[]; link: string; photo: boolean;
  desc: string; book: string; join: string; upto: number; raffle: string; level: string; teachers: string[];
  me: string; code: string; pname: string; town: string; pic: boolean; page: string;
  url: string; q: string; vname: string; vpost: string;
  out: Record<string, { text: string; data: Partial<Answers> }>;
}
export const BLANK: Answers = {
  name: '', days: [], own: false, days2: [], t1s: '', t1e: '', t2s: '', t2e: '',
  often: 'Every week', n: 0, start: '', picked: [], skips: [], odd: {},
  venue: '', venueId: '', amt: '', free: false, one: false, amt1: '', pay: [], link: '', photo: false,
  desc: '', book: 'Yes, book first', join: 'No, from the first class only', upto: 3, raffle: 'Off', level: '', teachers: [],
  me: '', code: '', pname: '', town: '', pic: false, page: '', url: '', q: '', vname: '', vpost: '', out: {},
};
/** Is this answer still untouched? */
export const isBlank = (a: Answers, k: keyof Answers): boolean => JSON.stringify(a[k]) === JSON.stringify(BLANK[k]);
