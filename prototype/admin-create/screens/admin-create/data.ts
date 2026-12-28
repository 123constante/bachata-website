// MOCKUP ONLY. Made-up organisers and one scene per case.
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import type { WhoPage } from './WhoIsItFor';

const id = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
const page = (n: number, name: string, town: string | null, mine = false, live = true): WhoPage => ({ id: id(n), name, town, mine, live, photo: null });
const WORDS = ['Amber', 'Bright', 'Coral', 'Delta', 'Ember', 'Fable', 'Grove', 'Harbour', 'Indigo', 'Jade', 'Kite', 'Lumen', 'Meadow', 'North', 'Opal', 'Pebble'];
const KINDS = ['Bachata', 'Dance Co', 'Socials'];
const TOWNS = ['London', 'Bristol', 'Leeds', 'Manchester', 'Brighton'];

/** 53 current pages, near the live list's 54: the admin's own first, two not live, one long name. */
export const PAGES: readonly WhoPage[] = [
  page(1, 'Example Admin Socials', 'London', true),
  page(2, 'Demo Dance Co', 'Bristol'),
  page(3, 'The Very Long Example Name Latin Dance Collective of South East London', 'London'),
  page(4, 'Example Draft Studio', 'Leeds', false, false),
  page(5, 'Example Paused Nights', null, false, false),
  ...Array.from({ length: 48 }, (_, i) => page(10 + i, `${WORDS[Math.floor(i / 3) % WORDS.length]} ${KINDS[i % KINDS.length]}`, TOWNS[i % TOWNS.length])),
];
export const DEMO = PAGES[1];

export interface Scene {
  id: string;
  label: string;
  entry: string;
  who?: 'loading' | 'error' | 'one' | 'no-own';
  /** A draft already typed, kept in this tab. */
  typed?: boolean;
  /** The typed party already has a start time. */
  timed?: boolean;
  error?: string;
  drafts?: boolean;
}

const create = P3_PATHS.create;
const kind = P3_PATHS.createFor(DEMO.id);
const step = (n: number) => `${P3_PATHS.createStep('form', 'one_date', DEMO.id)}&step=${n}`;

export const SCENES: readonly Scene[] = [
  { id: 'admin-who', label: 'Who is it for?', entry: create },
  { id: 'admin-who-no-own', label: 'Who: admin with no page', entry: create, who: 'no-own' },
  { id: 'admin-who-one', label: 'Who: one organiser', entry: create, who: 'one' },
  { id: 'admin-who-loading', label: 'Who: loading', entry: create, who: 'loading' },
  { id: 'admin-who-error', label: 'Who: did not load', entry: create, who: 'error' },
  { id: 'admin-who-bad-link', label: 'Who: link with an unknown organiser', entry: `${create}?o=unknown` },
  { id: 'admin-kind', label: 'Step 1: kind of night', entry: kind },
  { id: 'admin-kind-typed', label: 'Step 1: party already filled in', entry: kind, typed: true, timed: true },
  { id: 'admin-name', label: 'Step 2: name and date', entry: step(2), typed: true },
  { id: 'admin-tickets', label: 'Step 3: tickets', entry: step(3), typed: true },
  { id: 'admin-live', label: 'Step 4: go live', entry: step(4), typed: true },
  { id: 'admin-change-failed', label: 'Change organiser failed', entry: step(2), typed: true, error: `Could not change the organiser. This event is still for ${DEMO.name}.` },
  { id: 'admin-list', label: 'Admin organisers list', entry: '/admin/organisers', drafts: true },
  { id: 'admin-list-no-drafts', label: 'Admin list: no unfinished drafts', entry: '/admin/organisers' },
];
export const sceneOf = (caseId: string): Scene | undefined => SCENES.find((s) => s.id === caseId);
