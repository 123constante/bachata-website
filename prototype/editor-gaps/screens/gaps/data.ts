// MOCKUP ONLY. Made-up events and pages for the four gaps.
import { SCENES, type SceneDate } from '../admin-editor/data';
import { TODAY, saturdaysFrom, shortLabel } from '../../shared/dates';

export type Kind = 'org' | 'repeat' | 'raffle' | 'draft';
export type Case = { id: string; label: string; kind: Kind; variant: string };

const c = (kind: Kind, variant: string, label: string): Case => ({ id: `gap-${kind}-${variant}`, label, kind, variant });
export const CASES: Case[] = [
  c('org', 'open', 'Organiser: sheet'), c('org', 'search', 'Organiser: search'), c('org', 'many', 'Organiser: many results'),
  c('org', 'none', 'Organiser: nothing found'), c('org', 'picked', 'Organiser: old off, new on'), c('org', 'empty', 'Organiser: none picked'),
  c('org', 'tickets', 'Organiser: tickets on sale'), c('org', 'loading', 'Organiser: loading'), c('org', 'loadfail', 'Organiser: did not load'),
  c('org', 'busy', 'Organiser: saving'), c('org', 'fail', 'Organiser: not saved'),
  c('repeat', 'weekly', 'Repeats: every week'), c('repeat', 'two', 'Repeats: every 2 weeks'), c('repeat', 'last', 'Repeats: except the last'),
  c('repeat', 'booked', 'Repeats: booked dates block it'), c('repeat', 'adds', 'Repeats: dates added'), c('repeat', 'checking', 'Repeats: checking'), c('repeat', 'fail', 'Repeats: not saved'),
  c('raffle', 'open', 'Raffle one night: lock'), c('raffle', 'locked', 'Raffle one night: locked'), c('raffle', 'fail', 'Raffle one night: lock failed'), c('raffle', 'org', 'Raffle: organiser sees it locked'),
  c('draft', 'moves', 'Draft: status moves'), c('draft', 'confirm', 'Draft: confirm'), c('draft', 'checking', 'Draft: checking'),
  c('draft', 'blocked', 'Draft: someone paid or booked'), c('draft', 'fail', 'Draft: not saved'),
];

export const DATES = saturdaysFrom(TODAY, 8);
export const WORDS = DATES.map(shortLabel);
export const seriesIdOf = (id: string) => `admin-series-${id}`;

for (const x of CASES) {
  const oneOff = x.kind === 'raffle';
  const dates: SceneDate[] = (oneOff ? DATES.slice(0, 1) : DATES.slice(0, 4)).map((date) => ({ date }));
  SCENES.push({ id: x.id, label: x.label, seriesId: seriesIdOf(x.id), name: 'Example Saturday Social', organisers: ['Ada Demo Crew'], status: 'live', dates, oneOff });
}

export const CURRENT = [{ id: 'p-ada', name: 'Ada Demo Crew', town: 'London' }];
const NAMES = ['Ben Sample Socials', 'Casa Invented', 'Delta Demo Dance', 'Echo Example Nights', 'Fern Test Studio', 'Gala Mock Club', 'Harbour Pretend Bachata', 'Iris Sample School', 'Juno Demo Events'];
export const PAGES = [...CURRENT, ...NAMES.map((name, i) => ({ id: `p-${i}`, name, town: ['Leeds', 'Bristol', 'Manchester'][i % 3] }))];
