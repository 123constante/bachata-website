// MOCKUP ONLY. Made-up festivals. Names are invented.
import { SCENES, type Scene } from '../admin-editor/data';
import { TODAY, addDays, shortLabel } from '../../shared/dates';
import type { DraftSession } from '@/modules/organiser/shared/programmeModel';

export type FestSession = DraftSession & { section: string };
export type Day = { date: string; sessions: FestSession[] };
export type Pass = { id: string; name: string; price: string; currency: string; note: string; days: string[] };

export type NewState = { name: string; who: string; first: string; last: string; place: string; link: string; flyer: boolean; busy?: boolean; failed?: string };
export type Sheet =
  | { kind: 'closed' } | { kind: 'pass'; id: string | null; failed?: string } | { kind: 'move'; to: string; busy?: boolean }
  | { kind: 'copy'; to: string; busy?: boolean; done?: boolean } | { kind: 'link'; failed?: string } | { kind: 'addDay' } | { kind: 'dropDay'; date: string };

export type Case = {
  id: string; label: string; screen: 'new' | 'page' | 'day' | 'passes' | 'pictures';
  form?: NewState; days?: Day[]; passes?: Pass[]; photos?: number; link?: string; status?: Scene['status'];
  load?: 'loading' | 'error'; readOnly?: boolean; day?: number; open?: number | 'new'; sheet?: Sheet; stale?: boolean; dropped?: string[];
};

export const FIRST = addDays(TODAY, 27); // Fri 29 Jan 2027
export const seriesIdOf = (id: string) => `admin-series-${id}`;
export const dayWord = shortLabel;

const person = (name: string, role: string) => ({ id: `p-${name}`, name, role, origin: 'stored' as const, removed: false });
const session = (n: number, type: 'class' | 'party' | 'masterclass', title: string, start: string, end: string, who?: string): FestSession => ({
  key: `s${n}`, original: null, type, title, start, end, levels: type === 'class' ? ['Improver'] : [], removed: false,
  people: who ? [person(who, type === 'party' ? 'dj' : 'teacher')] : [], section: type === 'party' ? 'Party' : type === 'masterclass' ? 'Masterclasses' : 'Classes',
});
const full = (date: string, classes = 3): Day => ({
  date,
  sessions: [
    ...Array.from({ length: classes }, (_, i) => session(i, 'class', ['Body movement', 'Footwork', 'Partner work', 'Musicality'][i % 4], `${String(11 + (i % 9)).padStart(2, '0')}:00`, `${String(11 + (i % 9)).padStart(2, '0')}:50`, i % 2 ? 'Bea Demo' : 'Cal Demo')),
    session(90, 'masterclass', 'Dominican masterclass', '18:00', '19:30', 'Dee Demo'),
    session(91, 'party', 'Night social', '22:00', '03:00', 'DJ Example'),
  ],
});
const threeDays = [full(FIRST), full(addDays(FIRST, 1), 4), full(addDays(FIRST, 2), 2)];
const fourteen = Array.from({ length: 14 }, (_, i) => (i < 3 ? full(addDays(FIRST, i)) : { date: addDays(FIRST, i), sessions: [] }));
const empty = [0, 1, 2].map((i) => ({ date: addDays(FIRST, i), sessions: [] }));
const passes: Pass[] = [
  { id: 'a', name: 'Full pass', price: '95', currency: 'GBP', note: 'All classes and parties', days: threeDays.map((d) => d.date) },
  { id: 'b', name: 'Saturday pass', price: '55', currency: 'GBP', note: '', days: [addDays(FIRST, 1)] },
  { id: 'c', name: 'Party pass', price: '30', currency: 'GBP', note: 'Parties only', days: threeDays.map((d) => d.date) },
];
const many: Pass[] = Array.from({ length: 17 }, (_, i) => ({ ...passes[i % 3], id: `m${i}`, name: `${passes[i % 3].name} ${i + 1}`, currency: i % 4 === 3 ? 'EUR' : 'GBP' }));
const blank: NewState = { name: '', who: '', first: '', last: '', place: '', link: '', flyer: false };
const typed: NewState = { name: 'Example Winter Festival', who: 'Ada Demo Crew', first: FIRST, last: addDays(FIRST, 2), place: 'Demo Hall', link: 'https://example.com/tickets', flyer: true };
const page = { screen: 'page' as const, days: threeDays, passes, photos: 4, link: 'https://example.com/tickets' };

export const CASES: Case[] = [
  { id: 'new-empty', label: 'New festival: empty', screen: 'new', form: blank },
  { id: 'new-filled', label: 'New festival: filled, 14 days', screen: 'new', form: { ...typed, last: addDays(FIRST, 13) } },
  { id: 'new-past', label: 'New festival: first day in the past', screen: 'new', form: { ...typed, first: addDays(TODAY, -3), last: addDays(TODAY, -1) } },
  { id: 'new-long', label: 'New festival: too many days', screen: 'new', form: { ...typed, last: addDays(FIRST, 15) } },
  { id: 'new-busy', label: 'New festival: saving', screen: 'new', form: { ...typed, busy: true } },
  { id: 'new-failed', label: 'New festival: no signal', screen: 'new', form: { ...typed, failed: 'Not saved. Check your connection, then try again.' } },
  { id: 'page', label: 'Festival page: live, 3 days', ...page },
  { id: 'page-draft', label: 'Festival page: just created', screen: 'page', days: empty, passes: [], photos: 0, link: '', status: 'draft' },
  { id: 'page-many', label: 'Festival page: 14 days', ...page, days: fourteen, passes: many, photos: 12 },
  { id: 'page-ended', label: 'Festival page: ended', ...page, status: 'ended' },
  { id: 'page-readonly', label: 'Festival page: cancelled (look only)', ...page, readOnly: true },
  { id: 'page-loading', label: 'Festival page: loading', screen: 'page', load: 'loading' },
  { id: 'page-error', label: 'Festival page: did not load', screen: 'page', load: 'error' },
  { id: 'page-addday', label: 'Add a day', ...page, sheet: { kind: 'addDay' } },
  { id: 'page-move', label: 'Move the first day', ...page, sheet: { kind: 'move', to: addDays(FIRST, 7) } },
  { id: 'page-copy', label: 'Copy this festival', ...page, sheet: { kind: 'copy', to: addDays(FIRST, 364) } },
  { id: 'page-copied', label: 'Copy: made', ...page, sheet: { kind: 'copy', to: addDays(FIRST, 364), done: true } },
  { id: 'page-link', label: 'Ticket link', ...page, sheet: { kind: 'link' } },
  { id: 'day', label: 'One day', ...page, screen: 'day', day: 0 },
  { id: 'day-empty', label: 'One day: nothing yet', ...page, screen: 'day', day: 0, days: empty },
  { id: 'day-many', label: 'One day: 32 sessions', ...page, screen: 'day', day: 0, days: [full(FIRST, 30), ...threeDays.slice(1)] },
  { id: 'day-readonly', label: 'One day: look only', ...page, screen: 'day', day: 0, readOnly: true },
  { id: 'day-session', label: 'Session: edit', ...page, screen: 'day', day: 0, open: 0 },
  { id: 'day-new', label: 'Session: add', ...page, screen: 'day', day: 0, open: 'new' },
  { id: 'day-stale', label: 'Session: someone else saved first', ...page, screen: 'day', day: 0, stale: true },
  { id: 'day-drop', label: 'Remove a day with sessions', ...page, screen: 'day', day: 1, sheet: { kind: 'dropDay', date: addDays(FIRST, 1) } },
  { id: 'passes', label: 'Passes', ...page, screen: 'passes' },
  { id: 'passes-empty', label: 'Passes: none', ...page, screen: 'passes', passes: [] },
  { id: 'passes-many', label: 'Passes: 17', ...page, screen: 'passes', passes: many },
  { id: 'passes-lost', label: 'Passes: a pass lost its day', ...page, screen: 'passes', passes: [passes[0], { ...passes[1], days: [] }], dropped: ['Saturday pass'] },
  { id: 'passes-edit', label: 'Pass: edit', ...page, screen: 'passes', sheet: { kind: 'pass', id: 'a' } },
  { id: 'passes-failed', label: 'Pass: no signal', ...page, screen: 'passes', sheet: { kind: 'pass', id: null, failed: 'Not saved. Check your connection, then try again.' } },
  { id: 'pictures', label: 'Pictures', ...page, screen: 'pictures' },
  { id: 'pictures-empty', label: 'Pictures: none', ...page, screen: 'pictures', photos: 0 },
];

for (const c of CASES) {
  SCENES.push({
    id: c.id, label: c.label, seriesId: seriesIdOf(c.id), name: 'Example Winter Festival', organisers: ['Ada Demo Crew'],
    status: c.status ?? 'live', dates: [{ date: FIRST }], festival: true,
  });
}
