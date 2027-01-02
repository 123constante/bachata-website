// Made-up situations for the drawing. Mockup only.
import type { MeetFace, MeetOption, MeetParty } from '@/modules/dancer-app/screens/meetup/meetTypes';
import { face, YOU } from '../party-meetup/data';

export type Scene = {
  route: '/tonight' | '/app/nights' | '/app/home-row';
  signedIn: boolean;
  mine: 'none' | 'joined' | 'open' | 'left';
  joined: number;
  paused: boolean;
  /** The meet-up read. */
  status: 'loading' | 'failed' | 'ready';
  /** The database has no meet-up for this night (or it is switched off): no pop-up, no button. */
  off: boolean;
  options: MeetOption[];
  /** Sharp faces shown once the person picks that option. */
  sharp: Record<string, MeetFace[]>;
  parties: MeetParty[];
  unsure: { count: number; faces: MeetFace[] };
  ask: boolean;
  goneName: string | null;
  canAddIdea: boolean;
  draft: string;
  saving: string[];
  /** Every save in this situation fails. */
  broken: boolean;
  error: string | null;
  note: string | null;
  /** The dark pop-up is up. */
  pop: boolean;
  /** A save came back saying this: the line that stands in for the card. */
  standIn: string | null;
  /** The chat closed while the pop-up was up. */
  locked: boolean;
  /** Today's "Chat is open" pop-up (fifth to join). Unchanged. */
  sheet: boolean;
  step: 'card' | 'done' | 'skip';
  /** The tap on Join fails. */
  joinFails: boolean;
  joinError: string | null;
  banned?: boolean;
  otherCity?: string;
};

const blur = (names: string[]) => names.slice(0, 3).map((n) => ({ name: n.slice(0, 1), photo: face(n).photo }));
const opt = (id: string, label: string, names: string[], count = names.length): MeetOption => ({ id, label, count, faces: blur(names), on: false });
export const pickIn = (options: MeetOption[], sharp: Scene['sharp'], id: string, label?: string): MeetOption[] =>
  options.map((o) => (o.id === id && !o.on ? { ...o, label: label ?? o.label, on: true, count: o.count + 1, faces: [YOU, ...(sharp[id] ?? [])] } : o));

const names = { before: ['Maya'], party: ['Dario', 'Zoe'], after: ['Kofi'] };
const many = { before: ['Maya', 'Lena', 'Ravi', 'Zoe', 'Ben', 'Carla', 'Nico', 'Aisha'], party: ['Dario', 'Tom', 'Aisha', 'Nico'], after: ['Kofi', 'Ines', 'Zoe', 'Maya', 'Tom', 'Ravi', 'Carla', 'Ben'], idea: ['Ines', 'Ben', 'Lena'] };
const sharpOf = (all: Record<string, string[]>) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.map(face)]));
const cards = (a: string[], b: string[], c: string[]) => [opt('before', 'Meet before', a), opt('party', 'Meet at the party', b), opt('after', 'After-party', c)];
const FEW = cards(names.before, names.party, names.after);
const MANY = [opt('before', 'Meet before', many.before, 14), opt('party', 'Meet at the party', many.party, 131), opt('after', 'After-party', many.after, 22), { ...opt('idea', 'Food first at Brick Lane', many.idea, 6), canReport: true }];
const party = (id: string, name: string, venue: string, who: string[], count = who.length): MeetParty => ({ id, name, venue, count, faces: blur(who) });
const PARTIES = [party('wild', 'Wild Bachata', 'Dance Station', ['Dario', 'Zoe']), party('nye', 'NYE Masquerade Ball', 'BPM Dance Studios', ['Maya', 'Tom', 'Aisha'], 17), party('outdoor', 'Outdoor Party', 'Grant\u2019s Quay Wharf', ['Ben'])];
const SAVE_FAILED = 'Couldn\u2019t save. Try again.';
const PICKED = pickIn(FEW, sharpOf(names), 'after');

const BASE: Scene = {
  route: '/tonight', signedIn: true, mine: 'joined', joined: 3, paused: false, status: 'ready', off: false, options: FEW, sharp: sharpOf(names),
  parties: PARTIES, unsure: { count: 1, faces: blur(['Kofi']) }, ask: false, goneName: null, canAddIdea: true, draft: '', saving: [], broken: false, error: null, note: null,
  pop: true, standIn: null, locked: false, sheet: false, step: 'card', joinFails: false, joinError: null,
};
const s = (over: Partial<Scene>): Scene => ({ ...BASE, ...over });
const app = (route: Scene['route'], over: Partial<Scene>): Scene => s({ route, ...over });

type Case = [string, string, Scene];
const TONIGHT: Case[] = [
  ['before', 'Before joining', s({ mine: 'none', joined: 2, pop: false })],
  ['out', 'Signed out', s({ signedIn: false, mine: 'none', joined: 2, pop: false })],
  ['in', 'Just joined', BASE],
  ['empty', 'Nobody picked', s({ joined: 1, options: cards([], [], []), sharp: {}, unsure: { count: 0, faces: [] } })],
  ['closed', 'Closed, not picked', s({ pop: false })],
  ['return', 'Back later, not picked', s({ joined: 4 })],
  ['picked', 'Picked', s({ joined: 4, options: PICKED })],
  ['pickedbox', 'Back later, picked', s({ joined: 4, options: PICKED, pop: false })],
  ['many', 'Many', s({ joined: 4, options: pickIn(MANY, sharpOf(many), 'after'), sharp: sharpOf(many) })],
  ['which', 'Which party?', s({ ask: true })],
  ['noparty', 'No party listed', s({ ask: true, parties: [], unsure: { count: 0, faces: [] } })],
  ['gone', 'Party gone', s({ ask: true, goneName: 'NYE Masquerade Ball', parties: [PARTIES[0], PARTIES[2]] })],
  ['whichfail', 'Which party fails', s({ ask: true, broken: true, error: SAVE_FAILED })],
  ['loading', 'Loading', s({ status: 'loading' })],
  ['failed', 'No signal', s({ status: 'failed' })],
  ['saving', 'Saving', s({ saving: ['after'] })],
  ['unsaved', 'Save fails', s({ broken: true, draft: 'Food first?', error: SAVE_FAILED })],
  ['added', 'Idea added', s({ canAddIdea: false, options: [...FEW, { id: 'mine', label: 'Food first?', count: 1, on: true, faces: [YOU] }] })],
  ['already', 'Already picked', s({ canAddIdea: false, options: PICKED, note: 'You already picked \u201cAfter-party\u201d.' })],
  ['joinfail', 'Join fails', s({ mine: 'none', joined: 2, pop: false, joinFails: true })],
  ['off', 'Question not loaded', s({ off: true, pop: false })],
  ['paused', 'Paused', s({ paused: true, pop: false })],
  ['pausedopen', 'Paused while open', s({ standIn: 'Party chat is switched off for now.' })],
  ['removedopen', 'Removed while open', s({ standIn: 'Join tonight\u2019s chat first.' })],
  ['shut', 'Chat closed while open', s({ locked: true, options: PICKED, canAddIdea: false })],
  ['left', 'Left the chat', s({ mine: 'left', pop: false })],
  ['banned', 'Banned', s({ mine: 'none', banned: true, pop: false })],
  ['othercity', 'Other city', s({ mine: 'none', otherCity: 'Manchester', pop: false })],
  ['opened', 'Chat opens while open', s({ mine: 'open', joined: 5 })],
  ['fifth', 'Fifth to join', s({ mine: 'open', joined: 5, pop: false, sheet: true })],
  ['live', 'Chat open', s({ mine: 'open', joined: 12, pop: false })],
];
const screen = (route: Scene['route'], p: string): Case[] => [
  [`${p}-before`, 'Before joining', app(route, { mine: 'none', joined: 2, pop: false })],
  [`${p}-in`, 'Just joined', app(route, {})],
  [`${p}-closed`, 'Closed, not picked', app(route, { pop: false })],
  [`${p}-picked`, 'Back later, picked', app(route, { joined: 4, options: PICKED, pop: false })],
  [`${p}-fifth`, 'Fifth to join', app(route, { mine: 'open', joined: 5, pop: false, sheet: true })],
];

export const SCREENS: [string, string, Case[]][] = [
  ['tonight', 'Tonight page', TONIGHT],
  // App Home and Nights get the pop-up when they are redrawn in cream (P1003, owner 2027-01-02).
];
export const APP_SCREENS = screen; // kept for that redraw
export const CASES: Case[] = SCREENS.flatMap(([, , cs]) => cs);
