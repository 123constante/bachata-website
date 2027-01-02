// Made-up situations for the drawing.
import type { MeetFace, MeetOption, MeetParty } from '@/modules/dancer-app/screens/meetup/meetTypes';
import { face, YOU } from '../party-meetup/data';

export type Scene = {
  signedIn: boolean;
  mine: 'none' | 'joined' | 'open' | 'left';
  joined: number;
  paused: boolean;
  status: 'loading' | 'failed' | 'ready';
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
  /** Today's "Chat is open" pop-up. */
  sheet: boolean;
  /** Which step of the pop-up: the question, then today's last step. */
  step: 'card' | 'done' | 'skip';
  banned?: boolean;
  otherCity?: string;
  note?: string;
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

const BASE: Scene = {
  signedIn: true, mine: 'joined', joined: 3, paused: false, status: 'ready', options: FEW, sharp: sharpOf(names),
  parties: PARTIES, unsure: { count: 1, faces: blur(['Kofi']) }, ask: false, goneName: null, canAddIdea: true, draft: '', saving: [], broken: false, error: null, sheet: false, step: 'card',
};
const s = (over: Partial<Scene>): Scene => ({ ...BASE, ...over });

export const CASES: [string, string, Scene][] = [
  ['before', 'Before joining', s({ mine: 'none', joined: 2 })],
  ['out', 'Signed out', s({ signedIn: false, mine: 'none', joined: 2 })],
  ['in', 'Just joined', BASE],
  ['empty', 'Nobody picked', s({ joined: 1, options: cards([], [], []), sharp: {}, unsure: { count: 0, faces: [] } })],
  ['picked', 'Came back', s({ joined: 4, options: pickIn(FEW, sharpOf(names), 'after') })],
  ['many', 'Many', s({ joined: 4, options: pickIn(MANY, sharpOf(many), 'after'), sharp: sharpOf(many) })],
  ['which', 'Which party?', s({ ask: true })],
  ['noparty', 'No party listed', s({ ask: true, parties: [], unsure: { count: 0, faces: [] } })],
  ['gone', 'Party gone', s({ ask: true, goneName: 'NYE Masquerade Ball', parties: [PARTIES[0], PARTIES[2]] })],
  ['loading', 'Loading', s({ status: 'loading' })],
  ['failed', 'Load failed', s({ status: 'failed' })],
  ['saving', 'Saving', s({ saving: ['after'] })],
  ['unsaved', 'Save fails', s({ broken: true, draft: 'Food first?', error: 'Couldn\u2019t save. Try again.' })],
  ['paused', 'Paused', s({ paused: true })],
  ['left', 'Left the chat', s({ mine: 'left' })],
  ['fifth', 'Fifth to join', s({ mine: 'open', joined: 5, sheet: true })],
  ['opening', 'Chat opening', s({ mine: 'joined', joined: 5 })],
  ['whichfail', 'Which party fails', s({ ask: true, broken: true, error: 'Couldn\u2019t save. Try again.' })],
  ['added', 'Idea added', s({ canAddIdea: false, options: [...FEW, { id: 'mine', label: 'Food first?', count: 1, on: true, faces: [YOU] }] })],
  ['already', 'Already listed', s({ canAddIdea: false, options: pickIn(FEW, sharpOf(names), 'after'), note: '\u201cAfter-party\u201d was already on the list, so you joined it.' })],
  ['banned', 'Banned', s({ mine: 'none', joined: 3, banned: true })],
  ['othercity', 'Other city', s({ mine: 'none', joined: 3, otherCity: 'Manchester' })],
  ['live', 'Chat open', s({ mine: 'open', joined: 12 })],
];
