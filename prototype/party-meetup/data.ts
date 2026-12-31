// Made-up data only. Nobody here is a real dancer; nothing is read from or saved to the site.
import { londonTodayKey, addDaysToKey } from '@/lib/londonDate';
import { dateParts, fullDate } from '@/modules/dancer-app/screens/nights/nightsDates';
import type { ChatMember } from '@/modules/dancer-app/screens/partychat/usePartyChatPeople';
import type { ChatMsg } from '@/modules/dancer-app/screens/partychat/partyChatSync';
import type { AdminIdea, AdminMessage, AdminPerson, AdminPlace } from './AdminChatMeetup';
import type { MeetFace, MeetOption, MeetParty, MeetPlace } from './meetTypes';

const LOOK: Record<string, [string, string, string]> = {
  You: ['#f0c29a', '#3a241a', '#e23a24'], Maya: ['#c68a62', '#1b1210', '#b8336a'], Dario: ['#e8b48e', '#6b3d1e', '#5b3fb0'],
  Kofi: ['#7a4a31', '#151010', '#1d6b3a'], Ines: ['#f3cba8', '#a8632b', '#2a6f97'], Lena: ['#f1d0b0', '#d9b36a', '#8a5a00'],
  Ravi: ['#b07a52', '#120d0b', '#00707a'], Zoe: ['#e9bd97', '#7a2e1f', '#3d5a80'], Nico: ['#d9a37c', '#2b1c14', '#6a4c93'],
  Aisha: ['#8d5a3b', '#0f0b0a', '#c1440e'], Ben: ['#f4d3b5', '#8c6239', '#386641'], Carla: ['#cf9a73', '#40241a', '#9d0208'],
};
const svg = ([skin, hair, bg]: [string, string, string]): string => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" fill="${bg}"/><circle cx="18" cy="14" r="10" fill="${hair}"/><ellipse cx="18" cy="17" rx="7.5" ry="9" fill="${skin}"/><path d="M4 36c1-9 8-11 14-11s13 2 14 11z" fill="${skin}"/><circle cx="15" cy="16" r="1.2" fill="#151311"/><circle cx="21" cy="16" r="1.2" fill="#151311"/><path d="M15 21q3 2.4 6 0" stroke="#151311" stroke-width="1" fill="none"/></svg>`,
)}`;
/** Tom has no photo: a plain circle with his first letter. */
export const face = (name: string): MeetFace => ({ name, photo: LOOK[name] ? svg(LOOK[name]) : null });
export const YOU = face('You');
const faces = (names: string[]) => names.map(face);

export const TODAY = londonTodayKey();
export const YESTERDAY = addDaysToKey(TODAY, -1);
export const CITY = 'London';
export const CHAT_ID = 'demo';
export const NEED = 5;
export const dateLine = (key: string) => fullDate(key);
const shortDay = (key: string) => { const p = dateParts(key); return `${p.weekday} ${p.day} ${p.month}`; };

export type Where = { want: string; wantCount: number; places: MeetPlace[]; planId: string | null };
export type AdminData = { state: 'open' | 'closed'; date: string; total: number; people: AdminPerson[]; ideas: AdminIdea[]; places: AdminPlace[]; messages: AdminMessage[] };
export type Scene = {
  id: string;
  route: string;
  signedIn: boolean;
  /** Everyone in tonight, the viewer included once they joined. */
  joined: number;
  mine: 'none' | 'in' | 'open' | 'closed';
  options: MeetOption[];
  /** Who you see, sharp, once you pick that option. */
  sharp: Record<string, MeetFace[]>;
  ideaMine: boolean;
  askParty: boolean;
  parties: (MeetParty & { sharp: MeetFace[] })[];
  unsure: { count: number; faces: MeetFace[]; sharp: MeetFace[] };
  goneName: string | null;
  where: Where | null;
  sheet: null | 'card' | 'done' | 'skip';
  msgs: ChatMsg[];
  members: ChatMember[];
  online: Set<string>;
  total: number;
  menuOpen: boolean;
  email: 'where' | 'plan';
  stop: 'ok' | 'old' | 'bad';
  admin: AdminData;
};

export const SCREENS: [string, string, [string, string][]][] = [
  ['tonight', 'Tonight', [['t-none', 'Nobody yet'], ['t-one', 'A few in'], ['t-many', 'Chat open, many'], ['t-out', 'Signed out'], ['t-back', 'Came back']]],
  ['nights', 'Nights', [['n-join', 'Join'], ['n-in', 'You are in'], ['n-open', 'Chat open']]],
  ['chat', 'Chat', [['c-none', 'No picks'], ['c-one', 'A few picks'], ['c-many', 'Many picks'], ['c-closed', 'Closed'], ['c-menu', 'Menu']]],
  ['party', 'Which party', [['wp-none', 'None listed'], ['wp-one', 'One party'], ['wp-many', 'Many parties'], ['wp-hidden', 'Party hidden']]],
  ['where', 'Where', [['w-none', 'No place yet'], ['w-one', 'One place'], ['w-many', 'Many places'], ['w-closed', 'Closed']]],
  ['plan', 'Plan set', [['p-one', 'One place'], ['p-many', 'Many places'], ['p-closed', 'Closed']]],
  ['email', 'Emails', [['e-where', 'Where?'], ['e-plan', 'Plan set']]],
  ['stop', 'Stop emails', [['s-ok', 'Stopped'], ['s-old', 'Old link'], ['s-bad', 'Bad link']]],
  ['admin', 'Admin', [['a-none', 'No picks'], ['a-one', 'A few'], ['a-many', 'Many'], ['a-past', 'Past night']]],
];
export const screenOf = (caseId: string): string => SCREENS.find(([, , cs]) => cs.some(([c]) => c === caseId))?.[0] ?? 'tonight';

// ---- the card ----
const blur = (names: string[]): MeetFace[] => names.slice(0, 3).map((n) => ({ name: n.slice(0, 1), photo: face(n).photo }));
type Seed = { id: string; label: string; names: string[]; count?: number; on?: boolean; canReport?: boolean };
const build = (seeds: Seed[]): Pick<Scene, 'options' | 'sharp'> => ({
  options: seeds.map((s) => {
    const count = (s.count ?? s.names.length) + (s.on ? 1 : 0);
    return { id: s.id, label: s.label, count, on: !!s.on, canReport: s.canReport, faces: s.on ? [YOU, ...faces(s.names)] : blur(s.names) };
  }),
  sharp: Object.fromEntries(seeds.map((s) => [s.id, faces(s.names)])),
});
const NONE: Seed[] = [{ id: 'before', label: 'Meet before', names: [] }, { id: 'party', label: 'Meet at the party', names: [] }, { id: 'after', label: 'After-party', names: [] }];
const ONE: Seed[] = [
  { id: 'before', label: 'Meet before', names: ['Maya'] },
  { id: 'party', label: 'Meet at the party', names: ['Dario'] },
  { id: 'after', label: 'After-party', names: ['Kofi', 'Ines'] },
  { id: 'idea-tom', label: 'Tacos first', names: ['Tom'], canReport: true },
];
const MANY: Seed[] = [
  { id: 'before', label: 'Meet before', names: ['Maya', 'Lena', 'Ravi', 'Zoe', 'Ben', 'Carla', 'Nico', 'Aisha'], count: 14 },
  { id: 'party', label: 'Meet at the party', names: ['Dario', 'Tom', 'Aisha', 'Nico'], count: 31 },
  { id: 'after', label: 'After-party', names: ['Kofi', 'Ines', 'Zoe', 'Maya', 'Tom', 'Ravi', 'Carla', 'Ben'], count: 22 },
  { id: 'idea-ines', label: 'Food first at Brick Lane', names: ['Ines', 'Ben', 'Lena'], count: 6, canReport: true },
  { id: 'idea-ravi', label: 'Kizomba room after', names: ['Ravi', 'Carla', 'Tom'], canReport: true },
];
const on = (seeds: Seed[], id: string): Seed[] => seeds.map((s) => (s.id === id ? { ...s, on: true } : s));

// ---- which party ----
const party = (id: string, name: string, venue: string, names: string[], count = names.length) => ({ id, name, venue, count, faces: blur(names), sharp: faces(names) });
const WILD = party('wild', 'Wild Bachata', 'Dance Station', ['Dario', 'Zoe'], 2);
const NYE = party('nye', 'NYE Masquerade Ball', 'BPM Dance Studios', ['Maya', 'Tom', 'Aisha', 'Nico'], 17);
const OUT = party('outdoor', 'Outdoor Party', 'Grant\u2019s Quay Wharf', ['Ben'], 1);
const unsure = (names: string[], count = names.length) => ({ count, faces: blur(names), sharp: faces(names) });

// ---- the chat ----
const ago = (mins: number, base = Date.now()) => new Date(base - mins * 60000).toISOString();
const member = (name: string, base: number, me = false): ChatMember => ({ profile_id: me ? 'me' : name.toLowerCase(), first_name: me ? 'Sam' : name, avatar_url: face(me ? 'You' : name).photo, top_role: null, joined_at: ago(300, base), is_me: me });
const msg = (i: number, name: string, body: string, mins: number, base: number): ChatMsg => {
  const me = name === 'You';
  return { id: `m${i}`, profile_id: me ? 'me' : name.toLowerCase(), display_name: me ? 'Sam' : name, avatar_url: face(name).photo, body, created_at: ago(mins, base), mine: me };
};
const people = (names: string[], base: number) => [member('You', base, true), ...names.map((n) => member(n, base))];
const TALK: [string, string][] = [['Maya', 'Hi all! First time at this one.'], ['Kofi', 'Same here. Anyone going for food first?'], ['You', 'I am in for the after-party.']];
const chat = (kind: 'none' | 'some' | 'many', base = Date.now()): Pick<Scene, 'msgs' | 'members' | 'online' | 'total'> => {
  const names = kind === 'many' ? ['Maya', 'Dario', 'Kofi', 'Ines', 'Tom', 'Lena', 'Ravi', 'Zoe', 'Nico', 'Aisha', 'Ben', 'Carla'] : ['Maya', 'Dario', 'Kofi', 'Ines'];
  return {
    msgs: kind === 'none' ? [] : TALK.map(([n, b], i) => msg(i, n, b, 40 - i * 9, base)),
    members: people(names, base),
    online: new Set(['me', 'maya', 'kofi']),
    total: kind === 'many' ? 112 : 5,
  };
};

// ---- where ----
const place = (id: string, text: string, by: string, names: string[], count = names.length, agreed = false): MeetPlace => ({
  id, text, by, count: count + (agreed ? 1 : 0), agreed, mine: by === 'You', faces: [...(agreed ? [YOU] : []), ...faces(names)],
});
const BAR = 'Bar Salsa, Charing Cross Road';
const where = (kind: 'none' | 'one' | 'many', plan: boolean, big = false): Where => {
  const first = plan ? place('p1', BAR, 'Maya', big ? ['Maya', 'Kofi', 'Ines', 'Zoe', 'Tom', 'Ravi'] : ['Maya', 'Kofi'], big ? 8 : 2, true) : place('p1', BAR, 'Maya', ['Maya', 'Kofi']);
  const rest = [place('p2', 'Outside Tottenham Court Road station, exit 1', 'Dario', ['Dario']), place('p3', 'Map: bit.ly/afters-map', 'Tom', ['Tom', 'Ben'])];
  return { want: 'After-party', wantCount: big ? 22 : 3, places: kind === 'none' ? [] : kind === 'one' ? [first] : [first, ...rest], planId: plan ? 'p1' : null };
};

// ---- admin ----
const admin = (kind: 'none' | 'one' | 'many', state: 'open' | 'closed'): AdminData => {
  const p = (name: string, picks: string[]): AdminPerson => ({ id: name.toLowerCase(), name, picks });
  const date = shortDay(state === 'closed' ? YESTERDAY : TODAY);
  if (kind === 'none') return { state, date, total: 5, people: ['Sam', 'Maya', 'Dario', 'Kofi', 'Ines'].map((n) => p(n, [])), ideas: [], places: [], messages: [] };
  const base: AdminData = {
    state, date, total: 5,
    people: [p('Sam', ['After-party']), p('Maya', ['Meet before', 'After-party']), p('Dario', ['Meet at the party: Wild Bachata']), p('Kofi', ['After-party']), p('Tom', ['Tacos first'])],
    ideas: [{ id: 'i1', text: 'Tacos first', by: 'Tom', count: 1 }],
    places: [{ id: 'p1', text: BAR, by: 'Maya', count: 3, plan: true }],
    messages: [{ id: 'm1', name: 'Maya', time: '19:42', body: 'Hi all! First time at this one.' }, { id: 'm2', name: 'Kofi', time: '19:51', body: 'Same here. Anyone going for food first?' }],
  };
  if (kind === 'one') return base;
  return {
    ...base, total: 112,
    people: [...base.people, p('Ines', ['Food first at Brick Lane', 'After-party']), p('Ravi', ['Kizomba room after']), p('Zoe', ['Meet before'])],
    ideas: [...base.ideas, { id: 'i2', text: 'Food first at Brick Lane', by: 'Ines', count: 6 }, { id: 'i3', text: 'Kizomba room after', by: 'Ravi', count: 3, reports: 2 }],
    places: [...base.places.map((x) => ({ ...x, count: 9 })), { id: 'p2', text: 'Outside Tottenham Court Road station, exit 1', by: 'Dario', count: 1 }, { id: 'p3', text: 'Map: bit.ly/afters-map', by: 'Tom', count: 2, reports: 1 }],
    messages: [...base.messages, { id: 'm3', name: 'Ravi', time: '20:05', body: 'Buy my tickets here, cheap cheap', reports: 3 }, { id: 'm4', name: 'Zoe', time: '20:11', body: 'See you all at the bar at 9.' }],
  };
};

const BASE: Omit<Scene, 'id'> = {
  route: '/tonight', signedIn: true, joined: 3, mine: 'none', ...build(ONE), ideaMine: false, askParty: false,
  parties: [WILD, NYE, OUT], unsure: unsure(['Kofi'], 1), goneName: null, where: null, sheet: null,
  ...chat('some'), menuOpen: false, email: 'where', stop: 'ok', admin: admin('one', 'open'),
};
const CHAT = `/app/party-chat/${CHAT_ID}`;
const yesterdayEvening = Date.now() - 20 * 3600000;

export const makeScene = (id: string): Scene => {
  const s = (over: Partial<Scene>): Scene => ({ ...BASE, id, ...over });
  const open = { route: CHAT, mine: 'open' as const, joined: 5 };
  const closed = { route: CHAT, mine: 'closed' as const, joined: 5, ...chat('some', yesterdayEvening) };
  const picked = build(on(ONE, 'after'));
  const pickedMany = build(on(MANY, 'after'));
  switch (id) {
    case 't-none': return s({ joined: 0, ...build(NONE), unsure: unsure([]), ...chat('none') });
    case 't-one': return s({});
    case 't-many': return s({ joined: 112, ...build(MANY), ...chat('many'), where: where('many', false, true) });
    case 't-out': return s({ signedIn: false });
    case 't-back': return s({ joined: 4, mine: 'in', ...picked });
    case 'n-join': return s({ route: '/app/nights' });
    case 'n-in': return s({ route: '/app/nights', joined: 4, mine: 'in', ...picked });
    case 'n-open': return s({ route: '/app/nights', joined: 5, mine: 'open', ...picked });
    case 'c-none': return s({ ...open, ...build(NONE), unsure: unsure([]), ...chat('none') });
    case 'c-one': return s({ ...open });
    case 'c-many': return s({ ...open, joined: 112, ...pickedMany, ...chat('many'), where: where('many', false, true) });
    case 'c-closed': return s({ ...closed, ...picked });
    case 'c-menu': return s({ ...open, menuOpen: true });
    case 'wp-none': return s({ joined: 4, mine: 'in', sheet: 'card', askParty: true, parties: [], unsure: unsure([]) });
    case 'wp-one': return s({ joined: 4, mine: 'in', sheet: 'card', askParty: true, parties: [WILD] });
    case 'wp-many': return s({ joined: 112, mine: 'open', sheet: 'card', askParty: true, ...build(MANY), ...chat('many'), unsure: unsure(['Kofi', 'Lena', 'Ravi'], 9) });
    case 'wp-hidden': return s({ joined: 4, mine: 'in', sheet: 'card', askParty: true, parties: [WILD, OUT], goneName: NYE.name });
    case 'w-none': return s({ ...open, ...picked, where: where('none', false) });
    case 'w-one': return s({ ...open, ...picked, where: where('one', false) });
    case 'w-many': return s({ ...open, joined: 112, ...pickedMany, ...chat('many'), where: where('many', false, true) });
    case 'w-closed': return s({ ...closed, ...picked, where: where('many', false) });
    case 'p-one': return s({ ...open, ...picked, where: where('one', true) });
    case 'p-many': return s({ ...open, joined: 112, ...pickedMany, ...chat('many'), where: where('many', true, true) });
    case 'p-closed': return s({ ...closed, ...picked, where: where('many', true) });
    case 'e-where': return s({ ...open, ...picked, route: '/email', email: 'where', where: where('none', false) });
    case 'e-plan': return s({ ...open, ...picked, route: '/email', email: 'plan', where: where('one', true) });
    case 's-ok': return s({ ...open, ...picked, route: '/stop', stop: 'ok', where: where('one', true) });
    case 's-old': return s({ route: '/stop', stop: 'old' });
    case 's-bad': return s({ route: '/stop', stop: 'bad' });
    case 'a-none': return s({ route: '/admin', admin: admin('none', 'open') });
    case 'a-one': return s({ route: '/admin', admin: admin('one', 'open') });
    case 'a-many': return s({ route: '/admin', admin: admin('many', 'open') });
    case 'a-past': return s({ route: '/admin', admin: admin('many', 'closed') });
    default: return s({});
  }
};
